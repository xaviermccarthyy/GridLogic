import { useEffect, useMemo, useState } from "react";
import { readProfiles, writeProfiles } from "../utils/storage";

const STORAGE_KEY = "uas-pilot-theme";
const ACCENT_KEY = "uas-pilot-accent";
const OUTLINE_KEY = "uas-pilot-outline";

export type ThemeMode = "light" | "dark";

const themeDefaults: Record<ThemeMode, { accent: string; outline: string }> = {
  light: {
    accent: "#38bdf8",
    outline: "#cbd5f5",
  },
  dark: {
    accent: "#8b5cf6",
    outline: "#2c3556",
  },
};

function loadTheme(): ThemeMode {
  const raw = readProfiles();
  if (!raw) return "light";
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed[STORAGE_KEY] === "dark") return "dark";
    return "light";
  } catch {
    return "light";
  }
}

function saveTheme(mode: ThemeMode) {
  const raw = readProfiles();
  const data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  data[STORAGE_KEY] = mode;
  writeProfiles(JSON.stringify(data));
}

function loadColor(key: string, mode: ThemeMode, fallback: string) {
  const raw = readProfiles();
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed[key] === "string") return parsed[key] as string;
    return fallback;
  } catch {
    return fallback;
  }
}

function saveColor(key: string, value: string) {
  const raw = readProfiles();
  const data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  data[key] = value;
  writeProfiles(JSON.stringify(data));
}

export function useTheme() {
  const [mode, setMode] = useState<ThemeMode>(loadTheme);
  const [accentColor, setAccentColorState] = useState(() =>
    loadColor(ACCENT_KEY, mode, themeDefaults[mode].accent)
  );
  const [outlineColor, setOutlineColorState] = useState(() =>
    loadColor(OUTLINE_KEY, mode, themeDefaults[mode].outline)
  );

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", mode);
  }, [mode]);

  useEffect(() => {
    document.documentElement.style.setProperty("--accent", accentColor);
    document.documentElement.style.setProperty("--outline", outlineColor);
  }, [accentColor, outlineColor]);

  const toggleTheme = () => {
    const next: ThemeMode = mode === "light" ? "dark" : "light";
    setMode(next);
    saveTheme(next);
  };

  const setAccentColor = (value: string) => {
    setAccentColorState(value);
    saveColor(ACCENT_KEY, value);
  };

  const setOutlineColor = (value: string) => {
    setOutlineColorState(value);
    saveColor(OUTLINE_KEY, value);
  };

  const resetTheme = () => {
    const defaults = themeDefaults[mode];
    setAccentColorState(defaults.accent);
    setOutlineColorState(defaults.outline);
    saveColor(ACCENT_KEY, defaults.accent);
    saveColor(OUTLINE_KEY, defaults.outline);
  };

  const label = useMemo(() => (mode === "light" ? "Light" : "Dark"), [mode]);

  return {
    mode,
    label,
    toggleTheme,
    accentColor,
    outlineColor,
    setAccentColor,
    setOutlineColor,
    resetTheme,
  };
}
