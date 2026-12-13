import { API_BASE_URL } from '../../config';
import { CSRF_HEADER, type SessionUser } from '../../useAuthSession';
import { defaultProfile, type CenterAnimal, type CenterProfile } from './centerData';

type BackendShelter = {
  idCentru: number;
  numeCentru?: string;
  codTara?: string;
  nrTelefon?: string;
  email?: string;
  adresa?: string;
  programLucru?: string;
  urlPozaProfil?: string;
  descriereRo?: string;
  descriereEn?: string;
  oras?: string;
  judet?: string;
  urlSiteOficial?: string;
  urlFacebook?: string;
  urlInstagram?: string;
  tipOrganizatie?: string | null;
  persoanaContact?: string | null;
  titularCont?: string | null;
  banca?: string | null;
  iban?: string | null;
  contributieStandard?: number | null;
  acceptaDonatii?: boolean | null;
};

export type CenterCatalog = {
  isNewShelter: boolean;
  centerId?: number;
  profile?: CenterProfile;
  animals: CenterAnimal[];
};

type SettingsResponse = { shelter: BackendShelter | null; cui?: string | null };

type StoredAnimal = Partial<Omit<CenterAnimal, 'id' | 'status'>> & {
  id?: number;
  Id?: number;
  status?: string | null;
  adoptionType?: string | null;
  locationType?: string | null;
  monthlyDonationTarget?: number | null;
  fundingPercent?: number | null;
  calculatedFundingPercent?: number | null;
  createdAt?: string | null;
  adoptedAt?: string | null;
};

type StoredAnimalView = {
  animal: StoredAnimal;
  medical?: {
    isVaccinated?: boolean | null;
    isDewormed?: boolean | null;
    isSterilized?: boolean | null;
    microchipped?: boolean | null;
    allergiesAndConditions?: string | null;
  } | null;
  imageUrl?: string | null;
  images?: string[];
  statusLocked?: boolean;
};

type SettingsFields = {
  identity: Pick<CenterProfile, 'name' | 'organization' | 'county' | 'city' | 'address' | 'cui'>;
  contact: Pick<CenterProfile, 'contact' | 'prefix' | 'phone' | 'email' | 'website' | 'facebook' | 'instagram' | 'description' | 'descriptionEn'>;
  bank: Pick<CenterProfile, 'holder' | 'bank' | 'iban' | 'acceptsDonations'> & { contribution: string | null };
  photo: Pick<CenterProfile, 'logo'>;
};

export type CenterSettingsUpdate = {
  [Section in keyof SettingsFields]: { section: Section; values: SettingsFields[Section] };
}[keyof SettingsFields];

export class CenterSettingsError extends Error {
  constructor(readonly status: number) {
    super(`Could not save shelter settings (${status})`);
  }
}

export class CenterAnimalError extends Error {
  constructor(readonly status: number) {
    super(`Animal catalog returned ${status}`);
  }
}

function fromStoredAnimal({ animal, medical, imageUrl, images, statusLocked }: StoredAnimalView): CenterAnimal {
  const animalId = animal.id ?? animal.Id;
  if (!animalId || !Number.isSafeInteger(animalId)) throw new Error('Invalid catalog animal ID');
  const status = animal.status?.toLowerCase().trim();
  const photos = images ?? (imageUrl ? [imageUrl] : []);
  const pct = Number(animal.calculatedFundingPercent ?? animal.fundingPercent ?? 0);
  return {
    ...animal,
    id: `catalog-${animalId}`,
    name: animal.name ?? '', age: animal.age ?? '', size: animal.size ?? '', species: animal.species ?? '',
    description: animal.description ?? '', descriptionEn: animal.descriptionEn ?? '',
    status: status === 'adoptat' || status === 'adopted' ? 'adopted'
      : status === 'rezervat' || status === 'reserved' ? 'reserved' : 'available',
    distance: /distan[ctțţ]/i.test(animal.adoptionType ?? ''),
    monthlyGoal: Number(animal.monthlyDonationTarget ?? 0),
    fundingPercent: pct,
    calculatedFundingPercent: pct,
    imageUrl: photos[0] ?? '', photos, statusLocked,
    vaccinated: medical?.isVaccinated ?? false,
    dewormed: medical?.isDewormed ?? false,
    sterilized: medical?.isSterilized ?? false,
    microchipped: medical?.microchipped ?? false,
    allergiesAndConditions: medical?.allergiesAndConditions ?? '',
    addedOn: animal.createdAt?.slice(0, 10) ?? '',
    adoptedOn: animal.adoptedAt?.slice(0, 10),
    housing: animal.locationType?.toLowerCase().includes('foster') ? 'foster' : 'center',
  };
}

const animalPath = '/api/shelter/me/animals';

async function mutateAnimal(path: string, method: 'POST' | 'PATCH', body: object, csrfToken: string | null) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method, credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(csrfToken ? { [CSRF_HEADER]: csrfToken } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new CenterAnimalError(response.status);
  return fromStoredAnimal(await response.json());
}

