import { API_BASE_URL } from '../../../config';
import { CSRF_HEADER } from '../../../useAuthSession';
import type {
  AdoptionRequestItem,
  ShelterContactInfo,
} from '../types/request.types';

const REQUESTS_STORAGE_PREFIX = 'fureverhome_adoption_requests_';

export function getRequestsStorageKey(email?: string | null): string {
  const normalized = (email || '').trim().toLowerCase();
  return `${REQUESTS_STORAGE_PREFIX}${normalized || 'guest'}`;
}

export function getDefaultSeedRequests(): AdoptionRequestItem[] {
  return [
    {
      id: 'req-bruno-1',
      animalId: 1,
      animalName: 'Bruno',
      shelterName: 'Adăpostul Lăbuțe din Copou',
      submittedDate: '18 noiembrie 2026',
      proposedVisit: 'Sâmbătă, 11:00',
      status: 'in_review',
      statusBadge: 'În analiză',
      stage: 'review',
      reviewNote:
        'Echipa adăpostului analizează chestionarul tău de adopție și disponibilitatea pentru preluare.',
      applicantNotes:
        'Locuiesc la apartament cu balcon închis, am experiență anterioară cu câini de talie medie și lucrez de acasă.',
    },
    {
      id: 'req-luna-2',
      animalId: 2,
      animalName: 'Luna',
      shelterName: 'Adăpost Bucium',
      submittedDate: '19 august 2026',
      completedDate: '2 septembrie 2026',
      status: 'completed',
      statusBadge: 'Finalizată',
      stage: 'approved',
      reviewNote: 'Cererea a fost aprobată și adopția a fost finalizată cu succes.',
      approvedNote: 'Contract semnat pe 2 septembrie 2026.',
    },
  ];
}

export function normalizeRequestItem(
  item: AdoptionRequestItem
): AdoptionRequestItem {
  if (item.status === 'in_review') {
    return {
      ...item,
      statusBadge: 'În analiză',
      stage: item.stage === 'approved' ? 'approved' : 'review',
    };
  }
  if (item.status === 'cancelled') {
    return {
      ...item,
      statusBadge: 'Anulată',
    };
  }
  if (item.status === 'approved') {
    return {
      ...item,
      statusBadge: 'Aprobat',
      stage: 'approved',
    };
  }
  return {
    ...item,
    statusBadge: item.statusBadge || 'Finalizată',
    stage: 'approved',
  };
}

export function readStoredRequests(email?: string | null): AdoptionRequestItem[] {
  const key = getRequestsStorageKey(email);
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map(normalizeRequestItem);
      }
    }
  } catch {
    // ignore storage errors
  }

  const seeded = getDefaultSeedRequests();
  writeStoredRequests(email, seeded);
  return seeded;
}

export function writeStoredRequests(
  email: string | null | undefined,
  requests: AdoptionRequestItem[]
): void {
  const key = getRequestsStorageKey(email);
  try {
    window.localStorage.setItem(key, JSON.stringify(requests));
  } catch {
    // ignore storage errors
  }
}

export async function fetchRequestsFromApi(
  signal?: AbortSignal
): Promise<{ supported: boolean; items: AdoptionRequestItem[] }> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/adoption-requests`, {
      credentials: 'include',
      signal,
    });
    if (!response.ok) {
      return { supported: false, items: [] };
    }
    const data = await response.json().catch(() => null);
    const list = Array.isArray(data)
      ? data
      : Array.isArray(data?.requests)
        ? data.requests
        : [];
    return {
      supported: true,
      items: list.map((entry: AdoptionRequestItem) => normalizeRequestItem(entry)),
    };
  } catch (error) {
    if ((error as { name?: string })?.name === 'AbortError') throw error;
    return { supported: false, items: [] };
  }
}

export async function cancelRequestOnApi(
  requestId: string,
  csrfToken?: string | null
): Promise<{ ok: boolean; supported: boolean }> {
  if (!csrfToken) {
    return { ok: false, supported: false };
  }
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/adoption-requests/${encodeURIComponent(requestId)}`,
      {
        method: 'DELETE',
        credentials: 'include',
        headers: { [CSRF_HEADER]: csrfToken },
      }
    );
    if (response.status === 404 || response.status === 405 || response.status === 501) {
      return { ok: false, supported: false };
    }
    return { ok: response.ok, supported: true };
  } catch {
    return { ok: false, supported: false };
  }
}

export async function fetchShelterContactByName(
  shelterName: string,
  signal?: AbortSignal
): Promise<ShelterContactInfo> {
  const fallback: ShelterContactInfo = {
    name: shelterName,
    email: 'contact@fureverhome.ro',
    phone: '+40 740 123 456',
    address: 'Iași, România',
    schedule: 'Luni - Sâmbătă: 10:00 - 18:00',
  };

  try {
    const response = await fetch(`${API_BASE_URL}/api/shelters`, { signal });
    if (!response.ok) return fallback;
    const data = await response.json().catch(() => []);
    if (!Array.isArray(data)) return fallback;

    const target = shelterName.trim().toLowerCase();
    const match = data.find((shelter: Record<string, unknown>) => {
      const name = String(shelter?.name ?? '').trim().toLowerCase();
      return name === target || name.includes(target) || target.includes(name);
    });

    if (!match) return fallback;

    return {
      id: typeof match.id === 'number' ? match.id : undefined,
      name: String(match.name || shelterName),
      city: typeof match.city === 'string' ? match.city : null,
      county: typeof match.county === 'string' ? match.county : null,
      address: typeof match.address === 'string' ? match.address : null,
      phone: typeof match.phone === 'string' ? match.phone : fallback.phone,
      email: typeof match.email === 'string' ? match.email : fallback.email,
      schedule:
        typeof match.schedule === 'string' ? match.schedule : fallback.schedule,
    };
  } catch {
    return fallback;
  }
}
