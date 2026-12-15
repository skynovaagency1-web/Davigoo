import React from "react";
import ReactDOM from "react-dom/client";
import { Header } from "@/components/ui/header-1";
import FooterSection from "@/components/ui/footer";
import { NovaButton } from "@/components/nova-button";
import "./index.css";

// Hidden test page (/test-nova, noindex, not in the sitemap or menu) for the "Parler à Nova" voice button.
function TestNova() {
  return (
    <>
      <Header current="home" />
      <main className="container py-10 sm:py-16">
        <div className="lg-panel px-6 py-12 sm:px-12">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-foreground/70">Page de test · non publique</p>
          <h1 className="mt-4 font-display text-5xl leading-[0.95] sm:text-7xl">Parler à Nova</h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
            Touchez le bouton rond en bas à droite pour appeler Nova, la réceptionniste vocale de DaviGoo, depuis votre navigateur.
          </p>
        </div>
      </main>
      <FooterSection />
      <NovaButton />
    </>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <TestNova />
  </React.StrictMode>,
);
