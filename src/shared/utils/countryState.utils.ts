// COUNTRY STATE UTILS FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// COUNTRY STATE CITY
import { Country, State, ICountry, IState } from "country-state-city";

/*----------------------------------
- UTILS
----------------------------------*/

// Resolves a country name or ISO2 code to its ISO2 code
export const getCountryCode = (input: string): string => {
  if (!input) return input;

  const upperInput = input.toUpperCase();

  // Try exact ISO2 code match first
  const countryByCode = Country.getAllCountries().find(
    (c: ICountry) => c.isoCode === upperInput
  );
  if (countryByCode) return countryByCode.isoCode;

  // Fall back to case-insensitive name match
  const countryByName = Country.getAllCountries().find(
    (c: ICountry) => c.name.toLowerCase() === input.toLowerCase()
  );
  return countryByName ? countryByName.isoCode : input;
};

// Resolves a state name or code to its ISO code within a given country
export const getStateCode = (countryInput: string, stateInput: string): string => {
  if (!countryInput || !stateInput) return stateInput;

  const countryIso = getCountryCode(countryInput);
  if (!countryIso) return stateInput;

  const upperStateInput = stateInput.toUpperCase();
  const states: IState[] = State.getStatesOfCountry(countryIso);

  // Try exact state code match first
  const stateByCode = states.find((s: IState) => s.isoCode === upperStateInput);
  if (stateByCode) return stateByCode.isoCode;

  // Fall back to case-insensitive name match
  const stateByName = states.find(
    (s: IState) => s.name.toLowerCase() === stateInput.toLowerCase()
  );
  return stateByName ? stateByName.isoCode : stateInput;
};
