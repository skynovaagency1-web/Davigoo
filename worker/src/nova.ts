// "Parler à Nova" (homepage + /test-nova): the browser asks this route for a Retell web call and gets back only what it needs to
// join it (the short-lived access token and connection details). The Retell API key never leaves the Worker.
// Protection: davigoo.com origin only, Cloudflare Turnstile, 3 calls per visitor per hour, a daily cap for
// the whole site, and a 5-minute maximum call length (enforced by Retell, and again in the browser).
import { ApiError, body, clientIp, json, limit, type Env } from "./lib";

const MAX_CALL_MS = 5 * 60 * 1000;
const PER_VISITOR_PER_HOUR = 3;
const DEFAULT_DAILY_CAP = 40;
const GREETING = {
  fr: "Bonjour, ici Nova, l'assistante vocale de DaviGoo. Comment puis-je vous aider ?",
  en: "Hello, this is Nova, DaviGoo's voice assistant. How can I help you?",
} as const;
const DEFAULT_ORIGINS = "https://davigoo.com,https://www.davigoo.com";

const allowedOrigins = (env: Env) => (env.NOVA_ALLOWED_ORIGINS || DEFAULT_ORIGINS).split(",").map((s) => s.trim()).filter(Boolean);

function checkOrigin(env: Env, req: Request) {
  const origin = req.headers.get("Origin");
  if (!origin || !allowedOrigins(env).includes(origin)) throw new ApiError("forbidden", 403);
}

async function verifyTurnstile(env: Env, token: string, ip: string) {
  if (!env.TURNSTILE_SECRET_KEY) throw new ApiError("nova_not_configured", 503);
  const form = new FormData();
  form.append("secret", env.TURNSTILE_SECRET_KEY);
  form.append("response", token);
  form.append("remoteip", ip);
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  const out = (await r.json()) as { success?: boolean; hostname?: string };
  if (!out.success) throw new ApiError("captcha_failed", 403);
  // Turnstile's test keys report "example.com"; real keys report the page's host, which must be ours.
  const hosts = allowedOrigins(env).map((o) => new URL(o).hostname);
  if (out.hostname && out.hostname !== "example.com" && !hosts.includes(out.hostname)) throw new ApiError("forbidden", 403);
}

export async function novaRoutes(env: Env, req: Request, path: string): Promise<Response | null> {
  // Public config for the page: the Turnstile site key is public by design.
  if (path === "/api/nova-config" && req.method === "GET") {
    return json({ enabled: Boolean(env.RETELL_API_KEY && env.RETELL_AGENT_ID && env.TURNSTILE_SECRET_KEY && env.TURNSTILE_SITE_KEY), turnstileSiteKey: env.TURNSTILE_SITE_KEY ?? null, maxCallMs: MAX_CALL_MS });
  }

  if (path !== "/api/nova-call" || req.method !== "POST") return null;

  checkOrigin(env, req);
  if (!env.RETELL_API_KEY || !env.RETELL_AGENT_ID) throw new ApiError("nova_not_configured", 503);
  const b = await body(req);
  if (typeof b.turnstileToken !== "string" || !b.turnstileToken || b.turnstileToken.length > 4096) throw new ApiError("captcha_failed", 403);
  const ip = clientIp(req);
  await verifyTurnstile(env, b.turnstileToken, ip);

  // Check both limits first, then count the call only once both pass.
  const dailyCap = Number(env.NOVA_DAILY_CAP) > 0 ? Number(env.NOVA_DAILY_CAP) : DEFAULT_DAILY_CAP;
  await limit(env, `nova:${ip}`, PER_VISITOR_PER_HOUR, 3600, false);
  await limit(env, "nova:all", dailyCap, 86400, false);

  const lang = b.lang === "en" ? "en" : "fr";
  const r = await fetch("https://api.retellai.com/v3/create-web-call", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RETELL_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      agent_id: env.RETELL_AGENT_ID,
      // "Pas d'enregistrement": Retell keeps no recording, transcript or logs, only basic call attributes.
      // The language picked on the page (FR/EN) sets Nova's first sentence; the agent's language setting in Retell must allow French and English.
      agent_override: {
        agent: { max_call_duration_ms: MAX_CALL_MS, data_storage_setting: "basic_attributes_only" },
        retell_llm: { begin_message: GREETING[lang] },
      },
      metadata: { source: "davigoo.com" },
      retell_llm_dynamic_variables: { page_language: lang },
    }),
  });
  if (!r.ok) {
    console.error("retell create-web-call failed", r.status, (await r.text()).slice(0, 300));
    throw new ApiError("nova_unavailable", 502);
  }
  const call = (await r.json()) as { call_id: string; access_token: string; transport?: string; ice_servers?: unknown; expires_at?: number };

  await limit(env, `nova:${ip}`, PER_VISITOR_PER_HOUR, 3600);
  await limit(env, "nova:all", dailyCap, 86400);

  return json(
    { accessToken: call.access_token, callId: call.call_id, transport: call.transport, iceServers: call.ice_servers, expiresAt: call.expires_at, maxCallMs: MAX_CALL_MS },
    201,
    { "Cache-Control": "no-store" },
  );
}
