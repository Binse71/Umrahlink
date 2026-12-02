import { CityScope } from "@/lib/api";

export const ZIYARAH_PLACES_BY_CITY: Record<CityScope, string[]> = {
  MAKKAH: [
    "Masjid al-Haram",
    "Jabal al-Nour (Hira Cave)",
    "Jabal Thawr",
    "Jannat al-Mualla",
    "Mina",
    "Muzdalifah",
    "Arafat (Jabal al-Rahmah)",
    "Taif Cable Car",
  ],
  MADINAH: [
    "Al-Masjid an-Nabawi",
    "Quba Mosque",
    "Qiblatain Mosque",
    "Mount Uhud",
    "Baqi Cemetery",
    "Seven Mosques (Sab'a Masajid)",
    "Badr Battlefield",
    "Horse Riding (Madinah)",
    "Quad Biking (Madinah)",
  ],
};
