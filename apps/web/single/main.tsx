import "./single.css";
import { DEMO_TODAY } from "@ysb/shared";
// The offline demo pins "today" so its fictional dates stay coherent.
(globalThis as { __YSB_FIXED_TODAY__?: string }).__YSB_FIXED_TODAY__ = DEMO_TODAY;
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./router";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
