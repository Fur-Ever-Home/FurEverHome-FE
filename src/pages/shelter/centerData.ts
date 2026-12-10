import type { AnimalCardProps } from '../../components/AnimalCard';
import type { SessionUser } from '../../useAuthSession';

export const centerPath = '/panou-centru';

export const centerSections = [
  ['panou', 'Panou', 'Dashboard'],
  ['cereri', 'Cereri', 'Requests'],
  ['calendar', 'Calendar', 'Calendar'],
  ['animale', 'Animale', 'Animals'],
  ['donatii', 'Donații', 'Donations'],
  ['rapoarte', 'Rapoarte', 'Reports'],
  ['setari', 'Setările centrului', 'Center settings'],
] as const;

export type Translate = (ro: string, en: string) => string;

export const animalStatuses = [
  ['available', 'Disponibil', 'Available'],
  ['reserved', 'Rezervat', 'Reserved'],
  ['adopted', 'Adoptat', 'Adopted'],
] as const;

export const requestStatuses = [
  ['pending', 'În așteptare', 'Pending'],
  ['approved', 'Aprobată', 'Approved'],
  ['rejected', 'Respinsă', 'Rejected'],
] as const;

export type CenterAnimal = Omit<AnimalCardProps['animal'], 'id' | 'status'> & {
  id: string;
  status: (typeof animalStatuses)[number][0];
  description: string;
  distance: boolean;
  monthlyGoal: number;
  adoptedOn?: string;
  addedOn: string;
};

export type CenterRequest = {
  id: string;
  animalId: string;
  animalName: string;
  applicant: string;
  submittedOn: string;
  date: string;
  time: string;
  answers: { question: string; answer: string }[];
  status: (typeof requestStatuses)[number][0];
  visitStatus?: 'confirmed' | 'completed' | 'cancelled';
};

type CenterDonation = {
  id: string;
  animalId?: string;
  donor: string;
  date: string;
  destination: string;
  recurring: boolean;
  amount: number;
};

export function defaultProfile(user: SessionUser) {
  return {
    name: user.shelterName ?? '', organization: '', county: '', city: '', address: '',
    cui: '', logo: '', contact: '', prefix: '+40', phone: '', email: user.email,
    website: '', description: '', holder: '', bank: '', iban: '', contribution: '',
    acceptsDonations: false,
  };
}

export type CenterProfile = ReturnType<typeof defaultProfile>;
export const defaultSchedule = { start: '', end: '', limit: 0, weekdays: [1, 2, 3, 4, 5] };
export type CenterSchedule = typeof defaultSchedule;

export type CenterData = {
  profile: CenterProfile;
  schedule: CenterSchedule;
  animals: CenterAnimal[];
  requests: CenterRequest[];
  donations: CenterDonation[];
  blockedDays: string[];
  donorUpdates: Record<string, string>;
};

export const centerStorageKey = (email: string) => `fureverhome_center_v1:${email.toLowerCase()}`;

export function readCenter(user: SessionUser): CenterData {
  const profile = defaultProfile(user);
  const empty: CenterData = {
    profile, schedule: defaultSchedule, animals: [], requests: [], donations: [],
    blockedDays: [], donorUpdates: {},
  };
  try {
    const saved = JSON.parse(localStorage.getItem(centerStorageKey(user.email)) ?? 'null') as Partial<CenterData> | null;
    return {
      ...empty, ...saved,
      profile: { ...profile, ...saved?.profile },
      schedule: { ...defaultSchedule, ...saved?.schedule },
      animals: Array.isArray(saved?.animals) ? saved.animals : [],
      requests: Array.isArray(saved?.requests) ? saved.requests : [],
      donations: Array.isArray(saved?.donations) ? saved.donations : [],
      blockedDays: Array.isArray(saved?.blockedDays) ? saved.blockedDays : [],
      donorUpdates: saved?.donorUpdates ?? {},
    };
  } catch {
    return empty;
  }
}

export function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0')).join('-');
}

export function formatDate(date: string, locale: string) {
  return date ? new Date(`${date}T12:00:00`).toLocaleDateString(locale, { dateStyle: 'medium' }) : '—';
}

export function readImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 750_000) {
      reject(new Error('Invalid image'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
