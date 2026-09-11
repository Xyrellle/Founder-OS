import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AppearanceProvider } from "./components/AppearanceProvider";
import MouseTrail from "./components/MouseTrail";
import { MouseTrailProvider } from "./components/MouseTrailProvider";
import { ThemeProvider } from "./components/ThemeProvider";
import { FounderProfileProvider } from "./components/FounderProfileProvider";
import "./styles/app.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <MouseTrailProvider>
        <BrowserRouter>
          <FounderProfileProvider>
            <AppearanceProvider>
              <App />
              <MouseTrail />
            </AppearanceProvider>
          </FounderProfileProvider>
        </BrowserRouter>
      </MouseTrailProvider>
    </ThemeProvider>
  </StrictMode>,
);
