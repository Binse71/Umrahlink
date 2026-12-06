"use client";

import { ChevronDown } from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  findCountryByValue,
  getAllCountries,
  isValidE164,
  normalizePhoneToE164,
  splitE164Phone,
} from "@/lib/intl-data";
import { withLocale, type Locale } from "@/lib/i18n";
import styles from "./intl.module.css";

export function PhoneInput({
  value,
  onChange,
  countryValue,
  locale,
  id,
  required = false,
  placeholder,
}: {
  value: string;
  onChange: (e164: string) => void;
  countryValue?: string;
  locale: Locale;
  id?: string;
  required?: boolean;
  placeholder?: string;
}) {
  const countries = useMemo(() => getAllCountries(), []);
  const countryRecord = useMemo(() => (countryValue ? findCountryByValue(countryValue) : undefined), [countryValue]);
  const initialSplit = useMemo(() => splitE164Phone(value, countryRecord?.code), [value, countryRecord?.code]);

  const [callingCode, setCallingCode] = useState(initialSplit.callingCode);
  const [national, setNational] = useState(initialSplit.national);
  const [codeOpen, setCodeOpen] = useState(false);
  const [codeQuery, setCodeQuery] = useState("");
  const [touched, setTouched] = useState(false);
  const codeBoxRef = useRef<HTMLDivElement | null>(null);

  // Sync external value changes
  useEffect(() => {
    const parsed = splitE164Phone(value, countryRecord?.code);
    if (value) {
      setCallingCode(parsed.callingCode);
      setNational(parsed.national);
    }
  }, [value, countryRecord?.code]);

  // Suggest calling code when country changes ONLY if national number is empty (never overwrite valid entered number)
  useEffect(() => {
    if (countryRecord && !national.trim() && !value.trim()) {
      setCallingCode(countryRecord.callingCode);
    }
  }, [countryRecord, national, value]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (codeBoxRef.current && !codeBoxRef.current.contains(e.target as Node)) {
        setCodeOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const activeFlag = useMemo(() => {
    if (countryRecord && countryRecord.callingCode === callingCode) return countryRecord.flag;
    const match = countries.find((c) => c.callingCode === callingCode);
    return match?.flag || "🌐";
  }, [countries, callingCode, countryRecord]);

  const filteredCountries = useMemo(() => {
    const q = codeQuery.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.nameEn.toLowerCase().includes(q) ||
        c.nameAr.toLowerCase().includes(q) ||
        c.callingCode.includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [countries, codeQuery]);

  function handleNationalChange(raw: string) {
    const digitsOnly = raw.replace(/[^\d\s-]/g, "");
    setNational(digitsOnly);
    const e164 = normalizePhoneToE164(callingCode, digitsOnly);
    onChange(e164);
  }

  function handleCallingCodePick(nextCode: string) {
    setCallingCode(nextCode);
    setCodeOpen(false);
    setCodeQuery("");
    if (national.trim()) {
      onChange(normalizePhoneToE164(nextCode, national));
    }
  }

  const normalized = normalizePhoneToE164(callingCode, national);
  const showInvalid = touched && national.trim().length > 0 && !isValidE164(normalized);

  return (
    <div>
      <div className={styles.phoneWrap}>
        <div className={styles.phoneCodeBox} ref={codeBoxRef}>
          <button
            type="button"
            className={styles.phoneCodeTrigger}
            aria-expanded={codeOpen}
            aria-label={withLocale(locale, "Select calling code", "اختر رمز الاتصال الدولي")}
            onClick={() => setCodeOpen((prev) => !prev)}
          >
            <span>
              {activeFlag} {callingCode}
            </span>
            <ChevronDown size={15} style={{ color: "#6b7280" }} />
          </button>

          {codeOpen ? (
            <div className={styles.intlDropdown} style={{ width: 290 }}>
              <div className={styles.intlSearchWrap}>
                <input
                  type="search"
                  className={styles.intlInput}
                  value={codeQuery}
                  onChange={(e) => setCodeQuery(e.target.value)}
                  placeholder={withLocale(locale, "Search country or +code", "ابحث عن الدولة أو الرمز")}
                />
              </div>
              <div className={styles.intlList} role="listbox">
                {filteredCountries.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    role="option"
                    aria-selected={c.callingCode === callingCode}
                    className={`${styles.intlOption} ${c.callingCode === callingCode ? styles.intlOptionSelected : ""}`}
                    onClick={() => handleCallingCodePick(c.callingCode)}
                  >
                    <span>
                      {c.flag} {locale === "ar" ? c.nameAr : c.nameEn}
                    </span>
                    <span style={{ color: "#6b7280", fontWeight: 500 }}>{c.callingCode}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <input
          id={id}
          type="tel"
          required={required}
          className={styles.phoneNumberInput}
          value={national}
          onChange={(e) => handleNationalChange(e.target.value)}
          onBlur={() => setTouched(true)}
          placeholder={placeholder || withLocale(locale, "712 345 678", "512 345 678")}
          dir="ltr"
        />
      </div>
      {showInvalid ? (
        <div className={styles.fieldError}>
          {withLocale(
            locale,
            "Enter a valid international phone number (7–15 digits including country code)",
            "أدخل رقم هاتف دولي صحيح (من 7 إلى 15 رقماً)"
          )}
        </div>
      ) : null}
    </div>
  );
}
