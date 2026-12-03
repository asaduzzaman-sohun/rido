"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type Theme = "light" | "dark";
export type Lang = "en" | "bn";

interface UiContextValue {
  theme: Theme;
  lang: Lang;
  toggleTheme: () => void;
  toggleLang: () => void;
  t: (en: string, bn: string) => string;
}

const UiContext = createContext<UiContextValue>({
  theme: "light",
  lang: "en",
  toggleTheme: () => {},
  toggleLang: () => {},
  t: (en) => en,
});

export function UiProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  const [lang, setLang] = useState<Lang>("en");

  useEffect(() => {
    const savedTheme = localStorage.getItem("rido.theme");
    if (savedTheme === "dark" || savedTheme === "light") {
      setTheme(savedTheme);
      document.documentElement.dataset.theme = savedTheme;
    }
    const savedLang = localStorage.getItem("rido.lang");
    if (savedLang === "bn" || savedLang === "en") {
      setLang(savedLang);
      document.documentElement.lang = savedLang;
    }
  }, []);

  function toggleTheme() {
    const next: Theme = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    localStorage.setItem("rido.theme", next);
  }

  function toggleLang() {
    const next: Lang = lang === "en" ? "bn" : "en";
    setLang(next);
    document.documentElement.lang = next;
    localStorage.setItem("rido.lang", next);
  }

  const t = (en: string, bn: string) => (lang === "bn" ? bn : en);

  return (
    <UiContext.Provider value={{ theme, lang, toggleTheme, toggleLang, t }}>
      {children}
    </UiContext.Provider>
  );
}

export function useUi() {
  return useContext(UiContext);
}
