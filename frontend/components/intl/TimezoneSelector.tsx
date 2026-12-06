"use client";

import { Check, ChevronDown } from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  detectBrowserTimezone,
  findCountryByValue,
  formatTimezoneOption,
  getAllTimezones,
  type TimezoneOption,
} from "@/lib/intl-data";
import { withLocale, type Locale } from "@/lib/i18n";
import styles from "./intl.module.css";

export function TimezoneSelector({
  value,
  onChange,
  countryValue,
  locale,
  id,
}: {
  value: string;
  onChange: (ianaId: string) => void;
  countryValue?: string;
  locale: Locale;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const allTimezones = useMemo(() => getAllTimezones(), []);
  const browserTz = useMemo(() => detectBrowserTimezone(), []);
  const countryRecord = useMemo(() => (countryValue ? findCountryByValue(countryValue) : undefined), [countryValue]);

  const suggestedIds = useMemo(() => {
    const ids: string[] = [];
    if (countryRecord?.timezones?.length) {
      ids.push(...countryRecord.timezones);
    }
    if (browserTz && !ids.includes(browserTz)) {
      ids.push(browserTz);
    }
    return ids;
  }, [countryRecord, browserTz]);

  const suggestedOptions = useMemo(
    () => suggestedIds.map((tzId) => allTimezones.find((o) => o.id === tzId) || formatTimezoneOption(tzId)),
    [suggestedIds, allTimezones]
  );

  const selectedOption = useMemo(
    () => allTimezones.find((t) => t.id === value) || (value ? formatTimezoneOption(value) : null),
    [allTimezones, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allTimezones;
    return allTimezones.filter(
      (tz) =>
        tz.city.toLowerCase().includes(q) ||
        tz.region.toLowerCase().includes(q) ||
        tz.id.toLowerCase().includes(q) ||
        tz.offsetLabel.toLowerCase().includes(q)
    );
  }, [allTimezones, query]);

  useEffect(() => {
    if (open) setTimeout(() => searchRef.current?.focus(), 0);
  }, [open]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  function pick(tz: TimezoneOption) {
    onChange(tz.id);
    setOpen(false);
    setQuery("");
  }

  return (
    <div className={styles.intlRoot} ref={rootRef}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls="timezone-listbox"
        aria-haspopup="listbox"
        className={styles.intlTrigger}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={selectedOption ? undefined : styles.intlPlaceholder}>
          {selectedOption
            ? selectedOption.displayLabel
            : withLocale(locale, "Select time zone", "اختر المنطقة الزمنية")}
        </span>
        <ChevronDown size={16} style={{ color: "#6b7280", flexShrink: 0 }} />
      </button>

      {open ? (
        <div className={styles.intlDropdown}>
          <div className={styles.intlSearchWrap}>
            <input
              ref={searchRef}
              type="search"
              className={styles.intlInput}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={withLocale(locale, "Search by city, region or UTC offset", "ابحث بالمدينة أو المنطقة أو فارق التوقيت")}
              aria-label={withLocale(locale, "Search time zones", "ابحث عن منطقة زمنية")}
            />
          </div>
          <div id="timezone-listbox" className={styles.intlList} role="listbox">
            {!query.trim() && suggestedOptions.length > 0 ? (
              <>
                <div className={styles.intlGroupLabel}>
                  {withLocale(locale, "Suggested time zones", "المناطق الزمنية المقترحة")}
                </div>
                {suggestedOptions.map((tz) => {
                  const isSelected = value === tz.id;
                  return (
                    <button
                      key={`sug-${tz.id}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`${styles.intlOption} ${isSelected ? styles.intlOptionSelected : ""}`}
                      onClick={() => pick(tz)}
                    >
                      <span>{tz.displayLabel}</span>
                      {isSelected ? <Check size={15} /> : null}
                    </button>
                  );
                })}
                <div className={styles.intlGroupLabel}>
                  {withLocale(locale, "All time zones", "جميع المناطق الزمنية")}
                </div>
              </>
            ) : null}

            {filtered.length === 0 ? (
              <div className={styles.intlEmpty}>
                {withLocale(locale, "No matching time zone found", "لم يتم العثور على منطقة زمنية مطابقة")}
              </div>
            ) : (
              filtered.slice(0, 120).map((tz) => {
                const isSelected = value === tz.id;
                return (
                  <button
                    key={tz.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`${styles.intlOption} ${isSelected ? styles.intlOptionSelected : ""}`}
                    onClick={() => pick(tz)}
                  >
                    <span>
                      {tz.displayLabel}
                      {tz.region ? (
                        <span style={{ color: "#9ca3af", fontSize: 12, marginInlineStart: 6 }}>({tz.region})</span>
                      ) : null}
                    </span>
                    {isSelected ? <Check size={15} /> : null}
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
