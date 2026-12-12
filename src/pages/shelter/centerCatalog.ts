import { API_BASE_URL } from '../../config';
import type { SessionUser } from '../../useAuthSession';
import type { CenterAnimal, CenterProfile } from './centerData';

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
  oras?: string;
  judet?: string;
  urlSiteOficial?: string;
  urlFacebook?: string;
  urlInstagram?: string;
};

export type CenterCatalog = {
  isNewShelter: boolean;
  profile?: Partial<CenterProfile>;
  animals: CenterAnimal[];
};

export async function fetchCenterCatalog(user: SessionUser, signal: AbortSignal): Promise<CenterCatalog> {
  const response = await fetch(`${API_BASE_URL}/api/shelter/me`, {
    credentials: 'include',
    signal,
  });
  if (!response.ok) throw new Error('Shelter endpoint unavailable');

  const payload: {
    isNewShelter: boolean;
    shelter?: BackendShelter | null;
    animals?: any[];
  } = await response.json();

  if (payload.isNewShelter || !payload.shelter) {
    return { isNewShelter: true, animals: [] };
  }

  const s = payload.shelter;
  const profile: Partial<CenterProfile> = {
    name: s.numeCentru || user.shelterName || '',
    county: s.judet ?? '',
    city: s.oras ?? '',
    address: s.adresa ?? '',
    prefix: s.codTara || '+40',
    phone: s.nrTelefon ?? '',
    email: s.email || user.email,
    website: s.urlSiteOficial || s.urlFacebook || s.urlInstagram || '',
    description: s.descriereRo ?? '',
    logo: s.urlPozaProfil ?? '',
  };

  const animals: CenterAnimal[] = (Array.isArray(payload.animals) ? payload.animals : []).map((entry: any, index: number) => {
    const animal = entry.animal ?? entry;
    const rawId = animal.id ?? animal.idAnimal ?? animal.animalId ?? index;
    const imageUrl = entry.imageUrl ?? animal.imageUrl ?? '';
    const images: string[] = Array.isArray(entry.images) ? entry.images : (Array.isArray(animal.images) ? animal.images : []);
    const status = animal.status?.toLowerCase();
    return {
      ...animal,
      id: `catalog-${rawId}`,
      name: animal.name ?? '',
      age: animal.age ?? '',
      size: animal.size ?? '',
      species: animal.species ?? '',
      description: animal.description ?? animal.descriereRo ?? '',
      descriptionEn: animal.descriptionEn ?? animal.descriereEn ?? '',
      status: status === 'adoptat' || status === 'adopted' ? 'adopted'
        : status === 'rezervat' || status === 'reserved' ? 'reserved' : 'available',
      distance: Boolean(animal.isDistanceAdoption || /distanc|distan.t/i.test(animal.adoptionType ?? '')),
      monthlyGoal: Number(animal.monthlyDonationTarget ?? 0),
      imageUrl,
      photos: [...new Set([imageUrl, ...images].filter((photo): photo is string => Boolean(photo)))],
      addedOn: animal.createdAt ? String(animal.createdAt).slice(0, 10) : '',
      housing: animal.locationType?.toLowerCase().includes('foster') ? 'foster' : 'center',
    };
  });

  return { isNewShelter: false, profile, animals };
}