export function saveCatalogAnimal(draft: CenterAnimal, existing: boolean, csrfToken: string | null) {
  const id = draft.id.replace(/^catalog-/, '');
  const {
    name, species, breed, age, ageGroup, gender, size, color, temperament, housing, status, distance, monthlyGoal,
    needType, vaccinated, dewormed, sterilized, microchipped, petFriendly, childFriendly, apartmentFriendly,
    houseFriendly, allergiesAndConditions, description, descriptionEn, photos,
  } = draft;
  return mutateAnimal(existing ? `${animalPath}/${id}` : animalPath, existing ? 'PATCH' : 'POST', {
    name, species, breed, age, ageGroup, gender, size, color, temperament, housing, status, distance,
    monthlyGoal: distance ? monthlyGoal : null, needType, vaccinated, dewormed, sterilized, microchipped,
    petFriendly, childFriendly, apartmentFriendly, houseFriendly, allergiesAndConditions,
    description, descriptionEn, photos: photos ?? [],
  }, csrfToken);
}

export function changeCatalogAnimalStatus(id: string, status: CenterAnimal['status'], csrfToken: string | null) {
  return mutateAnimal(`${animalPath}/${id.replace(/^catalog-/, '')}/status`, 'PATCH', { status }, csrfToken);
}

export function reorderCatalogAnimalPhotos(id: string, photos: string[], csrfToken: string | null) {
  return mutateAnimal(`${animalPath}/${id.replace(/^catalog-/, '')}/photos`, 'PATCH', { photos }, csrfToken);
}

function profileFromServer({ shelter, cui }: SettingsResponse, user: SessionUser): CenterProfile {
  const defaults = defaultProfile(user);
  if (!shelter) return { ...defaults, cui: cui ?? '' };
  return {
    name: shelter.numeCentru || defaults.name,
    organization: shelter.tipOrganizatie ?? '',
    county: shelter.judet ?? '',
    city: shelter.oras ?? '',
    address: shelter.adresa ?? '',
    cui: cui ?? '',
    logo: shelter.urlPozaProfil ?? '',
    contact: shelter.persoanaContact ?? '',
    prefix: shelter.codTara || defaults.prefix,
    phone: shelter.nrTelefon ?? '',
    email: shelter.email ?? defaults.email,
    website: shelter.urlSiteOficial ?? '',
    facebook: shelter.urlFacebook ?? '',
    instagram: shelter.urlInstagram ?? '',
    description: shelter.descriereRo ?? '',
    descriptionEn: shelter.descriereEn ?? '',
    holder: shelter.titularCont ?? '',
    bank: shelter.banca ?? '',
    iban: shelter.iban ?? '',
    contribution: shelter.contributieStandard == null ? '' : String(shelter.contributieStandard),
    acceptsDonations: shelter.acceptaDonatii ?? false,
  };
}

export async function saveCenterSettings(
  { section, values }: CenterSettingsUpdate, user: SessionUser, csrfToken: string | null,
): Promise<CenterProfile> {
  const response = await fetch(`${API_BASE_URL}/api/shelter/me/${section}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(csrfToken ? { [CSRF_HEADER]: csrfToken } : {}),
    },
    body: JSON.stringify(values),
  });
  if (!response.ok) throw new CenterSettingsError(response.status);
  const payload: SettingsResponse = await response.json();
  if (!payload.shelter) throw new Error('Missing saved shelter profile');
  return profileFromServer(payload, user);
}

export async function fetchCenterCatalog(user: SessionUser, signal: AbortSignal): Promise<CenterCatalog> {
  const response = await fetch(`${API_BASE_URL}/api/shelter/me`, {
    credentials: 'include',
    signal,
  });
  if (!response.ok) throw new Error('Shelter endpoint unavailable');

  const payload: SettingsResponse & {
    isNewShelter: boolean;
    animals?: StoredAnimalView[];
  } = await response.json();

  const profile = profileFromServer(payload, user);

  if (payload.isNewShelter || !payload.shelter) {
    return { isNewShelter: true, profile, animals: [] };
  }

  const rawAnimals = (payload.animals ?? []).map(fromStoredAnimal);
  let animals = rawAnimals;

  if (payload.shelter.idCentru && rawAnimals.some((a) => a.distance)) {
    try {
      const statsRes = await fetch(
        `${API_BASE_URL}/api/donatii/centru/${payload.shelter.idCentru}/statistici`,
        { credentials: 'include', signal }
      );
      if (statsRes.ok) {
        const stats: {
          animale?: { idAnimal: number; stransLuna?: number; procentAcoperit: number }[];
        } = await statsRes.json();
        const byId = new Map((stats.animale ?? []).map((item) => [item.idAnimal, item]));
        animals = rawAnimals.map((a) => {
          const numId = Number(a.id.replace(/^catalog-/, ''));
          const stat = byId.get(numId);
          const bestPct = Math.max(Number(a.fundingPercent ?? 0), Number(stat?.procentAcoperit ?? 0));
          return {
            ...a,
            fundingPercent: bestPct,
            calculatedFundingPercent: bestPct,
            ...(stat ? { fundedAmount: Number(stat.stransLuna ?? 0) } : {}),
          };
        });
      }
    } catch {
      // păstrăm valorile venite din /api/shelter/me
    }
  }

  return {
    isNewShelter: false,
    centerId: payload.shelter.idCentru,
    profile,
    animals,
  };
}