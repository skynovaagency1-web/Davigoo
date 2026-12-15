import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, PhoneOff, X } from "lucide-react";
import type { RetellWebClient } from "retell-client-js-sdk";
import { cn } from "@/lib/utils";

// "Parler à Nova": floating round button (bottom right) that opens a glass sheet with the AI notice,
// a Turnstile check, then a live voice call with Nova (Retell) shown as a breathing orb.
// The Worker route /api/nova-call creates the call; the Retell API key never reaches the browser.

type Lang = "fr" | "en";
type Phase = "closed" | "intro" | "connecting" | "live" | "ended" | "error";

const T = {
  fr: {
    fab: "Parler à Nova",
    nudge: "Besoin d'aide ? Je suis Nova, parlez-moi.",
    nudgeClose: "Masquer",
    title: "Parler à Nova",
    sub: "La réceptionniste vocale de DaviGoo",
    notice: "Vous parlez avec une IA. Pas d'enregistrement. Nova ne donne pas de prix : le tarif fixe est confirmé par SMS.",
    privacy: "Politique de confidentialité",
    mic: "Votre navigateur va demander l'accès au micro.",
    start: "Démarrer l'appel",
    connecting: "Connexion…",
    speaking: "Nova parle",
    listening: "Nova vous écoute",
    hangup: "Raccrocher",
    left: "restant",
    ended: "Appel terminé. Merci !",
    again: "Fermer",
    close: "Fermer",
    lang: "Langue",
    errors: {
      too_many_requests: "Limite atteinte : 3 appels par heure. Réessayez plus tard.",
      captcha_failed: "Vérification anti-robot échouée. Réessayez.",
      forbidden: "Appel non autorisé depuis cette adresse.",
      nova_not_configured: "Nova n'est pas encore activée.",
      mic: "Micro refusé. Autorisez le micro dans votre navigateur puis réessayez.",
      default: "Nova est indisponible pour le moment. Réessayez plus tard.",
    },
  },
  en: {
    fab: "Talk to Nova",
    nudge: "Need help? I'm Nova, talk to me.",
    nudgeClose: "Hide",
    title: "Talk to Nova",
    sub: "DaviGoo's voice receptionist",
    notice: "You are talking to an AI. Nothing is recorded. Nova does not give prices: the fixed fare is confirmed by text message.",
    privacy: "Privacy policy",
    mic: "Your browser will ask for microphone access.",
    start: "Start the call",
    connecting: "Connecting…",
    speaking: "Nova is speaking",
    listening: "Nova is listening",
    hangup: "Hang up",
    left: "left",
    ended: "Call ended. Thank you!",
    again: "Close",
    close: "Close",
    lang: "Language",
    errors: {
      too_many_requests: "Limit reached: 3 calls per hour. Please try again later.",
      captcha_failed: "Anti-bot check failed. Please try again.",
      forbidden: "Calls are not allowed from this address.",
      nova_not_configured: "Nova is not switched on yet.",
      mic: "Microphone blocked. Allow the microphone in your browser and try again.",
      default: "Nova is unavailable right now. Please try again later.",
    },
  },
} as const;

type ErrKey = keyof (typeof T)["fr"]["errors"];

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      reset: (id?: string) => void;
      remove: (id?: string) => void;
    };
  }
}

