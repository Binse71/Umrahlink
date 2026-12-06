"use client";

import { Check, ChevronDown } from "lucide-react";
import React, { useEffect, useId, useRef, useState } from "react";
import styles from "@/components/intl/intl.module.css";

export interface SelectOption {
  value: string;
  label: string;
}

export function SelectDropdown({
  value,
  onChange,
  options,
  placeholder = "Select an option",
  id,
  disabled = false,
}: {
  value: string;
  onChange: (nextValue: string) => void;
  options: SelectOption[];
  placeholder?: string;
  id?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  const selected = options.find((o) => o.value === value) ?? null;

  useEffect(() => {
    if (open) {
      const idx = selected ? options.findIndex((o) => o.value === selected.value) : 0;
      setHighlightIdx(idx >= 0 ? idx : 0);
    }
  }, [open, options, selected]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        if (!disabled) setOpen(true);
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIdx((p) => Math.min(p + 1, options.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIdx((p) => Math.max(p - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const picked = options[highlightIdx];
      if (picked) {
        onChange(picked.value);
        setOpen(false);
      }
    }
  }

  return (
    <div className={styles.intlRoot} ref={rootRef} onKeyDown={handleKeyDown}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-haspopup="listbox"
        className={`${styles.intlTrigger} ${disabled ? styles.intlTriggerDisabled : ""}`}
        onClick={() => !disabled && setOpen((p) => !p)}
      >
        <span className={selected ? undefined : styles.intlPlaceholder}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={16} style={{ color: "#6b7280", flexShrink: 0 }} />
      </button>

      {open ? (
        <div className={styles.intlDropdown}>
          <div id={listboxId} className={styles.intlList} role="listbox">
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`${styles.intlOption} ${isSelected ? styles.intlOptionSelected : ""}`}
                  style={idx === highlightIdx && !isSelected ? { background: "#f9fafb" } : undefined}
                  onMouseEnter={() => setHighlightIdx(idx)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                >
                  <span>{opt.label}</span>
                  {isSelected ? <Check size={15} /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
