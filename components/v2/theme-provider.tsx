"use client";

import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
} from "react";

type ThemeContextValue = {
  dark: boolean;
  mounted: boolean;
  toggleTheme: () => void;
  setDark: (value: boolean) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  dark: false,
  mounted: false,
  toggleTheme: () => {},
  setDark: () => {},
});

const STORAGE_KEY = "sul-theme";
const listeners = new Set<() => void>();

function subscribeTheme(callback: () => void) {
  listeners.add(callback);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback();
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", handleStorage);
  };
}

function getThemeSnapshot(): boolean {
  return document.documentElement.classList.contains("dark");
}

function getThemeServerSnapshot(): boolean {
  return false;
}

function subscribeMounted() {
  return () => {};
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const dark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot,
  );
  const mounted = useSyncExternalStore(
    subscribeMounted,
    () => true,
    () => false,
  );

  const setDark = useCallback((value: boolean) => {
    document.documentElement.classList.toggle("dark", value);
    try {
      localStorage.setItem(STORAGE_KEY, value ? "dark" : "light");
    } catch {
      // Ignore storage errors in restricted browsing modes.
    }
    listeners.forEach((cb) => cb());
  }, []);

  const toggleTheme = useCallback(() => {
    setDark(!document.documentElement.classList.contains("dark"));
  }, [setDark]);

  return (
    <ThemeContext.Provider value={{ dark, mounted, toggleTheme, setDark }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
