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
      (item.status === 'cancelled' || item.status === 'completed' || item.status === 'rejected') &&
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
  const userEmail = user?.role === 'adopter' ? user.email : null;
  const activeFetch = useRef<AbortController | null>(null);

  const [requests, setRequests] = useState<AdoptionRequestItem[]>(() =>
    userEmail ? mergeWithVisitIntents(readStoredRequests(userEmail), userEmail) : []
  );
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);

  const requestsRef = useRef(requests);
  requestsRef.current = requests;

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
    if (!userEmail) return;
    activeFetch.current?.abort();
    const controller = new AbortController();
    activeFetch.current = controller;
    const stored = readStoredRequests(userEmail);
    const mergedLocal = mergeWithVisitIntents(stored, userEmail);
    commitRequests(mergedLocal);
    setIsLoadingRequests(true);
    try {
      const result = await fetchRequestsFromApi(controller.signal);
      if (!controller.signal.aborted && result.supported) {
        commitRequests(mergeWithVisitIntents(result.items, userEmail));
      }
    } catch {
      // păstrăm datele salvate local
    } finally {
      if (!controller.signal.aborted) setIsLoadingRequests(false);
    }
  }, [commitRequests, userEmail]);

  useEffect(() => {
    if (!userEmail) {
      requestsRef.current = [];
      setRequests([]);
      setIsLoadingRequests(false);
      return;
    }
    void refreshRequests();
    return () => activeFetch.current?.abort();
  }, [refreshRequests, userEmail]);

  useEffect(() => {
    if (!userEmail) return;
    const syncAll = () => {
      const latest = mergeWithVisitIntents(
        readStoredRequests(userEmail),
        userEmail
      );
      requestsRef.current = latest;
      setRequests(latest);
    };
    window.addEventListener('storage', syncAll);
    const refreshOnFocus = () => { if (userEmail) void refreshRequests(); };
    window.addEventListener('focus', refreshOnFocus);
    return () => {
      window.removeEventListener('storage', syncAll);
      window.removeEventListener('focus', refreshOnFocus);
    };
  }, [refreshRequests, userEmail]);

  const cancelRequest = useCallback(
    async (requestId: string): Promise<boolean> => {
      const targetItem = requestsRef.current.find(
        (item) => String(item.id) === String(requestId)
      );
      if (!targetItem) return false;
      const draft = String(requestId).startsWith('intent-visit-');
      if (!draft && !(await cancelRequestOnApi(requestId, csrfToken)).ok) return false;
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

      const next = requestsRef.current.map((item) =>
        String(item.id) === String(requestId)
          ? {
              ...item,
              id: draft
                ? `cancelled-${String(item.animalId)}-${Date.now()}`
                : item.id,
              status: 'cancelled' as const,
              statusBadge: 'Anulată',
              completedDate: todayFormatted,
            }
          : item
      );

      commitRequests(next);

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
        (item) => item.status === 'completed' || item.status === 'cancelled' || item.status === 'rejected'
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
