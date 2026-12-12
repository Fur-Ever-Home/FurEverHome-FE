import { API_BASE_URL } from '../config';
import { CSRF_HEADER, type SessionUser } from '../useAuthSession';

export const adopterProfilePath = '/profilul-meu';

const textDefaults = {
  firstName: '',
  lastName: '',
  phonePrefix: '+40',
  phone: '',
  address: '',
  cityCounty: '',
  ageGroup: '',
  housing: '',
  housingArea: '',
  tenure: '',
  hasGarden: '',
  gardenArea: '',
  gardenFenced: '',
  fenceHeight: '',
  hasFloors: '',
  hasElevator: '',
  occupation: '',
  occupationField: '',
  workMode: '',
  householdSize: '',
  children: '',
  childrenVisit: '',
  familyAgrees: '',
  canCollect: '',
  maxPickupKm: '',
  experienceLevel: '',
  experienceDetails: '',
  otherPets: '',
  firstOfSpecies: '',
  petsSterilized: '',
  hoursAlone: '',
  daysAlone: '',
  placeWhenAlone: '',
  placeToSleep: '',
  outdoorAccess: '',
  changesSchedule: '',
  scheduleDetails: '',
  intendsToMove: '',
  moveDetails: '',
  vacationPlan: '',
  adoptionPlans: '',
  acceptsFollowUp: 'no',
  agreesToNotify: 'no',
  agreesToUpdates: 'no',
  autofill: 'yes',
  autoSync: 'no',
};

export const petDefaults = {
  species: '',
  breed: '',
  age: '',
  sex: '',
  sterilized: '',
  temperament: '',
};
export type CurrentPet = typeof petDefaults;
export type ProfileTextKey = keyof typeof textDefaults;
export type AdopterProfile = typeof textDefaults & {
  speciesInterest: string[];
  currentPets: CurrentPet[];
};

export type ProfileLivingConditions = {
  hasOtherPets: 'yes' | 'no';
  isFirstOfSpecies: 'yes' | 'no';
  petDescriptions: string[];
  petsSterilized: 'yes' | 'no' | 'not_applicable';
  hoursAloneOption: string;
  daysAlonePerWeek: string;
  whereAlone: string;
  outdoorAccess: 'yes' | 'no';
  whereSleep: string;
};

function describePet(pet: CurrentPet) {
  return [pet.species, pet.breed, pet.age, pet.temperament].filter((value) => value.trim()).join(', ');
}

export function readProfileLiving(profile: AdopterProfile): ProfileLivingConditions {
  const descriptions = profile.currentPets.map(describePet).filter(Boolean);
  return {
    hasOtherPets: profile.otherPets === 'yes' ? 'yes' : 'no',
    isFirstOfSpecies: profile.firstOfSpecies === 'no' ? 'no' : 'yes',
    petDescriptions: descriptions.length ? descriptions : [''],
    petsSterilized: profile.petsSterilized === 'no' || profile.petsSterilized === 'not_applicable' ? profile.petsSterilized : 'yes',
    hoursAloneOption: profile.hoursAlone,
    daysAlonePerWeek: profile.daysAlone,
    whereAlone: profile.placeWhenAlone,
    outdoorAccess: profile.outdoorAccess === 'yes' ? 'yes' : 'no',
    whereSleep: profile.placeToSleep,
  };
}

export function withProfileLiving(profile: AdopterProfile, living: ProfileLivingConditions): AdopterProfile {
  const currentPets = living.hasOtherPets === 'yes'
    ? living.petDescriptions.flatMap((description, index) => {
        const line = description.trim();
        if (!line) return [];
        const previous = profile.currentPets[index];
        const pet = previous && describePet(previous) === line ? previous : { ...petDefaults, species: line };
        return [{ ...pet, sterilized: living.petsSterilized === 'not_applicable' ? '' : living.petsSterilized }];
      })
    : [];
  return {
    ...profile,
    otherPets: living.hasOtherPets,
    firstOfSpecies: living.isFirstOfSpecies,
    petsSterilized: living.petsSterilized,
    hoursAlone: living.hoursAloneOption,
    daysAlone: living.daysAlonePerWeek,
    placeWhenAlone: living.whereAlone,
    outdoorAccess: living.outdoorAccess,
    placeToSleep: living.whereSleep,
    currentPets,
  };
}

export function emptyAdopterProfile(user?: SessionUser): AdopterProfile {
  return {
    ...textDefaults,
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    speciesInterest: [],
    currentPets: [],
  };
}

function copyStrings<T extends Record<string, string>>(
  defaults: T,
  data: unknown
): T {
  const values = { ...defaults };
  if (data === null || typeof data !== 'object') return values;
  const source = data as Record<string, unknown>;
  for (const key of Object.keys(defaults) as (keyof T & string)[]) {
    if (typeof source[key] === 'string')
      values[key] = source[key] as T[typeof key];
  }
  return values;
}

const profileUrl = `${API_BASE_URL}/api/adopter/profile`;

export async function fetchAdopterProfile(
  signal?: AbortSignal
): Promise<AdopterProfile> {
  const response = await fetch(profileUrl, { credentials: 'include', signal });
  if (!response.ok) throw new Error(`Profile API returned ${response.status}`);

  return decodeAdopterProfile(await response.json());
}

export function decodeAdopterProfile(value: unknown): AdopterProfile {
  const data = value as Record<string, unknown>;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Invalid adopter profile response');
  }
  return {
    ...copyStrings(textDefaults, data),
    speciesInterest: Array.isArray(data.speciesInterest)
      ? data.speciesInterest.filter(
          (value: unknown) => typeof value === 'string'
        )
      : [],
    currentPets: Array.isArray(data.currentPets)
      ? data.currentPets.map((value: unknown) =>
          copyStrings(petDefaults, value)
        )
      : [],
  };
}

export async function saveAdopterProfile(
  profile: AdopterProfile,
  csrfToken: string,
  signal: AbortSignal
) {
  const response = await fetch(profileUrl, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      [CSRF_HEADER]: csrfToken,
    },
    body: JSON.stringify(profile),
    signal,
  });
  if (!response.ok) throw new Error(`Profile API returned ${response.status}`);
  return decodeAdopterProfile(await response.json());
}

const LOCAL_PROFILE_PREFIX = 'fureverhome_adopter_profile_';

export function readLocalProfile(email: string): AdopterProfile | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_PROFILE_PREFIX}${email}`);
    if (!raw) return null;
    return JSON.parse(raw) as AdopterProfile;
  } catch {
    return null;
  }
}

export function writeLocalProfile(
  email: string,
  profile: AdopterProfile
): void {
  try {
    localStorage.setItem(
      `${LOCAL_PROFILE_PREFIX}${email}`,
      JSON.stringify(profile)
    );
  } catch {
    // ignoră erorile de storage
  }
}
