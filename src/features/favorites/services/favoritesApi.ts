import { API_BASE_URL } from '../../../config';
import { CSRF_HEADER } from '../../../useAuthSession';
import type { FavoriteAnimal } from '../types/favorite.types';

const FAVORITES_STORAGE_PREFIX = 'fureverhome_favorites_';

export interface StoredFavoritesSnapshot {
  ids: string[];
  animals: FavoriteAnimal[];
}

export interface FetchFavoritesResult {
  supported: boolean;
  unauthorized?: boolean;
  ids: string[];
  animals: FavoriteAnimal[];
}

export interface ToggleFavoriteApiResult {
  ok: boolean;
  supported: boolean;
  unauthorized?: boolean;
}

export function normalizeFavoriteId(animalId?: string | number | null): string {
  if (animalId === undefined || animalId === null) return '';
  return String(animalId).trim();
}

export function resolveFavoriteAnimalId(
  animal?: Partial<FavoriteAnimal> | null
): string {
  if (!animal) return '';
  return normalizeFavoriteId(animal.id ?? animal.id_animal);
}

export function normalizeFavoriteAnimal(animal: FavoriteAnimal): FavoriteAnimal {
  const resolvedId = resolveFavoriteAnimalId(animal);
  const resolvedName =
    (typeof animal.name === 'string' && animal.name.trim()) ||
    (typeof animal.nume === 'string' && animal.nume.trim()) ||
    'Animal';

  return {
    ...animal,
    id: resolvedId || animal.id,
    name: resolvedName,
  };
}

export function getFavoritesStorageKey(email?: string | null): string {
  const normalized = (email || '').trim().toLowerCase();
  return `${FAVORITES_STORAGE_PREFIX}${normalized || 'guest'}`;
}

export function readCachedFavorites(email?: string | null): StoredFavoritesSnapshot {
  if (!email) return { ids: [], animals: [] };
  try {
    const raw = window.localStorage.getItem(getFavoritesStorageKey(email));
    if (!raw) return { ids: [], animals: [] };
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parseFavoritesPayload(parsed);
    }
    if (parsed && typeof parsed === 'object') {
      const rawIds: unknown[] = Array.isArray(parsed.ids) ? parsed.ids : [];
      const ids = Array.from(
        new Set<string>(
          rawIds
            .map((id) => normalizeFavoriteId(id as string | number))
            .filter(Boolean)
        )
      );
      const animals = Array.isArray(parsed.animals)
        ? parsed.animals
            .filter((item: unknown) => item && typeof item === 'object')
            .map((item: FavoriteAnimal) => normalizeFavoriteAnimal(item))
        : [];
      return { ids, animals };
    }
  } catch {
    // ignore storage errors
  }
  return { ids: [], animals: [] };
}

export function writeCachedFavorites(
  email: string | null | undefined,
  ids: string[],
  animals: FavoriteAnimal[]
): void {
  if (!email) return;
  try {
    const uniqueIds = Array.from(new Set(ids.map((id) => normalizeFavoriteId(id)).filter(Boolean)));
    const animalMap = new Map<string, FavoriteAnimal>();
    animals.forEach((animal) => {
      const normalizedId = resolveFavoriteAnimalId(animal);
      if (normalizedId && uniqueIds.includes(normalizedId)) {
        animalMap.set(normalizedId, normalizeFavoriteAnimal(animal));
      }
    });

    window.localStorage.setItem(
      getFavoritesStorageKey(email),
      JSON.stringify({
        ids: uniqueIds,
        animals: Array.from(animalMap.values()),
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function parseFavoritesPayload(payload: unknown): StoredFavoritesSnapshot {
  const list = extractItemsList(payload);
  const idSet = new Set<string>();
  const animalMap = new Map<string, FavoriteAnimal>();

  list.forEach((entry) => {
    if (typeof entry === 'number' || typeof entry === 'string') {
      const id = normalizeFavoriteId(entry);
      if (id) idSet.add(id);
      return;
    }

    if (!entry || typeof entry !== 'object') return;
    const obj = entry as Record<string, unknown>;
    const nestedAnimal =
      obj.animal && typeof obj.animal === 'object'
        ? (obj.animal as FavoriteAnimal)
        : null;

    const candidate: Partial<FavoriteAnimal> = nestedAnimal
      ? {
          ...nestedAnimal,
          id: nestedAnimal.id ?? nestedAnimal.id_animal ?? (obj.animalId as string | number) ?? (obj.id as string | number),
        }
      : ({
          ...obj,
          id:
            (obj.animalId as string | number) ??
            (obj.id_animal as string | number) ??
            (obj.id as string | number),
        } as Partial<FavoriteAnimal>);

    const id = resolveFavoriteAnimalId(candidate);
    if (!id) return;

    idSet.add(id);
    if (
      typeof candidate.name === 'string' ||
      typeof candidate.nume === 'string' ||
      typeof candidate.species === 'string' ||
      typeof candidate.imageUrl === 'string' ||
      typeof candidate.image === 'string'
    ) {
      animalMap.set(id, normalizeFavoriteAnimal(candidate as FavoriteAnimal));
    }
  });

  return {
    ids: Array.from(idSet),
    animals: Array.from(animalMap.values()),
  };
}

function extractItemsList(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  const record = payload as Record<string, unknown>;
  const candidates = [
    record.favorites,
    record.items,
    record.data,
    record.animalIds,
    record.animals,
  ];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate;
  }
  return [];
}

export async function fetchFavoritesFromApi(
  signal?: AbortSignal
): Promise<FetchFavoritesResult> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/favorites`, {
      credentials: 'include',
      signal,
    });

    if (response.status === 401 || response.status === 403) {
      return { supported: true, unauthorized: true, ids: [], animals: [] };
    }

    if (response.status === 404 || response.status === 405 || response.status === 501) {
      return { supported: false, ids: [], animals: [] };
    }

    if (!response.ok) {
      return { supported: false, ids: [], animals: [] };
    }

    const data = await response.json().catch(() => []);
    const parsed = parseFavoritesPayload(data);
    return {
      supported: true,
      ids: parsed.ids,
      animals: parsed.animals,
    };
  } catch (error) {
    if ((error as { name?: string })?.name === 'AbortError') {
      throw error;
    }
    return { supported: false, ids: [], animals: [] };
  }
}

export async function toggleFavoriteOnApi(
  animalId: string,
  nextState: boolean,
  csrfToken: string
): Promise<ToggleFavoriteApiResult> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/favorites/${encodeURIComponent(animalId)}`,
      {
        method: nextState ? 'POST' : 'DELETE',
        credentials: 'include',
        headers: { [CSRF_HEADER]: csrfToken },
      }
    );

    if (response.status === 401 || response.status === 403) {
      return { ok: false, supported: true, unauthorized: true };
    }

    if (response.status === 405 || response.status === 501) {
      return { ok: false, supported: false };
    }

    if (response.status === 404) {
      return nextState
        ? { ok: false, supported: false }
        : { ok: true, supported: true };
    }

    if (nextState && response.status === 409) {
      return { ok: true, supported: true };
    }

    return { ok: response.ok, supported: true };
  } catch {
    return { ok: false, supported: false };
  }
}
