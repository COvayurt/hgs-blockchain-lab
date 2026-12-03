import { createRoot } from "react-dom/client";
import { App } from "./App";
import { BlockObserver } from "./BlockObserver";
import "./styles.css";
import "./layout.css";
createRoot(document.getElementById("root")!).render(
  window.location.pathname.replace(/\/+$/, "") === "/explorer" ? (
    <BlockObserver />
  ) : (
    <App />
  ),
);
