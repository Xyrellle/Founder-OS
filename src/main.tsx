import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import MouseTrail from "./components/MouseTrail";
import { MouseTrailProvider } from "./components/MouseTrailProvider";
import { ThemeProvider } from "./components/ThemeProvider";
import "./styles/app.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <MouseTrailProvider>
        <BrowserRouter>
          <App />
          <MouseTrail />
        </BrowserRouter>
      </MouseTrailProvider>
    </ThemeProvider>
  </StrictMode>,
);
