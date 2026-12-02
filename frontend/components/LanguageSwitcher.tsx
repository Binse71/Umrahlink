"use client";

import { Globe } from "lucide-react";

import { useLanguage } from "@/components/LanguageProvider";

export default function LanguageSwitcher() {
  const { locale, setLocale } = useLanguage();

  return (
    <div className="ul-lang-switch" role="group" aria-label="Language switcher">
      <Globe size={15} strokeWidth={1.75} className="ul-lang-icon" aria-hidden="true" />
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={`ul-lang-btn ${locale === "en" ? "is-active" : ""}`}
        aria-pressed={locale === "en"}
      >
        EN
      </button>
      <span className="ul-lang-sep" aria-hidden="true">|</span>
      <button
        type="button"
        onClick={() => setLocale("ar")}
        className={`ul-lang-btn ${locale === "ar" ? "is-active" : ""}`}
        aria-pressed={locale === "ar"}
      >
        العربية
      </button>
    </div>
  );
}
