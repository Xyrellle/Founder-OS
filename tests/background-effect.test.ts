import { afterEach, describe, expect, it } from "vitest";
import {
  migrateLegacyLiquidFluidToThemePreset,
  parseBackgroundEffect,
  BACKGROUND_EFFECT_KEY,
} from "../src/lib/backgroundEffect";
import { THEME_PRESET_KEY, THEME_STORAGE_KEY } from "../src/lib/theme";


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

describe("parseBackgroundEffect", () => {
  it("defaults to none", () => {
    expect(parseBackgroundEffect(null)).toBe("none");
    expect(parseBackgroundEffect("nope")).toBe("none");
  });
  it("accepts liquid-fluid (legacy)", () => {
    expect(parseBackgroundEffect("liquid-fluid")).toBe("liquid-fluid");
  });
});

describe("migrateLegacyLiquidFluidToThemePreset", () => {
  afterEach(() => {
    localStorage.removeItem(BACKGROUND_EFFECT_KEY);
    localStorage.removeItem(THEME_PRESET_KEY);
    localStorage.removeItem(THEME_STORAGE_KEY);
  });

  it("moves liquid-fluid effect into theme preset storage", () => {
    localStorage.setItem(BACKGROUND_EFFECT_KEY, "liquid-fluid");
    expect(migrateLegacyLiquidFluidToThemePreset()).toBe(true);
    expect(localStorage.getItem(THEME_PRESET_KEY)).toBe("liquid-fluid");
    expect(localStorage.getItem(BACKGROUND_EFFECT_KEY)).toBe("none");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("no-ops when effect is none", () => {
    localStorage.setItem(BACKGROUND_EFFECT_KEY, "none");
    expect(migrateLegacyLiquidFluidToThemePreset()).toBe(false);
  });
});
