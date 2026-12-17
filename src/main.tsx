import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { isTauri } from "./core/ipc";
import "./index.css";

document.documentElement.toggleAttribute("data-desktop", isTauri());

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><App /></React.StrictMode>
);
