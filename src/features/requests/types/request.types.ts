export type RequestStageKey = 'submitted' | 'review' | 'approved';

export type RequestStatus = 'in_review' | 'approved' | 'completed' | 'cancelled' | 'rejected';

export interface AdoptionRequestItem {
  id: string;
  animalId: string | number;
  animalName: string;
  animalImage?: string;
  shelterName: string;
  shelterId?: number;
  submittedDate: string;
  completedDate?: string;
  proposedVisit?: string;
  status: RequestStatus;
  statusBadge: string;
  stage: RequestStageKey;
  reviewNote?: string;
  approvedNote?: string;
  applicantNotes?: string;
  applicantDetails?: string;
  signatureName?: string;
}

export interface ShelterContactInfo {
  id?: number;
  name: string;
  city?: string | null;
  county?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  schedule?: string | null;
}

export interface RequestsContextValue {
  requests: AdoptionRequestItem[];
  activeRequests: AdoptionRequestItem[];
  historyRequests: AdoptionRequestItem[];
  isLoadingRequests: boolean;
  getRequestById: (id?: string) => AdoptionRequestItem | undefined;
  cancelRequest: (requestId: string) => Promise<boolean>;
  refreshRequests: () => Promise<void>;
}
