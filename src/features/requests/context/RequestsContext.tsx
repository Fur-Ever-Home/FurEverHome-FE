import { createContext, useContext } from 'react';
import type { RequestsContextValue } from '../types/request.types';

export const RequestsContext = createContext<RequestsContextValue | null>(null);

export function useRequests(): RequestsContextValue {
  const ctx = useContext(RequestsContext);
  if (!ctx) {
    throw new Error('useRequests must be used within a RequestsProvider');
  }
  return ctx;
}
