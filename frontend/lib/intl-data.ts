export interface CountryRecord {
  code: string; // ISO 3166-1 alpha-2
  nameEn: string;
  nameAr: string;
  flag: string;
  callingCode: string; // e.g. "+966"
  aliases: string[];
  timezones: string[];
}

export interface TimezoneOption {
  id: string; // Canonical IANA e.g. "Asia/Riyadh"
  city: string;
  region: string;
  offsetLabel: string; // e.g. "UTC+03:00"
  displayLabel: string; // e.g. "Riyadh — UTC+03:00"
}

// All 249 officially assigned ISO 3166-1 alpha-2 country/territory codes
export const ISO_ALPHA2_CODES: readonly string[] = [
  "AF", "AX", "AL", "DZ", "AS", "AD", "AO", "AI", "AQ", "AG", "AR", "AM", "AW", "AU", "AT", "AZ",
  "BS", "BH", "BD", "BB", "BY", "BE", "BZ", "BJ", "BM", "BT", "BO", "BQ", "BA", "BW", "BV", "BR",
  "IO", "BN", "BG", "BF", "BI", "CV", "KH", "CM", "CA", "KY", "CF", "TD", "CL", "CN", "CX", "CC",
  "CO", "KM", "CG", "CD", "CK", "CR", "CI", "HR", "CU", "CW", "CY", "CZ", "DK", "DJ", "DM", "DO",
  "EC", "EG", "SV", "GQ", "ER", "EE", "SZ", "ET", "FK", "FO", "FJ", "FI", "FR", "GF", "PF", "TF",
  "GA", "GM", "GE", "DE", "GH", "GI", "GR", "GL", "GD", "GP", "GU", "GT", "GG", "GN", "GW", "GY",
  "HT", "HM", "VA", "HN", "HK", "HU", "IS", "IN", "ID", "IR", "IQ", "IE", "IM", "IL", "IT", "JM",
  "JP", "JE", "JO", "KZ", "KE", "KI", "KP", "KR", "KW", "KG", "LA", "LV", "LB", "LS", "LR", "LY",
  "LI", "LT", "LU", "MO", "MG", "MW", "MY", "MV", "ML", "MT", "MH", "MQ", "MR", "MU", "YT", "MX",
  "FM", "MD", "MC", "MN", "ME", "MS", "MA", "MZ", "MM", "NA", "NR", "NP", "NL", "NC", "NZ", "NI",
  "NE", "NG", "NU", "NF", "MK", "MP", "NO", "OM", "PK", "PW", "PS", "PA", "PG", "PY", "PE", "PH",
  "PN", "PL", "PT", "PR", "QA", "RE", "RO", "RU", "RW", "BL", "SH", "KN", "LC", "MF", "PM", "VC",
  "WS", "SM", "ST", "SA", "SN", "RS", "SC", "SL", "SG", "SX", "SK", "SI", "SB", "SO", "ZA", "GS",
  "SS", "ES", "LK", "SD", "SR", "SJ", "SE", "CH", "SY", "TW", "TJ", "TZ", "TH", "TL", "TG", "TK",
  "TO", "TT", "TN", "TR", "TM", "TC", "TV", "UG", "UA", "AE", "GB", "US", "UM", "UY", "UZ", "VU",
  "VE", "VN", "VG", "VI", "WF", "EH", "YE", "ZM", "ZW",
];

