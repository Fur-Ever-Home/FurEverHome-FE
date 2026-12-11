import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuthSession } from '../../../useAuthSession';
import { RequestsContext } from './RequestsContext';
import {
  cancelRequestOnApi,
  fetchRequestsFromApi,
  getVisitIntentsAsRequests,
  normalizeRequestItem,
  readStoredRequests,
  removeVisitIntentFromStorage,
  writeStoredRequests,
} from '../services/requestsApi';
import type { AdoptionRequestItem } from '../types/request.types';

function mergeWithVisitIntents(
  baseList: AdoptionRequestItem[],
  email?: string | null
): AdoptionRequestItem[] {
  const localStored = readStoredRequests(email);

  // Păstrăm cererile anulate/finalizate din localStorage dacă backend-ul le-a șters fizic la DELETE
  const baseIds = new Set(baseList.map((item) => String(item.id)));
  const preservedHistory = localStored.filter(
    (item) =>
      (item.status === 'cancelled' || item.status === 'completed') &&
      !baseIds.has(String(item.id))
  );

  const combinedBase = [...baseList, ...preservedHistory];

  // Dacă există deja o cerere reală activă (in_review / approved) pentru un animal, eliminăm intent-ul temporar
  const activeRealAnimalKeys = new Set(
    combinedBase
      .filter(
        (item) =>
          !String(item.id).startsWith('intent-visit-') &&
          (item.status === 'in_review' || item.status === 'approved')
      )
      .flatMap((item) => [
        `animal:${String(item.animalId ?? '').trim()}`,
        `name:${String(item.animalName ?? '').trim().toLowerCase()}`,
      ])
  );

  const intentRequests = getVisitIntentsAsRequests(email);
  const existingKeys = new Set(
    combinedBase.flatMap((item) => [
      String(item.id),
      ...activeRealAnimalKeys,
    ])
  );

  const newFromIntents = intentRequests.filter(
    (intentItem) =>
      !existingKeys.has(String(intentItem.id)) &&
      !existingKeys.has(`animal:${String(intentItem.animalId ?? '').trim()}`) &&
      !existingKeys.has(
        `name:${String(intentItem.animalName ?? '').trim().toLowerCase()}`
      )
  );

  return [...combinedBase, ...newFromIntents].map(normalizeRequestItem);
}

export function RequestsProvider({ children }: { children: ReactNode }) {
  const { user, csrfToken } = useAuthSession();
  const userEmail = user?.email ?? null;

  const [requests, setRequests] = useState<AdoptionRequestItem[]>(() =>
    mergeWithVisitIntents(readStoredRequests(userEmail), userEmail)
  );
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);

  const requestsRef = useRef(requests);
  requestsRef.current = requests;
  const backendSupportedRef = useRef(false);

  const commitRequests = useCallback(
    (next: AdoptionRequestItem[]) => {
      const normalized = next.map(normalizeRequestItem);
      requestsRef.current = normalized;
      setRequests(normalized);
      // Salvăm în storage cererile persistente (inclusiv cele anulate și finalizate)
      const persistable = normalized.filter(
        (item) => !String(item.id).startsWith('intent-visit-')
      );
      writeStoredRequests(userEmail, persistable);
    },
    [userEmail]
  );

  const refreshRequests = useCallback(async () => {
    const stored = readStoredRequests(userEmail);
    const mergedLocal = mergeWithVisitIntents(stored, userEmail);
    commitRequests(mergedLocal);
    setIsLoadingRequests(true);
    try {
      const result = await fetchRequestsFromApi();
      backendSupportedRef.current = result.supported;
      if (result.supported) {
        commitRequests(mergeWithVisitIntents(result.items, userEmail));
      }
    } catch {
      // păstrăm datele salvate local
    } finally {
      setIsLoadingRequests(false);
    }
  }, [commitRequests, userEmail]);

  useEffect(() => {
    const controller = new AbortController();
    const stored = readStoredRequests(userEmail);
    const mergedLocal = mergeWithVisitIntents(stored, userEmail);
    requestsRef.current = mergedLocal;
    setRequests(mergedLocal);
    setIsLoadingRequests(true);

    fetchRequestsFromApi(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        backendSupportedRef.current = result.supported;
        if (result.supported) {
          commitRequests(mergeWithVisitIntents(result.items, userEmail));
        }
      })
      .catch(() => {
        // păstrăm datele locale
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingRequests(false);
      });

    return () => controller.abort();
  }, [commitRequests, userEmail]);

  useEffect(() => {
    const syncAll = () => {
      const latest = mergeWithVisitIntents(
        readStoredRequests(userEmail),
        userEmail
      );
      requestsRef.current = latest;
      setRequests(latest);
    };
    window.addEventListener('storage', syncAll);
    window.addEventListener('focus', syncAll);
    return () => {
      window.removeEventListener('storage', syncAll);
      window.removeEventListener('focus', syncAll);
    };
  }, [userEmail]);

  const cancelRequest = useCallback(
    async (requestId: string): Promise<boolean> => {
      const previous = requestsRef.current;
      const targetItem = previous.find(
        (item) => String(item.id) === String(requestId)
      );
      const todayFormatted = new Date().toLocaleDateString('ro-RO', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

      if (targetItem) {
        removeVisitIntentFromStorage(
          targetItem.animalId,
          targetItem.animalName
        );
      }

      const next = previous.map((item) =>
        String(item.id) === String(requestId)
          ? {
              ...item,
              id: String(item.id).startsWith('intent-visit-')
                ? `cancelled-${String(item.animalId)}-${Date.now()}`
                : item.id,
              status: 'cancelled' as const,
              statusBadge: 'Anulată',
              completedDate: todayFormatted,
            }
          : item
      );

      commitRequests(next);

      if (!String(requestId).startsWith('intent-visit-')) {
        const apiResult = await cancelRequestOnApi(requestId, csrfToken);
        if (apiResult.supported && !apiResult.ok) {
          commitRequests(previous);
          return false;
        }
      }

      return true;
    },
    [commitRequests, csrfToken]
  );

  const getRequestById = useCallback(
    (id?: string) => {
      if (!id) return undefined;
      return requests.find((item) => String(item.id) === String(id));
    },
    [requests]
  );

  const activeRequests = useMemo(
    () =>
      requests.filter(
        (item) => item.status === 'in_review' || item.status === 'approved'
      ),
    [requests]
  );

  const historyRequests = useMemo(
    () =>
      requests.filter(
        (item) => item.status === 'completed' || item.status === 'cancelled'
      ),
    [requests]
  );

  return (
    <RequestsContext.Provider
      value={{
        requests,
        activeRequests,
        historyRequests,
        isLoadingRequests,
        getRequestById,
        cancelRequest,
        refreshRequests,
      }}
    >
      {children}
    </RequestsContext.Provider>
  );
}