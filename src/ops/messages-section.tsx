import * as React from "react";
import { Mail, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ops } from "@/ops/client";

type Status = "new" | "answered" | "closed";
type Msg = { id: number; created_at: string; name: string; email: string; topic: string; message: string; status: Status };

const TOPIC: Record<string, string> = {
  question: "Question", chauffeur: "Chauffeur", partenariat: "Partenariat", presse: "Presse", donnees: "Données", autre: "Autre",
};
const LABEL: Record<Status, string> = { new: "Nouveau", answered: "Répondu", closed: "Clos" };
const fmt = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

// Messages sent from the website's Contact page.
export function MessagesSection() {
  const [messages, setMessages] = React.useState<Msg[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [note, setNote] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      setMessages((await ops<{ messages: Msg[] }>("/ops/messages")).messages);
      setNote("");
    } catch {
      setNote("Impossible de charger les messages.");
    }
    setLoading(false);
  }, []);
  React.useEffect(() => {
    load();
  }, [load]);

  const setStatus = async (m: Msg, status: Status) => {
    try {
      const r = await ops<{ message: Msg }>(`/ops/messages/${m.id}`, { method: "PATCH", body: { status } });
      setMessages((list) => list.map((x) => (x.id === m.id ? r.message : x)));
    } catch {
      setNote("Modification impossible.");
    }
  };

  const open = messages.filter((m) => m.status === "new").length;

  return (
    <section className="lg-panel mt-6 rounded-[1.75rem] p-5 sm:p-7" aria-labelledby="messages-title">
      <div className="flex items-end justify-between gap-4 border-b pb-3">
        <h2 id="messages-title" className="text-lg font-bold">
          Messages <span className="text-sm font-normal text-muted-foreground">· {open} nouveau(x) · page Contact</span>
        </h2>
        <Button variant="glass" size="sm" onClick={load} aria-label="Actualiser les messages">
          <RefreshCw className={cn("size-4", loading && "animate-spin")} />
        </Button>
      </div>
      {note && <p role="status" className="mt-4 rounded-2xl border border-white/80 bg-white/60 p-3 text-sm">{note}</p>}
      {messages.length === 0 && !loading ? (
        <p className="mt-4 text-sm text-muted-foreground">Aucun message pour l'instant.</p>
      ) : (
        <ul className="mt-2 divide-y">
          {messages.map((m) => (
            <li key={m.id} className={cn("grid gap-2 py-4 text-sm", m.status === "closed" && "opacity-60")}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold">{m.name}</span>
                <span className="rounded-full bg-white/60 px-2 py-0.5 text-xs">{TOPIC[m.topic] ?? m.topic}</span>
                <span className="text-xs text-muted-foreground">{fmt(m.created_at)}</span>
                <span className="text-xs font-medium">{LABEL[m.status]}</span>
              </div>
              <p className="whitespace-pre-wrap text-muted-foreground">{m.message}</p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`mailto:${m.email}?subject=${encodeURIComponent("Votre message à DaviGoo")}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/60 px-3 py-1 text-xs font-medium hover:bg-white/80"
                >
                  <Mail className="size-3.5" /> {m.email}
                </a>
                {m.status !== "answered" && (
                  <Button variant="glass" size="sm" onClick={() => setStatus(m, "answered")}>Marquer répondu</Button>
                )}
                {m.status !== "closed" && (
                  <Button variant="glass" size="sm" onClick={() => setStatus(m, "closed")}>Clore</Button>
                )}
                {m.status !== "new" && (
                  <Button variant="glass" size="sm" onClick={() => setStatus(m, "new")}>Rouvrir</Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