// E.164 calling codes by ISO 3166-1 alpha-2
export const CALLING_CODES_BY_COUNTRY: Record<string, string> = {
  AF: "+93", AX: "+358", AL: "+355", DZ: "+213", AS: "+1684", AD: "+376", AO: "+244", AI: "+1264",
  AQ: "+672", AG: "+1268", AR: "+54", AM: "+374", AW: "+297", AU: "+61", AT: "+43", AZ: "+994",
  BS: "+1242", BH: "+973", BD: "+880", BB: "+1246", BY: "+375", BE: "+32", BZ: "+501", BJ: "+229",
  BM: "+1441", BT: "+975", BO: "+591", BQ: "+599", BA: "+387", BW: "+267", BV: "+47", BR: "+55",
  IO: "+246", BN: "+673", BG: "+359", BF: "+226", BI: "+257", CV: "+238", KH: "+855", CM: "+237",
  CA: "+1", KY: "+1345", CF: "+236", TD: "+235", CL: "+56", CN: "+86", CX: "+61", CC: "+61",
  CO: "+57", KM: "+269", CG: "+242", CD: "+243", CK: "+682", CR: "+506", CI: "+225", HR: "+385",
  CU: "+53", CW: "+599", CY: "+357", CZ: "+420", DK: "+45", DJ: "+253", DM: "+1767", DO: "+1809",
  EC: "+593", EG: "+20", SV: "+503", GQ: "+240", ER: "+291", EE: "+372", SZ: "+268", ET: "+251",
  FK: "+500", FO: "+298", FJ: "+679", FI: "+358", FR: "+33", GF: "+594", PF: "+689", TF: "+262",
  GA: "+241", GM: "+220", GE: "+995", DE: "+49", GH: "+233", GI: "+350", GR: "+30", GL: "+299",
  GD: "+1473", GP: "+590", GU: "+1671", GT: "+502", GG: "+44", GN: "+224", GW: "+245", GY: "+592",
  HT: "+509", HM: "+672", VA: "+379", HN: "+504", HK: "+852", HU: "+36", IS: "+354", IN: "+91",
  ID: "+62", IR: "+98", IQ: "+964", IE: "+353", IM: "+44", IL: "+972", IT: "+39", JM: "+1876",
  JP: "+81", JE: "+44", JO: "+962", KZ: "+7", KE: "+254", KI: "+686", KP: "+850", KR: "+82",
  KW: "+965", KG: "+996", LA: "+856", LV: "+371", LB: "+961", LS: "+266", LR: "+231", LY: "+218",
  LI: "+423", LT: "+370", LU: "+352", MO: "+853", MG: "+261", MW: "+265", MY: "+60", MV: "+960",
  ML: "+223", MT: "+356", MH: "+692", MQ: "+596", MR: "+222", MU: "+230", YT: "+262", MX: "+52",
  FM: "+691", MD: "+373", MC: "+377", MN: "+976", ME: "+382", MS: "+1664", MA: "+212", MZ: "+258",
  MM: "+95", NA: "+264", NR: "+674", NP: "+977", NL: "+31", NC: "+687", NZ: "+64", NI: "+505",
  NE: "+227", NG: "+234", NU: "+683", NF: "+672", MK: "+389", MP: "+1670", NO: "+47", OM: "+968",
  PK: "+92", PW: "+680", PS: "+970", PA: "+507", PG: "+675", PY: "+595", PE: "+51", PH: "+63",
  PN: "+64", PL: "+48", PT: "+351", PR: "+1787", QA: "+974", RE: "+262", RO: "+40", RU: "+7",
  RW: "+250", BL: "+590", SH: "+290", KN: "+1869", LC: "+1758", MF: "+590", PM: "+508", VC: "+1784",
  WS: "+685", SM: "+378", ST: "+239", SA: "+966", SN: "+221", RS: "+381", SC: "+248", SL: "+232",
  SG: "+65", SX: "+1721", SK: "+421", SI: "+386", SB: "+677", SO: "+252", ZA: "+27", GS: "+500",
  SS: "+211", ES: "+34", LK: "+94", SD: "+249", SR: "+597", SJ: "+47", SE: "+46", CH: "+41",
  SY: "+963", TW: "+886", TJ: "+992", TZ: "+255", TH: "+66", TL: "+670", TG: "+228", TK: "+690",
  TO: "+676", TT: "+1868", TN: "+216", TR: "+90", TM: "+993", TC: "+1649", TV: "+688", UG: "+256",
  UA: "+380", AE: "+971", GB: "+44", US: "+1", UM: "+1", UY: "+598", UZ: "+998", VU: "+678",
  VE: "+58", VN: "+84", VG: "+1284", VI: "+1340", WF: "+681", EH: "+212", YE: "+967", ZM: "+260",
  ZW: "+263",
};

const COUNTRY_ALIASES: Record<string, string[]> = {
  SA: ["KSA", "Saudi", "Kingdom of Saudi Arabia"],
  GB: ["UK", "United Kingdom", "Britain", "Great Britain", "England"],
  US: ["USA", "United States", "America"],
  AE: ["UAE", "Emirates", "Dubai"],
  KE: ["Kenya"],
  SO: ["Somalia"],
  UG: ["Uganda"],
  TZ: ["Tanzania"],
  ET: ["Ethiopia"],
  CI: ["Ivory Coast", "Cote d'Ivoire"],
  TR: ["Turkey", "Turkiye"],
  PS: ["Palestine"],
};

