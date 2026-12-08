import React from 'react';
import { useLanguage } from '../../../useLanguage';
import RequestStepper from './RequestStepper';
import type { AdoptionRequestItem } from '../types/request.types';
import './RequestCard.css';

interface RequestCardProps {
  request: AdoptionRequestItem;
  onOpenDetails: (request: AdoptionRequestItem) => void;
  onContactShelter?: (request: AdoptionRequestItem) => void;
  onRequestCancel?: (request: AdoptionRequestItem) => void;
}

export const RequestCard: React.FC<RequestCardProps> = ({
  request,
  onOpenDetails,
  onContactShelter,
  onRequestCancel,
}) => {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const isHistory =
    request.status === 'completed' || request.status === 'cancelled';

  const initialLetter =
    (request.animalName || 'A').trim().charAt(0).toUpperCase() || 'A';

  const statusLabel = (() => {
    if (request.status === 'cancelled') return isEn ? 'Cancelled' : 'Anulată';
    if (request.status === 'completed') return isEn ? 'Completed' : 'Finalizată';
    if (request.status === 'approved') return isEn ? 'Approved' : 'Aprobat';
    return isEn ? 'In review' : 'În analiză';
  })();

  const statusClass =
    request.status === 'cancelled'
      ? 'is-cancelled'
      : request.status === 'completed'
        ? 'is-completed'
        : request.status === 'approved'
          ? 'is-approved'
          : 'is-in-review';

  const subtitleText = isHistory
    ? `${request.shelterName} · ${
        request.status === 'cancelled'
          ? isEn
            ? `cancelled on ${request.completedDate || request.submittedDate}`
            : `anulată pe ${request.completedDate || request.submittedDate}`
          : isEn
            ? `completed on ${request.completedDate || request.submittedDate}`
            : `finalizată pe ${request.completedDate || request.submittedDate}`
      }`
    : `${request.shelterName} · ${
        isEn
          ? `request submitted on ${request.submittedDate}`
          : `cerere trimisă pe ${request.submittedDate}`
      }`;

  return (
    <article className={`req-card ${isHistory ? 'req-card--history' : ''}`}>
      <div className="req-card-top">
        <div className="req-animal-info">
          <div className="req-avatar-circle" aria-hidden="true">
            {initialLetter}
          </div>
          <div>
            <h3 className="req-animal-name">{request.animalName}</h3>
            <p className="req-animal-meta">{subtitleText}</p>
          </div>
        </div>

        <span className={`req-status-pill ${statusClass}`}>{statusLabel}</span>
      </div>

      {!isHistory && <RequestStepper stage={request.stage} />}

      <div className="req-actions-row">
        <button
          type="button"
          className="req-outline-btn"
          onClick={() => onOpenDetails(request)}
        >
          {isEn ? 'Details' : 'Detalii'}
        </button>

        {!isHistory && onContactShelter && (
          <button
            type="button"
            className="req-outline-btn"
            onClick={() => onContactShelter(request)}
          >
            {isEn ? 'Contact shelter' : 'Contactează adăpostul'}
          </button>
        )}

        {!isHistory && onRequestCancel && (
          <button
            type="button"
            className="req-outline-btn req-outline-btn--danger"
            onClick={() => onRequestCancel(request)}
          >
            {isEn ? 'Cancel request' : 'Anulează cererea'}
          </button>
        )}
      </div>
    </article>
  );
};

export default RequestCard;
