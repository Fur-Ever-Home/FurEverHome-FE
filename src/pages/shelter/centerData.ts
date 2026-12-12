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
  descriptionEn?: string;
  photos?: string[];
  breed?: string;
  ageGroup?: string;
  color?: string;
  temperament?: string;
  housing?: string;
  petFriendly?: boolean;
  childFriendly?: boolean;
  apartmentFriendly?: boolean;
  houseFriendly?: boolean;
  microchipped?: boolean;
  allergiesAndConditions?: string;
  fundedAmount?: number;
  fundingMonth?: string;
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
  reviewedOn?: string;
  visitDuration?: number;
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
export const defaultSchedule = { start: '', end: '', duration: 30, limit: 0, weekdays: [1, 2, 3, 4, 5] };
export type VisitHours = Omit<typeof defaultSchedule, 'weekdays'>;
export type CenterSchedule = typeof defaultSchedule;

export type CenterData = {
  profile: CenterProfile;
  schedule: CenterSchedule;
  animals: CenterAnimal[];
  requests: CenterRequest[];
  donations: CenterDonation[];
  blockedDays: string[];
  dayHours: Record<string, VisitHours>;
  donorUpdates: Record<string, string>;
};

export const centerStorageKey = (email: string) => `fureverhome_center_v1:${email.toLowerCase()}`;

export function readCenter(user: SessionUser, registered?: Partial<CenterProfile>): CenterData {
  const profile = { ...defaultProfile(user), ...registered };
  const empty: CenterData = {
    profile, schedule: defaultSchedule, animals: [], requests: [], donations: [],
    blockedDays: [], dayHours: {}, donorUpdates: {},
  };
  try {
    const saved = JSON.parse(localStorage.getItem(centerStorageKey(user.email)) ?? 'null') as Partial<CenterData> | null;
    return {
      ...empty, ...saved,
      profile: {
        ...profile,
        ...saved?.profile,
        name: registered?.name || saved?.profile?.name || profile.name,
        county: registered?.county || saved?.profile?.county || '',
        city: registered?.city || saved?.profile?.city || '',
        address: registered?.address || saved?.profile?.address || '',
        logo: registered?.logo || saved?.profile?.logo || '',
      },
      schedule: { ...defaultSchedule, ...saved?.schedule },
      animals: Array.isArray(saved?.animals) ? saved.animals : [],
      requests: Array.isArray(saved?.requests) ? saved.requests : [],
      donations: Array.isArray(saved?.donations) ? saved.donations : [],
      blockedDays: Array.isArray(saved?.blockedDays) ? saved.blockedDays : [],
      dayHours: saved?.dayHours ?? {},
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

export function timeInMinutes(value: string) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

export function getVisitHours(data: CenterData, date: string): VisitHours | undefined {
  if (data.dayHours[date]) return data.dayHours[date];
  const weekday = new Date(`${date}T12:00:00`).getDay();
  if (data.schedule.limit && data.schedule.weekdays.includes(weekday)) return data.schedule;
  return undefined;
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