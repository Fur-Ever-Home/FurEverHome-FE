import { API_BASE_URL } from '../config';
import { CSRF_HEADER } from '../useAuthSession';

export const adopterProfilePath = '/profil';

const profileDefaults = {
  firstName: '',
  lastName: '',
  phonePrefix: '+40',
  phone: '',
  address: '',
  housing: '',
  housingArea: '',
  outdoorAccess: '',
  ageGroup: '',
  occupation: '',
  householdSize: '',
  children: '',
  childrenVisit: '',
  familyAgrees: '',
  canCollect: '',
  otherPets: '',
  hoursAlone: '',
  daysAlone: '',
  placeWhenAlone: '',
  adoptionPlans: '',
};

export type AdopterProfile = typeof profileDefaults;

const profileUrl = `${API_BASE_URL}/api/adopter/profile`;

export async function fetchAdopterProfile(
  signal?: AbortSignal
): Promise<AdopterProfile> {
  const response = await fetch(profileUrl, { credentials: 'include', signal });
  if (!response.ok) throw new Error('Could not load adopter profile');

  const data = await response.json();
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Invalid adopter profile response');
  }
  const profile = { ...profileDefaults };
  for (const key of Object.keys(profile) as (keyof AdopterProfile)[]) {
    if (typeof data[key] === 'string') profile[key] = data[key];
  }
  return profile;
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
  if (!response.ok) throw new Error('Could not save adopter profile');
}
