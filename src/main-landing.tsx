import React from "react";
import ReactDOM from "react-dom/client";
import Page from "@/pages/landing";
import { NovaButton } from "@/components/nova-button";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Page />
    <NovaButton />
  </React.StrictMode>,
);
