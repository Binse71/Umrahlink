type BookingReferenceInput = {
  id: number;
  created_at?: string;
  service_type?: string;
  service_title?: string;
  display_reference?: string;
};

export function resolveBookingDisplayReference(booking: BookingReferenceInput) {
  const explicit = String(booking.display_reference || "").trim();
  if (explicit) {
    return explicit;
  }

  const normalizedType = String(booking.service_type || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");

  let prefix = "BK";
  if (normalizedType === "UMRAH_BADAL") {
    prefix = "UB";
  } else if (normalizedType === "ZIYARAH_GUIDE") {
    prefix = "ZM";
  } else if (normalizedType === "UMRAH_ASSISTANT") {
    prefix = "AS";
  } else {
    const normalizedTitle = String(booking.service_title || "").trim().toUpperCase();
    if (normalizedTitle.includes("UMRAH BADAL")) {
      prefix = "UB";
    } else if (normalizedTitle.includes("ZIYARAH")) {
      prefix = "ZM";
    } else if (normalizedTitle.includes("ASSISTANT")) {
      prefix = "AS";
    }
  }

  const year = booking.created_at ? new Date(booking.created_at).getFullYear() : new Date().getFullYear();
  const sequence = 71000 + Number(booking.id || 0);
  return `${prefix}-${year}-${String(sequence).padStart(6, "0")}`;
}
