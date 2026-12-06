"use client";

import { CheckCircle2, FileText, Trash2, Upload } from "lucide-react";
import React, { useId, useRef, useState } from "react";

import ws from "@/components/workspace/workspace.module.css";
import { withLocale, type Locale } from "@/lib/i18n";

export function DocumentUploadField({
  locale,
  label,
  accept = ".pdf,.jpg,.jpeg,.png,.webp",
  maxSizeMb = 10,
  uploading = false,
  uploadedFileName,
  onUpload,
  onClear,
}: {
  locale: Locale;
  label: string;
  accept?: string;
  maxSizeMb?: number;
  uploading?: boolean;
  uploadedFileName?: string | null;
  onUpload: (file: File) => Promise<void> | void;
  onClear?: () => void;
}) {
  const t = (en: string, ar: string) => withLocale(locale, en, ar);
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedName, setSelectedName] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (file.size > maxSizeMb * 1024 * 1024) {
      setError(t(`File exceeds ${maxSizeMb} MB limit.`, `حجم الملف يتجاوز الحد الأقصى (${maxSizeMb} ميجابايت).`));
      return;
    }
    setSelectedName(file.name);
    try {
      await onUpload(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Upload failed. Please try again.", "فشل رفع الملف. يرجى المحاولة مجدداً."));
    }
  }

  const displayFile = uploadedFileName || selectedName;

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <label htmlFor={inputId} className={ws.wsLabel}>
        {label}
      </label>
      <div
        style={{
          border: "1px dashed #d1d5db",
          borderRadius: 12,
          padding: 16,
          background: "#f9fafb",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <span
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: uploadedFileName ? "#ecfdf3" : "#ffffff",
              border: "1px solid #e5e7eb",
              color: uploadedFileName ? "#06452f" : "#6b7280",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {uploadedFileName ? <CheckCircle2 size={18} /> : <FileText size={18} />}
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 500, color: "#1d1d1f", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {displayFile || t("Choose a verification document", "اختر مستند التوثيق")}
            </div>
            <div style={{ fontSize: 12, color: "#6b7280" }}>
              {t(`Accepted: PDF, JPG, PNG, WebP · Max ${maxSizeMb} MB`, `الصيغ المقبولة: PDF, JPG, PNG, WebP · الحد الأقصى ${maxSizeMb} ميجابايت`)}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            id={inputId}
            ref={inputRef}
            type="file"
            accept={accept}
            onChange={(e) => void handleFileChange(e)}
            style={{ display: "none" }}
          />
          <button
            type="button"
            disabled={uploading}
            className={ws.wsBtnSecondary}
            style={{ minHeight: 40, padding: "8px 14px" }}
            onClick={() => inputRef.current?.click()}
          >
            <Upload size={15} />
            <span>
              {uploading
                ? t("Uploading...", "جاري الرفع...")
                : displayFile
                ? t("Replace", "استبدال")
                : t("Select file", "اختيار ملف")}
            </span>
          </button>
          {displayFile && onClear ? (
            <button
              type="button"
              disabled={uploading}
              aria-label={t("Remove file", "إزالة الملف")}
              className={ws.wsBtnSecondary}
              style={{ minHeight: 40, padding: "8px 10px", color: "#991b1b" }}
              onClick={() => {
                setSelectedName("");
                if (inputRef.current) inputRef.current.value = "";
                onClear();
              }}
            >
              <Trash2 size={15} />
            </button>
          ) : null}
        </div>
      </div>
      {error ? <div style={{ fontSize: 12, color: "#991b1b" }}>{error}</div> : null}
    </div>
  );
}