let turnstileScript: Promise<void> | null = null;
function loadTurnstile() {
  turnstileScript ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { turnstileScript = null; reject(new Error("turnstile")); };
    document.head.appendChild(s);
  });
  return turnstileScript;
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function NovaButton({ privacyHref = "/confidentialite" }: { privacyHref?: string }) {
  const [lang, setLang] = useState<Lang>(() => (navigator.language?.toLowerCase().startsWith("en") ? "en" : "fr"));
  const t = T[lang];
  const [phase, setPhase] = useState<Phase>("closed");
  const [error, setError] = useState<ErrKey | null>(null);
  const [siteKey, setSiteKey] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [talking, setTalking] = useState(false);
  const [left, setLeft] = useState(5 * 60 * 1000);
  const [nudge, setNudge] = useState(false);
  const [nudgeOff, setNudgeOff] = useState(() => sessionStorage.getItem("nova-nudge-off") === "1");

  // Every minute, a small bubble asks if the visitor needs help (shown 8 s; can be hidden for the visit).
  useEffect(() => {
    if (nudgeOff || phase !== "closed" || !enabled) { setNudge(false); return; }
    let hide: number | undefined;
    const every = window.setInterval(() => {
      setNudge(true);
      hide = window.setTimeout(() => setNudge(false), 8000);
    }, 60_000);
    return () => { clearInterval(every); if (hide) clearTimeout(hide); };
  }, [nudgeOff, phase, enabled]);

  const tsBox = useRef<HTMLDivElement>(null);
  const tsId = useRef<string | null>(null);
  const client = useRef<RetellWebClient | null>(null);
  const orb = useRef<HTMLDivElement>(null);
  const timers = useRef<{ tick?: number; stop?: number; raf?: number }>({});

  // Public config (Turnstile site key) from the Worker.
  useEffect(() => {
    fetch("/api/nova-config")
      .then((r) => r.json())
      .then((c: { enabled: boolean; turnstileSiteKey: string | null }) => { setEnabled(c.enabled); setSiteKey(c.turnstileSiteKey); })
      .catch(() => setEnabled(false));
  }, []);

  // Turnstile widget while the notice is shown (a fresh one after each failed try: tokens are single-use).
  const showForm = phase === "intro" || phase === "error";
  useEffect(() => {
    if (!showForm || !siteKey || !tsBox.current) return;
    let cancelled = false;
    loadTurnstile()
      .then(() => {
        if (cancelled || !tsBox.current || !window.turnstile) return;
        tsId.current = window.turnstile.render(tsBox.current, {
          sitekey: siteKey,
          language: lang,
          theme: "light",
          size: "flexible",
          callback: (tok: string) => setToken(tok),
          "expired-callback": () => setToken(null),
          "error-callback": () => setToken(null),
        });
      })
      .catch(() => setError("default"));
    return () => {
      cancelled = true;
      if (tsId.current && window.turnstile) window.turnstile.remove(tsId.current);
      tsId.current = null;
      setToken(null);
    };
  }, [showForm, siteKey, lang]);

  const clearTimers = () => {
    const tm = timers.current;
    if (tm.tick) clearInterval(tm.tick);
    if (tm.stop) clearTimeout(tm.stop);
    if (tm.raf) cancelAnimationFrame(tm.raf);
    timers.current = {};
  };

  const hangUp = useCallback(() => {
    clearTimers();
    client.current?.stopCall();
    client.current = null;
    setTalking(false);
    setPhase((p) => (p === "live" || p === "connecting" ? "ended" : p));
  }, []);

  useEffect(() => () => { clearTimers(); client.current?.stopCall(); }, []);

  async function start() {
    if (!token) return;
    setError(null);
    setPhase("connecting");
    try {
      const r = await fetch("/api/nova-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ turnstileToken: token, lang }),
      });
      const data = await r.json();
      if (!r.ok) throw Object.assign(new Error(data.error), { code: data.error });

      const { RetellWebClient } = await import("retell-client-js-sdk");
      const c = new RetellWebClient();
      client.current = c;
      c.on("call_started", () => {
        setPhase("live");
        const max = Number(data.maxCallMs) || 5 * 60 * 1000;
        const end = Date.now() + max;
        setLeft(max);
        timers.current.tick = window.setInterval(() => setLeft(end - Date.now()), 500);
        timers.current.stop = window.setTimeout(hangUp, max); // belt and braces: Retell also cuts at 5 min
        const loop = () => {
          const v = client.current?.analyzerComponent?.calculateVolume?.() ?? 0;
          if (orb.current) orb.current.style.setProperty("--v", String(Math.min(1, v * 4)));
          timers.current.raf = requestAnimationFrame(loop);
        };
        loop();
      });
      c.on("agent_start_talking", () => setTalking(true));
      c.on("agent_stop_talking", () => setTalking(false));
      c.on("call_ended", () => hangUp());
      c.on("error", (e: unknown) => {
        console.error("Nova", e);
        clearTimers();
        client.current?.stopCall();
        client.current = null;
        setError(/permission|notallowed|microphone/i.test(String((e as Error)?.message ?? e)) ? "mic" : "default");
        setPhase("error");
      });
      await c.startCall({ callId: data.callId, accessToken: data.accessToken, transport: data.transport, iceServers: data.iceServers });
    } catch (e) {
      const code = (e as { code?: string; name?: string; message?: string }).code;
      const name = (e as Error)?.name ?? "";
      const key: ErrKey = code && code in t.errors ? (code as ErrKey) : /NotAllowed|Permission/i.test(name + String((e as Error)?.message)) ? "mic" : "default";
      client.current?.stopCall();
      client.current = null;
      clearTimers();
      setError(key);
      setPhase("error");
    }
  }

  const close = () => { hangUp(); setPhase("closed"); setError(null); };
  const inCall = phase === "connecting" || phase === "live";

  return (
    <>
      {nudge && phase === "closed" && (
        <div role="status" className="nova-nudge fixed z-50 flex max-w-[16rem] items-start gap-2.5 rounded-2xl rounded-br-sm py-2.5 pl-2.5 pr-3 text-sm bottom-[calc(max(1.25rem,env(safe-area-inset-bottom))+5rem)] right-5 sm:bottom-[7.5rem] sm:right-8">
          <img src="/nova-192.webp" alt="" width={32} height={32} className="mt-0.5 size-8 shrink-0 rounded-full border border-[#e8cfae]/60 object-cover" />
          <button type="button" onClick={() => { setNudge(false); setPhase("intro"); }} className="text-left">
            <span className="block text-xs font-semibold text-[#e8cfae]">Nova</span>
            {t.nudge}
          </button>
          <button type="button" aria-label={t.nudgeClose} onClick={() => { setNudge(false); setNudgeOff(true); sessionStorage.setItem("nova-nudge-off", "1"); }}
            className="-mr-1 -mt-1 grid size-7 shrink-0 place-items-center rounded-full text-[#f6efe7]/70 hover:bg-white/10">
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Floating round button: Nova's portrait with a mic badge (label pill on larger screens) */}
      <button
        type="button"
        onClick={() => (phase === "closed" ? setPhase("intro") : undefined)}
        aria-label={t.fab}
        title={t.fab}
        className={cn(
          "group fixed z-50 flex items-center gap-3 transition-transform duration-200 hover:scale-[1.03] active:scale-95",
          "bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 sm:bottom-8 sm:right-8",
          phase !== "closed" && "pointer-events-none scale-90 opacity-0",
        )}
      >
        <span className="nova-pill hidden rounded-full px-4 py-2 text-sm font-medium sm:block">{t.fab}</span>
        <span className="nova-fab relative block size-16 rounded-full sm:size-[72px]">
          <img src="/nova-192.webp" alt="" width={72} height={72} className="size-full rounded-full object-cover" />
          <span className="absolute -bottom-0.5 -right-0.5 grid size-6 place-items-center rounded-full border border-[#e8cfae]/70 bg-[#2c251d] text-[#f6efe7]">
            <Mic className="size-3.5" strokeWidth={2} aria-hidden />
          </span>
        </span>
      </button>

      {phase !== "closed" && (
        <div className="fixed inset-0 z-50 flex items-end justify-end sm:p-8" role="dialog" aria-modal="true" aria-labelledby="nova-title">
          <button type="button" aria-label={t.close} className="absolute inset-0 bg-[#2c251d]/25 backdrop-blur-[2px]" onClick={inCall ? undefined : close} />
          <div className="menu-panel relative m-3 w-[calc(100%-1.5rem)] max-w-sm p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:m-0 sm:pb-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img src="/nova-192.webp" alt="" width={48} height={48} className="size-12 rounded-full border border-[#e8cfae]/60 object-cover" />
                <div>
                <h2 id="nova-title" className="font-display text-3xl leading-none">{t.title}</h2>
                <p className="mt-1 text-sm text-[#f6efe7]/70">{t.sub}</p>
                </div>
              </div>
              {!inCall && (
                <button type="button" onClick={close} aria-label={t.close} className="grid size-11 shrink-0 place-items-center rounded-full text-[#f6efe7]/80 hover:bg-white/10">
                  <X className="size-5" />
                </button>
              )}
            </div>

            {(phase === "intro" || phase === "error") && (
              <div className="mt-5 space-y-4">
                <div className="flex items-center gap-2 text-xs" aria-label={t.lang}>
                  {(["fr", "en"] as const).map((l) => (
                    <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l}
                      className={cn("min-h-9 rounded-full border px-3 font-mono uppercase tracking-wider", lang === l ? "border-[#c9a47e] bg-[#c9a47e]/20 text-[#f6efe7]" : "border-white/20 text-[#f6efe7]/60")}>
                      {l}
                    </button>
                  ))}
                </div>
                <p className="rounded-2xl border border-[#c9a47e]/40 bg-white/5 p-4 text-[15px] leading-snug">
                  {t.notice}{" "}
                  <a href={privacyHref} target="_blank" rel="noopener" className="underline decoration-[#c9a47e] underline-offset-4">{t.privacy}</a>
                </p>
                <p className="text-xs text-[#f6efe7]/60">{t.mic}</p>
                {enabled ? <div ref={tsBox} className="min-h-[65px]" /> : null}
                {error && <p role="alert" className="text-sm text-[#f0b9a3]">{t.errors[error]}</p>}
                <button type="button" onClick={start} disabled={!token || !enabled}
                  className="nova-cta flex min-h-12 w-full items-center justify-center gap-2 rounded-xl font-semibold disabled:cursor-not-allowed disabled:opacity-50">
                  <Mic className="size-5" /> {t.start}
                </button>
              </div>
            )}

            {inCall && (
              <div className="mt-6 flex flex-col items-center">
                <div ref={orb} className={cn("nova-orb", phase === "connecting" && "nova-orb--wait", talking && "nova-orb--talk")} aria-hidden>
                  <img src="/nova-512.webp" alt="" width={148} height={148} className="size-full rounded-full object-cover" />
                </div>
                <p className="mt-6 text-base" aria-live="polite">
                  {phase === "connecting" ? t.connecting : talking ? t.speaking : t.listening}
                </p>
                {phase === "live" && <p className="mt-1 font-mono text-xs text-[#f6efe7]/60">{fmt(left)} {t.left}</p>}
                <button type="button" onClick={hangUp}
                  className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#b3452f] font-semibold text-white shadow-lg transition hover:bg-[#9c3a27] active:translate-y-px">
                  <PhoneOff className="size-5" /> {t.hangup}
                </button>
              </div>
            )}

            {phase === "ended" && (
              <div className="mt-6 space-y-5 text-center">
                <p className="text-base">{t.ended}</p>
                <button type="button" onClick={close} className="nova-cta min-h-12 w-full rounded-xl font-semibold">{t.again}</button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
