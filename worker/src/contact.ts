// Contact form: visitors send a message, staff read and close it in the ops console.
import { requireStaff } from "./auth";
import { ApiError, body, clientIp, email, json, limit, nowIso, row, rows, str, type Env } from "./lib";

const TOPICS = ["question", "chauffeur", "partenariat", "presse", "donnees", "autre"];
const STATUSES = ["new", "answered", "closed"];

const TABLE = `create table if not exists contact_messages (
  id integer primary key autoincrement,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  name text not null check (length(name) <= 80),
  email text not null check (length(email) <= 200),
  topic text not null,
  message text not null check (length(message) <= 3000),
  status text not null default 'new' check (status in ('new','answered','closed')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
)`;
let ready = false;
async function ensureTable(env: Env) {
  if (ready) return;
  await env.DB.prepare(TABLE).run();
  ready = true;
}

export async function contactRoutes(env: Env, req: Request, path: string): Promise<Response | null> {
  const method = req.method;
  let m: RegExpMatchArray | null;

  if (path === "/api/contact" && method === "POST") {
    const b = await body(req);
    if (b.consent !== true || (typeof b.website === "string" && b.website)) throw new ApiError("bad_request"); // website = honeypot
    const topic = TOPICS.includes(String(b.topic)) ? String(b.topic) : "autre";
    const name = str(b.name, 80, { required: true, min: 2 });
    const message = str(b.message, 3000, { required: true, min: 10 });
    await limit(env, `contact:${clientIp(req)}`, 5, 3600);
    await ensureTable(env);
    await env.DB.prepare("insert into contact_messages (name, email, topic, message) values (?, ?, ?, ?)")
      .bind(name, email(b.email), topic, message).run();
    return json({ ok: true }, 201);
  }

  if (path === "/api/ops/messages" && method === "GET") {
    await requireStaff(env, req);
    await ensureTable(env);
    return json({ messages: rows((await env.DB.prepare("select * from contact_messages order by created_at desc, id desc limit 500").all()).results) });
  }

  if ((m = path.match(/^\/api\/ops\/messages\/(\d+)$/)) && method === "PATCH") {
    await requireStaff(env, req);
    await ensureTable(env);
    const b = await body(req);
    if (!STATUSES.includes(String(b.status))) throw new ApiError("bad_request");
    const r = await env.DB.prepare("update contact_messages set status = ?, updated_at = ? where id = ? returning *")
      .bind(String(b.status), nowIso(), Number(m[1])).first();
    if (!r) throw new ApiError("not_found", 404);
    return json({ message: row(r) });
  }

  return null;
}
