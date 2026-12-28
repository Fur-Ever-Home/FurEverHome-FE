import { API_BASE_URL } from '../../../config';
import { CSRF_HEADER } from '../../../useAuthSession';
import { getPendingIntents } from '../../../pendingIntent';
import { mockAnimals as animalsMock } from '../../../data/animalsMock';
import dogIcon from '../../../assets/dog-icon.svg';
import type {
  AdoptionRequestItem,
  ShelterContactInfo,
} from '../types/request.types';

const REQUESTS_STORAGE_PREFIX = 'fureverhome_adoption_requests_';
const LEGACY_TEST_IDS = new Set(['req-bruno-1', 'req-luna-2']);

export function getRequestsStorageKey(email?: string | null): string {
  const normalized = (email || '').trim().toLowerCase();
  return `${REQUESTS_STORAGE_PREFIX}${normalized || 'guest'}`;
}

export function getDefaultSeedRequests(): AdoptionRequestItem[] {
  return [];
}

export function normalizeRequestItem(
  item: AdoptionRequestItem
): AdoptionRequestItem {
  if (item.status === 'in_review') {
    return {
      ...item,
      statusBadge: item.statusBadge || 'În analiză',
      stage: item.stage === 'approved' ? 'approved' : 'review',
    };
  }
  if (item.status === 'cancelled') {
    return {
      ...item,
      statusBadge: 'Anulată',
    };
  }
  if (item.status === 'rejected') return { ...item, statusBadge: 'Respinsă' };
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
        const cleaned = parsed
          .filter((entry) => entry && !LEGACY_TEST_IDS.has(String(entry.id)))
          .map(normalizeRequestItem);
        if (cleaned.length !== parsed.length) {
          writeStoredRequests(email, cleaned);
        }
        return cleaned;
      }
    }
  } catch {
    // ignore storage errors
  }

  return [];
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

function readVisitDraftSummary(
  email: string | null | undefined,
  animalId: string | number
): { proposedVisit?: string; message?: string } {
  if (!email) return {};
  try {
    const draftKey = `fureverhome_visit_draft:${encodeURIComponent(email)}:${encodeURIComponent(String(animalId))}`;
    const raw = window.sessionStorage.getItem(draftKey);
    if (!raw) return {};
    const draft = JSON.parse(raw);
    let proposedVisit: string | undefined;
    if (typeof draft.date === 'string' && draft.date) {
      const formattedDate = new Intl.DateTimeFormat('ro-RO', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date(`${draft.date}T12:00:00`));
      proposedVisit = draft.time
        ? `${formattedDate}, ${draft.time}`
        : formattedDate;
    }
    return {
      proposedVisit,
      message:
        typeof draft.message === 'string' && draft.message.trim()
          ? draft.message.trim()
          : undefined,
    };
  } catch {
    return {};
  }
}

export function getVisitIntentsAsRequests(
  email?: string | null
): AdoptionRequestItem[] {
  const visitIntents = getPendingIntents().filter(
    (intent) => intent.type === 'visit'
  );

  const todayFormatted = new Date().toLocaleDateString('ro-RO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return visitIntents.map((intent, index) => {
    const targetId = String(intent.animalId ?? '').trim();
    const targetName = String(intent.animalName ?? '').trim().toLowerCase();

    const matchedAnimal = (animalsMock as any[]).find((a) => {
      const sameId = targetId !== '' && String(a?.id ?? '').trim() === targetId;
      const sameName =
        targetName !== '' && String(a?.name ?? '').trim().toLowerCase() === targetName;
      return sameId || sameName;
    });

    const resolvedId = intent.animalId ?? matchedAnimal?.id ?? `visit-${index}`;
    const resolvedName =
      intent.animalName || matchedAnimal?.name || 'Animăluț ales';
    const resolvedShelter =
      intent.shelterName ||
      matchedAnimal?.shelter ||
      matchedAnimal?.location ||
      'Adăpost FurEverHome';
    const resolvedImage =
      (intent as any)?.animalImage ||
      (intent as any)?.imageUrl ||
      matchedAnimal?.imageUrl ||
      dogIcon;

    const draftInfo = readVisitDraftSummary(email, resolvedId);

    return normalizeRequestItem({
      id: `intent-visit-${String(resolvedId)}`,
      animalId: resolvedId,
      animalName: resolvedName,
      animalImage: resolvedImage,
      shelterName: resolvedShelter,
      submittedDate: todayFormatted,
      proposedVisit: draftInfo.proposedVisit || 'În curs de programare',
      status: 'in_review',
      statusBadge: 'În analiză',
      stage: 'review',
      reviewNote:
        'Cererea ta de pre-adopție este înregistrată. Poți completa sau actualiza detaliile vizitei oricând.',
      applicantNotes: draftInfo.message,
    });
  });
}

export function removeVisitIntentFromStorage(
  animalId: string | number,
  animalName: string
): void {
  try {
    const storages = [window.localStorage, window.sessionStorage];
    const targetId = String(animalId ?? '').trim();
    const targetName = String(animalName ?? '').trim().toLowerCase();

    for (const store of storages) {
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (!key || !/intent/i.test(key)) continue;
        const raw = store.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((entry: any) => {
            if (!entry || entry.type !== 'visit') return true;
            const entryId = String(entry.animalId ?? entry.id ?? '').trim();
            const entryName = String(entry.animalName ?? entry.name ?? '')
              .trim()
              .toLowerCase();
            const matchesId = targetId !== '' && entryId === targetId;
            const matchesName = targetName !== '' && entryName === targetName;
            return !(matchesId || matchesName);
          });
          store.setItem(key, JSON.stringify(filtered));
        }
      }
    }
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
    if (
      response.status === 404 ||
      response.status === 405 ||
      response.status === 501
    ) {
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

export interface CreateAdoptionRequestPayload {
  animalId: string | number;
  animalName: string;
  animalImage?: string;
  shelterName: string;
  shelterId?: number;
  shelterLocation?: string;
  visitDate?: string;
  visitTime?: string;
  preferredSlot?: string;
  proposedVisit?: string;
  applicantNotes?: string;
  applicantDetails?: string;
  signatureName?: string;
  signatureImage?: string;
  acceptedConditions?: Record<string, unknown>;
}

export async function createAdoptionRequestOnApi(
  payload: CreateAdoptionRequestPayload,
  csrfToken?: string | null
): Promise<{
  ok: boolean;
  item?: AdoptionRequestItem;
  status?: number;
  message?: string;
  error?: string;
}> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (csrfToken) {
      headers[CSRF_HEADER] = csrfToken;
    }

    const response = await fetch(`${API_BASE_URL}/api/adoption-requests`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify(payload),
    });

    const rawText = await response.text().catch(() => '');
    let data: any = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = null;
    }

    if (!response.ok) {
      const serverMsg =
        typeof data?.message === 'string'
          ? data.message
          : typeof data?.error === 'string'
            ? data.error
            : rawText;
      return {
        ok: false,
        status: response.status,
        message: serverMsg,
        error: serverMsg,
      };
    }

    return {
      ok: true,
      status: response.status,
      item: data ? normalizeRequestItem(data) : undefined,
    };
  } catch {
    return { ok: false };
  }
}