import { afterEach, describe, expect, it } from "vitest";
import {
  parseTheme,
  parseThemePreset,
  themeFromPreset,
  toggleThemePreset,
  THEME_PRESET_KEY,
  THEME_STORAGE_KEY,
  LEGACY_BACKGROUND_EFFECT_KEY,
  readStoredThemePreset,
  presetOwnsMainStage,
} from "../src/lib/theme";


function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const api = {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(String(key), String(value));
    },
    removeItem(key: string) {
      store.delete(String(key));
    },
    clear() {
      store.clear();
    },
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: api,
    configurable: true,
  });
}

installMemoryLocalStorage();

describe("parseTheme", () => {
  it("returns light only for exact light", () => {
    expect(parseTheme("light")).toBe("light");
  });

  it("defaults to dark for everything else", () => {
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme(null)).toBe("dark");
    expect(parseTheme(undefined)).toBe("dark");
    expect(parseTheme("")).toBe("dark");
    expect(parseTheme("Light")).toBe("dark");
    expect(parseTheme("system")).toBe("dark");
  });
});

describe("theme presets", () => {
  afterEach(() => {
    localStorage.removeItem(THEME_PRESET_KEY);
    localStorage.removeItem(THEME_STORAGE_KEY);
    localStorage.removeItem(LEGACY_BACKGROUND_EFFECT_KEY);
  });

  it("maps presets to dark/light base theme", () => {
    expect(themeFromPreset("founder-dark")).toBe("dark");
    expect(themeFromPreset("liquid-fluid")).toBe("dark");
    expect(themeFromPreset("matrix")).toBe("dark");
    expect(themeFromPreset("founder-soft-light")).toBe("light");
  });

  it("parses preset ids and legacy aliases", () => {
    expect(parseThemePreset("liquid-fluid")).toBe("liquid-fluid");
    expect(parseThemePreset("matrix")).toBe("matrix");
    expect(parseThemePreset("founder-soft-light")).toBe("founder-soft-light");
    expect(parseThemePreset("dark")).toBe("founder-dark");
    expect(parseThemePreset("light")).toBe("founder-soft-light");
    expect(parseThemePreset("nope")).toBe("founder-dark");
  });

  it("toggles Soft Light ↔ Dark (Liquid Fluid / Matrix → Soft Light)", () => {
    expect(toggleThemePreset("founder-dark")).toBe("founder-soft-light");
    expect(toggleThemePreset("founder-soft-light")).toBe("founder-dark");
    expect(toggleThemePreset("liquid-fluid")).toBe("founder-soft-light");
    expect(toggleThemePreset("matrix")).toBe("founder-soft-light");
  });

  it("migrates legacy backgroundEffect=liquid-fluid → Liquid Fluid preset", () => {
    localStorage.setItem(LEGACY_BACKGROUND_EFFECT_KEY, "liquid-fluid");
    expect(readStoredThemePreset()).toBe("liquid-fluid");
    expect(localStorage.getItem(THEME_PRESET_KEY)).toBe("liquid-fluid");
    expect(localStorage.getItem(LEGACY_BACKGROUND_EFFECT_KEY)).toBe("none");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });
});

describe("presetOwnsMainStage", () => {
  it("Matrix and Liquid Fluid own main; Dark/Soft Light do not", () => {
    expect(presetOwnsMainStage("matrix")).toBe(true);
    expect(presetOwnsMainStage("liquid-fluid")).toBe(true);
    expect(presetOwnsMainStage("founder-dark")).toBe(false);
    expect(presetOwnsMainStage("founder-soft-light")).toBe(false);
  });

  it("Matrix XOR Liquid — both own stage but are distinct presets", () => {
    expect(parseThemePreset("matrix")).not.toBe(parseThemePreset("liquid-fluid"));
    expect(presetOwnsMainStage("matrix")).toBe(presetOwnsMainStage("liquid-fluid"));
  });
});
