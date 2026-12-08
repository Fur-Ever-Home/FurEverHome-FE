import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuthSession } from '../../../useAuthSession';
import { FavoritesContext } from './FavoritesContext';
import {
  fetchFavoritesFromApi,
  getFavoritesStorageKey,
  normalizeFavoriteAnimal,
  normalizeFavoriteId,
  readCachedFavorites,
  resolveFavoriteAnimalId,
  toggleFavoriteOnApi,
  writeCachedFavorites,
} from '../services/favoritesApi';
import type { FavoriteAnimal } from '../types/favorite.types';

interface FavoritesState {
  ids: string[];
  animals: FavoriteAnimal[];
}

function mergeAnimalLists(
  primary: FavoriteAnimal[],
  secondary: FavoriteAnimal[],
  allowedIds: string[]
): FavoriteAnimal[] {
  const allowedSet = new Set(allowedIds);
  const byId = new Map<string, FavoriteAnimal>();

  secondary.forEach((item) => {
    const id = resolveFavoriteAnimalId(item);
    if (id && allowedSet.has(id)) {
      byId.set(id, normalizeFavoriteAnimal(item));
    }
  });

  primary.forEach((item) => {
    const id = resolveFavoriteAnimalId(item);
    if (id && allowedSet.has(id)) {
      const existing = byId.get(id);
      byId.set(
        id,
        normalizeFavoriteAnimal(existing ? { ...existing, ...item } : item)
      );
    }
  });

  return Array.from(byId.values());
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user, csrfToken, isCheckingSession } = useAuthSession();
  const [state, setState] = useState<FavoritesState>({ ids: [], animals: [] });
  const [isLoadingFavorites, setIsLoadingFavorites] = useState(false);
  const [togglingIds, setTogglingIds] = useState<string[]>([]);

  const stateRef = useRef<FavoritesState>(state);
  stateRef.current = state;

  const backendSupportedRef = useRef<boolean>(true);
  const pendingIdsRef = useRef<Set<string>>(new Set());

  const userEmail = user?.email ?? null;

  const commitState = useCallback(
    (next: FavoritesState, persistEmail?: string | null) => {
      stateRef.current = next;
      setState(next);
      if (persistEmail) {
        writeCachedFavorites(persistEmail, next.ids, next.animals);
      }
    },
    []
  );

  const refreshFavorites = useCallback(async () => {
    if (!userEmail) {
      commitState({ ids: [], animals: [] });
      return;
    }

    const cached = readCachedFavorites(userEmail);
    commitState(cached);
    setIsLoadingFavorites(true);

    try {
      const result = await fetchFavoritesFromApi();
      backendSupportedRef.current = result.supported;

      if (result.supported && !result.unauthorized) {
        const mergedAnimals = mergeAnimalLists(
          result.animals,
          cached.animals,
          result.ids
        );
        commitState({ ids: result.ids, animals: mergedAnimals }, userEmail);
      }
    } catch {
      // ignore abort or transient errors; keep cached snapshot
    } finally {
      setIsLoadingFavorites(false);
    }
  }, [commitState, userEmail]);

  useEffect(() => {
    if (!userEmail) {
      if (!isCheckingSession) {
        commitState({ ids: [], animals: [] });
      }
      return;
    }

    const controller = new AbortController();
    const cached = readCachedFavorites(userEmail);
    commitState(cached);
    setIsLoadingFavorites(true);

    fetchFavoritesFromApi(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        backendSupportedRef.current = result.supported;

        if (result.supported && !result.unauthorized) {
          const mergedAnimals = mergeAnimalLists(
            result.animals,
            cached.animals,
            result.ids
          );
          commitState({ ids: result.ids, animals: mergedAnimals }, userEmail);
        }
      })
      .catch(() => {
        // ignore abort
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingFavorites(false);
        }
      });

    return () => controller.abort();
  }, [commitState, isCheckingSession, userEmail]);

  useEffect(() => {
    if (!userEmail) return;
    const targetKey = getFavoritesStorageKey(userEmail);
    const handleStorage = (event: StorageEvent) => {
      if (event.key === targetKey) {
        const latest = readCachedFavorites(userEmail);
        stateRef.current = latest;
        setState(latest);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [userEmail]);

  const isFavorite = useCallback(
    (animalId?: string | number | null) => {
      const normalized = normalizeFavoriteId(animalId);
      if (!normalized) return false;
      return state.ids.includes(normalized);
    },
    [state.ids]
  );

  const isToggling = useCallback(
    (animalId?: string | number | null) => {
      const normalized = normalizeFavoriteId(animalId);
      if (!normalized) return false;
      return togglingIds.includes(normalized);
    },
    [togglingIds]
  );

  const applyLocalToggle = useCallback(
    (
      animalId: string,
      nextFavoriteState: boolean,
      animalSnapshot?: FavoriteAnimal
    ) => {
      const current = stateRef.current;
      const nextIds = nextFavoriteState
        ? Array.from(new Set([...current.ids, animalId]))
        : current.ids.filter((id) => id !== animalId);

      let nextAnimals = current.animals.filter(
        (item) => resolveFavoriteAnimalId(item) !== animalId
      );

      if (nextFavoriteState) {
        const normalizedAnimal = animalSnapshot
          ? normalizeFavoriteAnimal({ ...animalSnapshot, id: animalId })
          : { id: animalId, name: 'Animal' };
        nextAnimals = [...nextAnimals, normalizedAnimal];
      }

      commitState({ ids: nextIds, animals: nextAnimals }, userEmail);
    },
    [commitState, userEmail]
  );

  const toggleFavorite = useCallback(
    async (animal: FavoriteAnimal): Promise<boolean> => {
      if (!userEmail || !csrfToken) return false;

      const animalId = resolveFavoriteAnimalId(animal);
      if (!animalId) return false;

      if (pendingIdsRef.current.has(animalId)) {
        return false;
      }

      pendingIdsRef.current.add(animalId);
      setTogglingIds((prev) =>
        prev.includes(animalId) ? prev : [...prev, animalId]
      );

      const previousSnapshot = stateRef.current;
      const wasFavorite = previousSnapshot.ids.includes(animalId);
      const nextFavoriteState = !wasFavorite;

      applyLocalToggle(animalId, nextFavoriteState, animal);

      try {
        const result = await toggleFavoriteOnApi(
          animalId,
          nextFavoriteState,
          csrfToken
        );

        if (result.ok) {
          backendSupportedRef.current = true;
          return true;
        }

        if (result.unauthorized) {
          commitState(previousSnapshot, userEmail);
          return false;
        }

        if (!result.supported || !backendSupportedRef.current) {
          // Backend endpoint unavailable/offline -> keep local per-user favorite state
          return true;
        }

        // Backend supported favorites but returned an error -> revert optimistic update
        commitState(previousSnapshot, userEmail);
        return false;
      } finally {
        pendingIdsRef.current.delete(animalId);
        setTogglingIds((prev) => prev.filter((id) => id !== animalId));
      }
    },
    [applyLocalToggle, commitState, csrfToken, userEmail]
  );

  const removeFavorite = useCallback(
    async (animalId: string | number): Promise<boolean> => {
      const normalized = normalizeFavoriteId(animalId);
      if (!normalized) return false;
      const existing = stateRef.current.animals.find(
        (item) => resolveFavoriteAnimalId(item) === normalized
      );
      if (!stateRef.current.ids.includes(normalized)) return true;
      return toggleFavorite(
        existing || { id: normalized, name: 'Animal' }
      );
    },
    [toggleFavorite]
  );

  return (
    <FavoritesContext.Provider
      value={{
        favoriteIds: state.ids,
        favoriteAnimals: state.animals,
        favoritesCount: state.ids.length,
        isLoadingFavorites,
        isFavorite,
        isToggling,
        toggleFavorite,
        removeFavorite,
        refreshFavorites,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}
