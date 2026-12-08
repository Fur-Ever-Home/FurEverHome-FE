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
  getRequestsStorageKey,
  normalizeRequestItem,
  readStoredRequests,
  writeStoredRequests,
} from '../services/requestsApi';
import type { AdoptionRequestItem } from '../types/request.types';

export function RequestsProvider({ children }: { children: ReactNode }) {
  const { user, csrfToken } = useAuthSession();
  const userEmail = user?.email ?? null;

  const [requests, setRequests] = useState<AdoptionRequestItem[]>(() =>
    readStoredRequests(userEmail)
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
      writeStoredRequests(userEmail, normalized);
    },
    [userEmail]
  );

  const refreshRequests = useCallback(async () => {
    const stored = readStoredRequests(userEmail);
    commitRequests(stored);
    setIsLoadingRequests(true);
    try {
      const result = await fetchRequestsFromApi();
      backendSupportedRef.current = result.supported;
      if (result.supported && result.items.length > 0) {
        commitRequests(result.items);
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
    requestsRef.current = stored;
    setRequests(stored);
    setIsLoadingRequests(true);

    fetchRequestsFromApi(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        backendSupportedRef.current = result.supported;
        if (result.supported && result.items.length > 0) {
          commitRequests(result.items);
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
    const targetKey = getRequestsStorageKey(userEmail);
    const handleStorage = (event: StorageEvent) => {
      if (event.key === targetKey) {
        const latest = readStoredRequests(userEmail);
        requestsRef.current = latest;
        setRequests(latest);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [userEmail]);

  const cancelRequest = useCallback(
    async (requestId: string): Promise<boolean> => {
      const previous = requestsRef.current;
      const todayFormatted = new Date().toLocaleDateString('ro-RO', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

      const next = previous.map((item) =>
        String(item.id) === String(requestId)
          ? {
              ...item,
              status: 'cancelled' as const,
              statusBadge: 'Anulată',
              completedDate: todayFormatted,
            }
          : item
      );

      commitRequests(next);

      const apiResult = await cancelRequestOnApi(requestId, csrfToken);
      if (apiResult.supported && !apiResult.ok) {
        commitRequests(previous);
        return false;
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
