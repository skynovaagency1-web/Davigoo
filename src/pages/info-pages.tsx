import * as React from "react";
import { Banknote, CheckCircle2, Clock, Eye, HeartHandshake, Loader2, MapPin, Moon, ShieldCheck, Users } from "lucide-react";
import { PageShell } from "@/components/page-shell";
import { Button, buttonVariants } from "@/components/ui/button";
import { glassInputClass as inputClass } from "@/components/ui/consent";
import { CATEGORIES } from "@/lib/demo-data";
import { api } from "@/lib/api";
import { Block, Estimate, GlassCards } from "@/pages/site-pages";

const TOPICS = [
  { value: "question", label: "Une question sur le service" },
  { value: "chauffeur", label: "Je suis chauffeur VTC" },
  { value: "partenariat", label: "Partenariat (hôtel, entreprise, événement)" },
  { value: "presse", label: "Presse" },
  { value: "donnees", label: "Mes données personnelles" },
  { value: "autre", label: "Autre" },
];

export function ContactPage() {
  const [state, setState] = React.useState<"idle" | "sending" | "sent" | "error" | "limit">("idle");

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("sending");
    try {
      await api("/contact", {
        method: "POST",
        body: {
          name: String(f.get("name") ?? "").trim(),
          email: String(f.get("email") ?? "").trim().toLowerCase(),
          topic: String(f.get("topic") ?? "autre"),
          message: String(f.get("message") ?? "").trim(),
          website: String(f.get("website") ?? ""),
          consent: f.get("consent") === "on",
        },
      });
      setState("sent");
    } catch (err) {
      setState((err as { status?: number }).status === 429 ? "limit" : "error");
    }
  };

  return (
    <PageShell
      current="contact"
      tag="Contact"
      title="Écrivez-nous."
      intro="Une question sur le pilote, une idée de trajet, un partenariat ou une demande sur vos données : l'équipe DaviGoo vous répond depuis Besançon."
    >
      <section className="container py-12">
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_1.2fr] lg:gap-12">
          <div className="grid gap-5">
            <div className="lg-panel p-6 sm:p-8">
              <p className="text-xl font-semibold">Avant d'écrire</p>
              <ul className="mt-4 grid gap-3 text-muted-foreground">
                <li className="flex gap-3">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-foreground" />
                  <span>
                    Les réponses aux questions courantes (zone, prix, paiement) sont dans la <a href="/faq.html" className="underline underline-offset-2">FAQ</a>.
                  </span>
                </li>
                <li className="flex gap-3">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-foreground" />
                  <span>
                    Pour être prévenu de l'ouverture, la <a href="/#liste-attente" className="underline underline-offset-2">liste d'attente</a> suffit.
                  </span>
                </li>
                <li className="flex gap-3">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-foreground" />
                  <span>
                    Chauffeur VTC ? Le formulaire de la page <a href="/chauffeurs.html" className="underline underline-offset-2">Chauffeurs</a> nous aide à vous rappeler plus vite.
                  </span>
                </li>
              </ul>
            </div>
            <div className="lg-panel p-6 sm:p-8">
              <p className="flex items-center gap-2 text-xl font-semibold">
                <MapPin className="size-5" /> Besançon, Doubs
              </p>
              <p className="mt-3 text-muted-foreground">
                Nous répondons en général sous deux jours ouvrés. N'envoyez jamais de pièce d'identité, de carte VTC ou de coordonnées
                bancaires par ce formulaire.
              </p>
            </div>
          </div>

          <div className="lg-panel p-6 sm:p-8">
            <h2 className="text-lg font-semibold">Votre message</h2>
            {state === "sent" ? (
              <div className="mt-6 rounded-lg bg-success/10 p-5 text-center" aria-live="polite">
                <CheckCircle2 className="mx-auto size-8 text-success" />
                <p className="mt-2 font-semibold">Merci, votre message est bien arrivé.</p>
                <p className="text-sm text-muted-foreground">Nous vous répondons à l'adresse indiquée.</p>
              </div>
            ) : (
              <form className="mt-6 grid gap-4" onSubmit={onSubmit}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-sm font-medium text-muted-foreground">
                    Nom *
                    <input name="name" required minLength={2} maxLength={80} autoComplete="name" className={inputClass} placeholder="Camille Martin" />
                  </label>
                  <label className="grid gap-1.5 text-sm font-medium text-muted-foreground">
                    E-mail *
                    <input name="email" type="email" required maxLength={200} autoComplete="email" className={inputClass} placeholder="vous@exemple.fr" />
                  </label>
                </div>
                <label className="grid gap-1.5 text-sm font-medium text-muted-foreground">
                  Sujet
                  <select name="topic" className={inputClass} defaultValue="question">
                    {TOPICS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-muted-foreground">
                  Message *
                  <textarea name="message" required minLength={10} maxLength={3000} rows={6} className={inputClass} placeholder="Votre message" />
                </label>
                {/* Left empty by people; bots fill it. */}
                <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
                <label className="flex items-start gap-3 text-sm text-muted-foreground">
                  <input name="consent" type="checkbox" required className="mt-1 size-4 shrink-0 accent-[hsl(var(--primary))]" />
                  <span>
                    J'accepte que DaviGoo conserve ce message pour me répondre. Il est supprimé au plus tard un an après notre réponse.{" "}
                    <a href="/confidentialite.html" className="underline underline-offset-2 hover:text-foreground">
                      Confidentialité
                    </a>
                  </span>
                </label>
                <Button type="submit" size="lg" variant="glassStrong" disabled={state === "sending"}>
                  {state === "sending" && <Loader2 className="size-4 animate-spin" />}
                  Envoyer
                </Button>
                {(state === "error" || state === "limit") && (
                  <p role="alert" className="text-sm font-medium text-warning">
                    {state === "limit"
                      ? "Trop de messages envoyés depuis cette connexion. Réessayez dans une heure."
                      : "Le message n'a pas pu être envoyé. Vérifiez votre e-mail et votre message (10 caractères au moins), puis réessayez."}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      </section>
    </PageShell>
  );
}

export function AboutPage() {
  return (
    <PageShell
      current="apropos"
      tag="À propos"
      title="Un service de VTC né à Besançon."
      intro="DaviGoo veut relier les Bisontins à des chauffeurs VTC indépendants de leur ville, avec un prix connu avant de partir et des contrôles sérieux des deux côtés."
    >
      <Block title="Pourquoi DaviGoo">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="lg-panel p-6 sm:p-8">
            <p className="text-xl font-semibold">Pour les passagers</p>
            <p className="mt-3 text-muted-foreground">
              Rentrer de la gare Viotte avec des valises, sortir du CHU tard, quitter Battant quand les bus se font rares : à Besançon,
              trouver une voiture au bon moment n'est pas toujours simple. DaviGoo veut rendre ces trajets prévisibles, avec un prix affiché
              avant de confirmer.
            </p>
          </div>
          <div className="lg-panel p-6 sm:p-8">
            <p className="text-xl font-semibold">Pour les chauffeurs</p>
            <p className="mt-3 text-muted-foreground">
              Les chauffeurs VTC indépendants de la ville méritent une plateforme qui les connaît. Les règles du pilote (commission,
              horaires, zone) sont discutées avec les premiers chauffeurs avant d'être fixées.
            </p>
          </div>
        </div>
      </Block>
      <Block title="Nos principes">
        <GlassCards
          items={[
            { icon: Eye, title: "Prix transparent", text: "Le montant s'affiche avant de réserver, sans surprise à l'arrivée." },
            { icon: ShieldCheck, title: "Contrôles réels", text: "Carte VTC, assurance et véhicule vérifiés avant la première course." },
            { icon: HeartHandshake, title: "Équipe locale", text: "Des interlocuteurs à Besançon, joignables par la page Contact." },
            { icon: Users, title: "Construit avec vous", text: "Zone et horaires choisis à partir de la liste d'attente." },
            { icon: Banknote, title: "Paiement encadré", text: "Via un prestataire de paiement agréé, dans l'app." },
            { icon: MapPin, title: "Pas à pas", text: "Un pilote sur une zone restreinte avant d'élargir." },
          ]}
        />
      </Block>
      <Block title="Où en est le projet">
        <div className="lg-panel p-6 sm:p-8">
          <ol className="grid gap-4 text-muted-foreground">
            <li>
              <strong className="text-foreground">Aujourd'hui :</strong> le site, l'app de démonstration et la liste d'attente sont en ligne.
              Aucune course réelle n'est encore proposée.
            </li>
            <li>
              <strong className="text-foreground">Prochaine étape :</strong> recruter et vérifier les premiers chauffeurs, puis ouvrir un pilote
              sur une zone restreinte de Besançon.
            </li>
            <li>
              <strong className="text-foreground">Ensuite :</strong> élargir la zone et les horaires selon les demandes reçues.
            </li>
          </ol>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="/contact.html" className={buttonVariants({ variant: "glassStrong" })}>
              Nous contacter
            </a>
            <a href="/chauffeurs.html" className={buttonVariants({ variant: "glass" })}>
              Devenir chauffeur
            </a>
          </div>
        </div>
      </Block>
    </PageShell>
  );
}

export function PricesPage() {
  return (
    <PageShell
      current="tarifs"
      tag="Tarifs"
      title="Le prix avant de partir."
      intro="Avec DaviGoo, vous voyez le prix de la course avant de la confirmer. Les tarifs définitifs du pilote seront publiés ici à l'ouverture."
    >
      <section className="container pt-12">
        <div className="lg-panel flex items-start gap-3 p-5 sm:p-6">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
          <p className="text-muted-foreground">
            <strong className="text-foreground">Montants d'exemple.</strong> Les prix calculés sur cette page sont fictifs et servent à montrer le
            fonctionnement. Les tarifs réels, la commission et les frais d'annulation sont en cours de validation.
          </p>
        </div>
      </section>
      <Estimate />
      <Block title="Comment le prix est calculé">
        <GlassCards
          items={[
            { icon: MapPin, title: "La distance", text: "Le trajet entre le départ et l'arrivée que vous indiquez." },
            { icon: Clock, title: "La durée estimée", text: "Le temps prévu selon le trajet, affiché avec le prix." },
            { icon: Moon, title: "La nuit", text: "Un supplément de nuit est prévu entre 21 h et 6 h, affiché à l'avance." },
          ]}
        />
      </Block>
      <Block title="Trois gammes de véhicules">
        <ul className="grid gap-5 sm:grid-cols-3">
          {CATEGORIES.map((c) => (
            <li key={c.id} className="lg-panel p-6">
              <p className="text-xl font-semibold">{c.label}</p>
              <p className="mt-1 text-muted-foreground">{c.hint}</p>
              <p className="mt-3 font-mono text-xs uppercase tracking-wider text-muted-foreground">{c.seats} places</p>
            </li>
          ))}
        </ul>
      </Block>
      <Block title="Ce qui est déjà décidé">
        <div className="lg-panel p-6 sm:p-8">
          <ul className="grid gap-3 text-muted-foreground">
            <li>• Le prix est toujours affiché avant la confirmation de la course.</li>
            <li>• Les éventuels frais d'attente ou d'annulation tardive seront affichés avant la réservation.</li>
            <li>• Le paiement passera par l'app, via un prestataire de paiement agréé, avec un reçu par e-mail.</li>
          </ul>
        </div>
      </Block>
    </PageShell>
  );
}
