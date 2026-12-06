import { getAllCountries } from "./intl-data";

export const COUNTRY_OPTIONS: string[] = getAllCountries().map((c) => c.nameEn);
export { getAllCountries, findCountryByValue, countryFlagEmoji } from "./intl-data";
