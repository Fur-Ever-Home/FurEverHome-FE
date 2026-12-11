import { API_BASE_URL } from '../../config';
import type { SessionUser } from '../../useAuthSession';
import type { CenterAnimal, CenterProfile } from './centerData';

type PublicShelter = {
  id: number;
  name: string;
  email?: string;
  county?: string;
  city?: string;
  address?: string;
  phone?: string;
  socialLinks?: { facebook?: string; instagram?: string };
};

type PublicAnimal = Omit<CenterAnimal, 'id' | 'status' | 'distance' | 'addedOn' | 'monthlyGoal'> & {
  id: number;
  shelterId: number;
  status?: string;
  adoptionType?: string;
  isDistanceAdoption?: boolean;
  locationType?: string;
  monthlyDonationTarget?: number;
  fundedAmount?: number;
  fundingMonth?: string;
  images?: string[];
  createdAt?: string;
};

export type CenterCatalog = { profile?: Partial<CenterProfile>; animals: CenterAnimal[] };

export async function fetchCenterCatalog(user: SessionUser, signal: AbortSignal): Promise<CenterCatalog> {
  const email = user.email.trim().toLowerCase();
  if (!email) return { animals: [] };

  const response = await fetch(`${API_BASE_URL}/api/shelters`, { signal });
  if (!response.ok) throw new Error('Shelter catalog unavailable');
  const publicShelters: PublicShelter[] = await response.json();
  if (!Array.isArray(publicShelters)) throw new Error('Invalid shelter catalog');
  const matches = publicShelters.filter((shelter) => shelter.email?.trim().toLowerCase() === email);
  if (matches.length !== 1 || !Number.isInteger(matches[0].id)) return { animals: [] };
  const shelter = matches[0];
  const phone = shelter.phone?.trim() ?? '';
  const romanianPhone = phone.match(/^(?:\+40|0040)\s*(.+)$/);
  const profile: Partial<CenterProfile> = {
    name: shelter.name || user.shelterName || '',
    county: shelter.county ?? '',
    city: shelter.city ?? '',
    address: shelter.address ?? '',
    phone: phone.startsWith('+') && !romanianPhone ? '' : romanianPhone?.[1] ?? phone,
    website: shelter.socialLinks?.facebook || shelter.socialLinks?.instagram || '',
  };

  const animalResponse = await fetch(`${API_BASE_URL}/api/animals?shelterId=${encodeURIComponent(shelter.id)}`, { signal });
  if (!animalResponse.ok) throw new Error('Center animals unavailable');
  const publishedAnimals: PublicAnimal[] = await animalResponse.json();
  if (!Array.isArray(publishedAnimals)) throw new Error('Invalid animal catalog');
  const animals = publishedAnimals.filter((animal) => animal.shelterId === shelter.id && Number.isInteger(animal.id))
    .map((animal): CenterAnimal => {
      const status = animal.status?.toLowerCase();
      return {
        ...animal,
        id: `catalog-${animal.id}`,
        name: animal.name ?? '',
        age: animal.age ?? '',
        size: animal.size ?? '',
        species: animal.species ?? '',
        description: animal.description ?? '',
        status: status === 'adoptat' || status === 'adopted' ? 'adopted'
          : status === 'rezervat' || status === 'reserved' ? 'reserved' : 'available',
        distance: Boolean(animal.isDistanceAdoption || /distanc|distan.t/i.test(animal.adoptionType ?? '')),
        monthlyGoal: animal.monthlyDonationTarget ?? 0,
        photos: [...new Set([animal.imageUrl, ...Array.isArray(animal.images) ? animal.images : []].filter((photo): photo is string => Boolean(photo)))],
        addedOn: animal.createdAt?.slice(0, 10) ?? '',
        housing: animal.locationType?.toLowerCase().includes('foster') ? 'foster' : 'center',
      };
    });
  return { profile, animals };
}
