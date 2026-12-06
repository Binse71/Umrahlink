"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import styles from "./requests.module.css";

export interface FilterOption {
  value: string;
  label: string;
}

interface FilterDropdownProps {
  id?: string;
  label: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
}

export default function FilterDropdown({ id, label, value, options, onChange }: FilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const generatedId = useId();
  const controlId = id || generatedId;
  const listboxId = `${controlId}-listbox`;

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const selected = options.find((opt) => opt.value === value) || options[0];
  const isFiltered = Boolean(value);

  function handleTriggerKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      const idx = options.findIndex((o) => o.value === value);
      const nextIdx =
        e.key === "ArrowDown"
          ? (idx + 1) % options.length
          : (idx - 1 + options.length) % options.length;
      onChange(options[nextIdx].value);
    }
  }

  return (
    <div className={styles.dropdownRoot} ref={rootRef}>
      <button
        id={controlId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleTriggerKeyDown}
        className={`${styles.dropdownTrigger} ${isFiltered ? styles.dropdownTriggerActive : ""}`}
      >
        <span className={styles.dropdownValue}>{selected?.label}</span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`${styles.dropdownChevron} ${open ? styles.dropdownChevronOpen : ""}`}
        />
      </button>

      {open && (
        <ul id={listboxId} role="listbox" aria-label={label} className={styles.dropdownMenu}>
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <li key={opt.value || "__all__"} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`${styles.dropdownOption} ${active ? styles.dropdownOptionActive : ""}`}
                >
                  <span>{opt.label}</span>
                  {active && <Check size={15} aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
