import React, { useEffect, useState } from 'react';
import { API_BASE_URL } from '../../../config';
import { mockAnimals as animalsMock } from '../../../data/animalsMock';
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

  const [photoUrl, setPhotoUrl] = useState<string>(() => {
    if (
      typeof request.animalImage === 'string' &&
      request.animalImage.trim() !== '' &&
      !request.animalImage.includes('dog-icon')
    ) {
      return request.animalImage.trim();
    }
    const targetId = String(request.animalId ?? '').trim();
    const targetName = String(request.animalName ?? '').trim().toLowerCase();
    const localMatch = (animalsMock as Record<string, any>[]).find(
      (a) =>
        (targetId !== '' && String(a?.id ?? '').trim() === targetId) ||
        (targetName !== '' &&
          String(a?.name ?? '').trim().toLowerCase() === targetName)
    );
    return localMatch?.imageUrl || '';
  });
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const numericId = String(request.animalId ?? '').trim();
    if (!/^\d+$/.test(numericId)) return;

    const controller = new AbortController();
    fetch(`${API_BASE_URL}/api/animals/${encodeURIComponent(numericId)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (controller.signal.aborted || !data) return;
        const apiImg =
          (Array.isArray(data.images) && data.images[0]) ||
          data.imageUrl ||
          data.image;
        if (typeof apiImg === 'string' && apiImg.trim() !== '') {
          setPhotoUrl(apiImg.trim());
          setImgFailed(false);
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [request.animalId]);

  const isHistory =
    request.status === 'completed' ||
    request.status === 'cancelled' ||
    request.status === 'rejected';

  const initialLetter =
    (request.animalName || 'A').trim().charAt(0).toUpperCase() || 'A';

  const isNotAdoptedFinalized =
    request.status === 'completed' &&
    /neadopt|fără adopție|fara adoptie|not adopted/i.test(request.reviewNote || '');

  const statusLabel = (() => {
    if (request.status === 'cancelled') return isEn ? 'Cancelled' : 'Anulată';
    if (request.status === 'rejected') return isEn ? 'Rejected' : 'Respinsă';
    if (request.status === 'completed') {
      if (isNotAdoptedFinalized) {
        return isEn ? 'Completed - Not adopted' : 'Finalizată - Neadoptat';
      }
      return isEn ? 'Completed - Adopted' : 'Finalizată - Adoptat';
    }
    if (request.status === 'approved') return isEn ? 'Approved' : 'Aprobat';
    return isEn ? 'In review' : 'În analiză';
  })();

  const statusClass =
    request.status === 'cancelled' || request.status === 'rejected'
      ? 'is-cancelled'
      : request.status === 'completed'
        ? isNotAdoptedFinalized
          ? 'is-cancelled'
          : 'is-completed'
        : request.status === 'approved'
          ? 'is-approved'
          : 'is-in-review';

  const subtitleText = isHistory
    ? `${request.shelterName} · ${statusLabel.toLowerCase()} ${isEn ? 'on' : 'pe'} ${request.completedDate || request.submittedDate}`
    : `${request.shelterName} · ${
        isEn
          ? `request submitted on ${request.submittedDate}`
          : `cerere trimisă pe ${request.submittedDate}`
      }`;

  return (
    <article className={`req-card ${isHistory ? 'req-card--history' : ''}`}>
      <div className="req-card-top">
        <div className="req-animal-info">
          {photoUrl && !imgFailed ? (
            <img
              src={photoUrl}
              alt={request.animalName}
              className="req-avatar-circle"
              style={{ objectFit: 'cover' }}
              onError={() => setImgFailed(true)}
            />
          ) : (
            <div className="req-avatar-circle" aria-hidden="true">
              {initialLetter}
            </div>
          )}
          <div>
            <h3 className="req-animal-name">{request.animalName}</h3>
            <p className="req-animal-meta">{subtitleText}</p>
          </div>
        </div>

        <span className={`req-status-pill ${statusClass}`}>{statusLabel}</span>
      </div>

      <RequestStepper
        stage={request.status === 'completed' ? 'completed' : request.stage}
        status={request.status}
      />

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