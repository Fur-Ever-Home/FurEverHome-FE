import { API_BASE_URL } from '../../config';
import { decodeAdopterProfile } from '../../data/adopterProfile';
import { CSRF_HEADER } from '../../useAuthSession';
import { isApplicable, sections } from '../adopterProfileFields';
import type { CenterRequest, Translate } from './centerData';

const requestsUrl = `${API_BASE_URL}/api/shelter/me/adoption-requests`;

export type CenterAdoptionAction = 'APPROVE' | 'REJECT' | 'COMPLETE' | 'CANCEL';

export type CenterAdoptionRequest = {
  id: number;
  animalId: number;
  animalName: string;
  applicant: string;
  status: 'in_review' | Exclude<CenterRequest['status'], 'pending'>;
  date: string | null;
  time: string | null;
  submittedOn: string;
  reviewedOn: string | null;
  applicantDetails: string | null;
  applicantNotes: string | null;
  animalStatus: string | null;
  adoptedOn: string | null;
};

export class CenterAdoptionError extends Error {
  constructor(readonly status: number) {
    super(`Adoption request API returned ${status}`);
  }
}

async function readRequests(response: Response): Promise<CenterAdoptionRequest[]> {
  if (!response.ok) throw new CenterAdoptionError(response.status);
  return response.json();
}

export async function fetchCenterAdoptionRequests(signal: AbortSignal) {
  return readRequests(await fetch(requestsUrl, { credentials: 'include', signal }));
}

export async function changeCenterAdoptionRequest(id: string, action: CenterAdoptionAction, csrfToken: string | null) {
  return readRequests(await fetch(`${requestsUrl}/${encodeURIComponent(id)}`, {
    method: 'PATCH', credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(csrfToken ? { [CSRF_HEADER]: csrfToken } : {}),
    },
    body: JSON.stringify({ action }),
  }));
}

export function toCenterRequest(entry: CenterAdoptionRequest, t: Translate): CenterRequest {
  const answers: CenterRequest['answers'] = [];
  const add = (question: string, answer: unknown) => {
    if (typeof answer === 'string' && answer.trim()) answers.push({ question, answer });
  };
  let applicant = entry.applicant;
  if (entry.applicantDetails) {
    try {
      const { profile: rawProfile, living, email } = JSON.parse(entry.applicantDetails);
      const profile = decodeAdopterProfile(rawProfile);
      applicant = `${profile.firstName} ${profile.lastName}`.trim() || applicant;
      for (const section of sections) {
        if (section.id === 'preferinte' || (living && section.id === 'conditii-de-trai')) continue;
        for (const field of section.fields) {
          if (!isApplicable(field, profile) || field.key === 'speciesInterest') continue;
          const value = field.key === 'email' ? email : profile[field.key];
          const option = field.options?.find(([key]) => key === value);
          add(t(...field.title), option ? t(option[1], option[2]) : value);
        }
      }
      if (living && typeof living === 'object') {
        const answer = (value: string) => value === 'yes' ? t('Da', 'Yes') : value === 'no' ? t('Nu', 'No') : '';
        add(t('Alte animale în locuință', 'Other pets at home'), answer(living.hasOtherPets));
        add(t('Primul animal din această specie', 'First pet of this species'), answer(living.isFirstOfSpecies));
        if (living.hasOtherPets === 'yes') {
          add(t('Descrierea animalelor actuale', 'Current pets'), Array.isArray(living.petDescriptions) ? living.petDescriptions.join(', ') : '');
          add(t('Animalele actuale sunt sterilizate', 'Current pets are sterilized'), answer(living.petsSterilized));
        }
        add(t('Ore singur pe zi', 'Hours alone per day'), living.hoursAloneOption);
        add(t('Zile singur pe săptămână', 'Days alone per week'), living.daysAlonePerWeek);
        add(t('Unde va sta singur', 'Where the animal will stay alone'), living.whereAlone);
        add(t('Acces la exterior', 'Outdoor access'), answer(living.outdoorAccess));
        add(t('Unde va dormi', 'Where the animal will sleep'), living.whereSleep);
      }
    } catch { /* Older requests may have no structured questionnaire. */ }
  }
  add(t('Mesaj pentru adăpost', 'Message for the shelter'), entry.applicantNotes);
  const date = entry.date && /^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? entry.date : '';
  const time = entry.time && /^\d{2}:\d{2}(?::00)?$/.test(entry.time) ? entry.time.slice(0, 5) : '';
  const status = entry.status === 'in_review' ? 'pending' : entry.status;
  const visitStatus = status === 'approved' ? 'confirmed' : status === 'completed' ? 'completed'
    : status === 'cancelled' || status === 'rejected' ? 'cancelled' : undefined;
  return {
    id: String(entry.id), animalId: `catalog-${entry.animalId}`, animalName: entry.animalName,
    applicant: applicant || t('Adoptator', 'Adopter'), status, date, time, answers,
    submittedOn: entry.submittedOn, reviewedOn: entry.reviewedOn ?? undefined,
    visitStatus: date && time ? visitStatus : undefined,
  };
}