const COUNTRY_TIMEZONES: Record<string, string[]> = {
  SA: ["Asia/Riyadh"],
  KE: ["Africa/Nairobi"],
  SO: ["Africa/Mogadishu"],
  UG: ["Africa/Kampala"],
  TZ: ["Africa/Dar_es_Salaam"],
  ET: ["Africa/Addis_Ababa"],
  GB: ["Europe/London"],
  US: ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu"],
  CA: ["America/Toronto", "America/Winnipeg", "America/Edmonton", "America/Vancouver"],
  AU: ["Australia/Sydney", "Australia/Melbourne", "Australia/Brisbane", "Australia/Perth", "Australia/Adelaide"],
  ID: ["Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura"],
  MY: ["Asia/Kuala_Lumpur"],
  TR: ["Europe/Istanbul"],
  AE: ["Asia/Dubai"],
  EG: ["Africa/Cairo"],
  PK: ["Asia/Karachi"],
  IN: ["Asia/Kolkata"],
  BD: ["Asia/Dhaka"],
  NG: ["Africa/Lagos"],
  ZA: ["Africa/Johannesburg"],
  FR: ["Europe/Paris"],
  DE: ["Europe/Berlin"],
  RU: ["Europe/Moscow", "Asia/Yekaterinburg", "Asia/Novosibirsk", "Asia/Vladivostok"],
  BR: ["America/Sao_Paulo", "America/Manaus"],
};

export function countryFlagEmoji(alpha2: string): string {
  const code = (alpha2 || "").toUpperCase();
  if (code.length !== 2) return "🌍";
  const first = 0x1f1e6 + code.charCodeAt(0) - 65;
  const second = 0x1f1e6 + code.charCodeAt(1) - 65;
  return String.fromCodePoint(first, second);
}

let cachedCountries: CountryRecord[] | null = null;

export function getAllCountries(): CountryRecord[] {
  if (cachedCountries) return cachedCountries;
  let enDisplay: Intl.DisplayNames | null = null;
  let arDisplay: Intl.DisplayNames | null = null;
  try {
    enDisplay = new Intl.DisplayNames(["en"], { type: "region" });
    arDisplay = new Intl.DisplayNames(["ar"], { type: "region" });
  } catch {
    // Fallback handled below
  }

  cachedCountries = ISO_ALPHA2_CODES.map((code) => {
    const nameEn = enDisplay?.of(code) || code;
    const nameAr = arDisplay?.of(code) || nameEn;
    return {
      code,
      nameEn,
      nameAr,
      flag: countryFlagEmoji(code),
      callingCode: CALLING_CODES_BY_COUNTRY[code] || "+1",
      aliases: COUNTRY_ALIASES[code] || [],
      timezones: COUNTRY_TIMEZONES[code] || [],
    };
  }).sort((a, b) => a.nameEn.localeCompare(b.nameEn));

  return cachedCountries;
}

export function findCountryByValue(raw: string): CountryRecord | undefined {
  const q = (raw || "").trim().toLowerCase();
  if (!q) return undefined;
  return getAllCountries().find(
    (c) =>
      c.code.toLowerCase() === q ||
      c.nameEn.toLowerCase() === q ||
      c.nameAr.toLowerCase() === q ||
      c.aliases.some((a) => a.toLowerCase() === q)
  );
}

export function getTimezoneOffsetLabel(tzId: string): string {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tzId,
      timeZoneName: "shortOffset",
    }).formatToParts(now);
    const offsetPart = parts.find((p) => p.type === "timeZoneName")?.value || "GMT";
    if (offsetPart === "GMT" || offsetPart === "UTC") return "UTC+00:00";
    const match = offsetPart.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    if (!match) return offsetPart.replace("GMT", "UTC");
    const sign = match[1];
    const hrs = match[2].padStart(2, "0");
    const mins = (match[3] || "00").padStart(2, "0");
    return `UTC${sign}${hrs}:${mins}`;
  } catch {
    return "UTC+00:00";
  }
}

export function formatTimezoneOption(tzId: string): TimezoneOption {
  const parts = tzId.split("/");
  const city = (parts[parts.length - 1] || tzId).replaceAll("_", " ");
  const region = parts.length > 1 ? parts[0].replaceAll("_", " ") : "";
  const offsetLabel = getTimezoneOffsetLabel(tzId);
  return {
    id: tzId,
    city,
    region,
    offsetLabel,
    displayLabel: `${city} — ${offsetLabel}`,
  };
}

let cachedTimezones: TimezoneOption[] | null = null;

export function getAllTimezones(): TimezoneOption[] {
  if (cachedTimezones) return cachedTimezones;
  let ids: string[] = [];
  try {
    if (typeof Intl !== "undefined" && typeof (Intl as any).supportedValuesOf === "function") {
      ids = (Intl as any).supportedValuesOf("timeZone");
    }
  } catch {
    ids = [];
  }
  if (!ids || ids.length === 0) {
    ids = [
      "UTC",
      "Asia/Riyadh",
      "Africa/Nairobi",
      "Africa/Mogadishu",
      "Africa/Kampala",
      "Africa/Dar_es_Salaam",
      "Africa/Addis_Ababa",
      "Africa/Cairo",
      "Europe/London",
      "Europe/Istanbul",
      "Europe/Paris",
      "Europe/Berlin",
      "America/New_York",
      "America/Chicago",
      "America/Denver",
      "America/Los_Angeles",
      "Asia/Dubai",
      "Asia/Karachi",
      "Asia/Kolkata",
      "Asia/Jakarta",
      "Asia/Kuala_Lumpur",
    ];
  }
  if (!ids.includes("UTC")) ids = ["UTC", ...ids];
  cachedTimezones = ids.map(formatTimezoneOption);
  return cachedTimezones;
}

export function detectBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function normalizePhoneToE164(callingCode: string, nationalNumber: string): string {
  const digits = nationalNumber.replace(/[^\d]/g, "").replace(/^0+/, "");
  const code = callingCode.startsWith("+") ? callingCode : `+${callingCode.replace(/[^\d]/g, "")}`;
  if (!digits) return "";
  return `${code}${digits}`;
}

export function isValidE164(phone: string): boolean {
  return /^\+[1-9]\d{6,14}$/.test((phone || "").trim());
}

export function splitE164Phone(e164: string, fallbackCountryCode?: string): { callingCode: string; national: string } {
  const cleaned = (e164 || "").replace(/[\s\-()]/g, "").trim();
  const defaultCode = (fallbackCountryCode && CALLING_CODES_BY_COUNTRY[fallbackCountryCode]) || "+966";
  if (!cleaned.startsWith("+")) {
    return { callingCode: defaultCode, national: cleaned };
  }
  const uniqueCodes = Array.from(new Set(Object.values(CALLING_CODES_BY_COUNTRY))).sort((a, b) => b.length - a.length);
  for (const code of uniqueCodes) {
    if (cleaned.startsWith(code)) {
      return { callingCode: code, national: cleaned.slice(code.length) };
    }
  }
  return { callingCode: defaultCode, national: cleaned.replace(/^\+/, "") };
}

export const LEARN_SPECIALISATION_SUGGESTIONS: Record<string, string[]> = {
  quran: ["Tajweed", "Hifdh", "Qur'an recitation", "Qiraat", "Qur'an memorisation", "Qur'an revision", "Noorani Qaida"],
  arabic: ["Arabic grammar", "Arabic conversation", "Classical Arabic", "Modern Standard Arabic", "Arabic pronunciation", "Arabic reading and writing"],
  "islamic-studies": ["Fiqh", "Hadith", "Aqeedah", "Tafsir", "Seerah", "Islamic jurisprudence"],
  english: ["Business English", "Conversational English", "English grammar", "English pronunciation", "Academic English", "Exam preparation"],
  "kids-and-families": ["Children's Qur'an", "Beginner Arabic for kids", "Youth Islamic studies", "Family study circles"],
  "other-languages": ["Beginner speaking", "Grammar foundations", "Fluency coaching", "Travel conversation"],
};

export const REQUESTS_SKILLS_SUGGESTIONS: string[] = [
  "React",
  "Python",
  "Web development",
  "Graphic design",
  "UI/UX design",
  "Arabic translation",
  "Copywriting",
  "Search engine optimisation",
  "Video editing",
  "Digital marketing",
  "Brand identity",
  "Mobile app development",
];

export function validateCustomSkill(raw: string): { valid: boolean; value: string; error?: string } {
  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (cleaned.length < 2 || cleaned.length > 60) {
    return { valid: false, value: cleaned, error: "Must be between 2 and 60 characters" };
  }
  if (/[<>]/.test(cleaned)) {
    return { valid: false, value: cleaned, error: "Invalid characters" };
  }
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(cleaned) || /(https?:\/\/|www\.)/i.test(cleaned)) {
    return { valid: false, value: cleaned, error: "Contact details and URLs are not allowed" };
  }
  return { valid: true, value: cleaned };
}
