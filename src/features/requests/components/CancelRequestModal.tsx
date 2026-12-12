import React from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from '../../../useLanguage';
import './RequestModal.css';

interface CancelRequestModalProps {
  isOpen: boolean;
  animalName: string;
  isSuccess: boolean;
  isSubmitting?: boolean;
  hasError?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export const CancelRequestModal: React.FC<CancelRequestModalProps> = ({
  isOpen,
  animalName,
  isSuccess,
  isSubmitting = false,
  hasError = false,
  onConfirm,
  onClose,
}) => {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  if (!isOpen) return null;

  return createPortal(
    <div
      className="req-modal-overlay"
      onClick={(e) => {
        e.stopPropagation();
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="req-modal-card"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="req-modal-close"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label={isEn ? 'Close' : 'Închide'}
        >
          ✕
        </button>

        {isSuccess ? (
          <>
            <div className="req-modal-icon is-success">✓</div>
            <h3 className="req-modal-title">
              {isEn ? 'The request has been cancelled' : 'Cererea a fost anulată'}
            </h3>
            <p className="req-modal-desc">
              {isEn
                ? `Your adoption request for ${animalName} has been cancelled and moved to History.`
                : `Cererea ta de adopție pentru ${animalName} a fost anulată și mutată în secțiunea Istoric / Finalizate.`}
            </p>
            <div className="req-modal-actions">
              <button
                type="button"
                className="req-modal-btn req-modal-btn--primary"
                onClick={onClose}
              >
                {isEn ? 'Close' : 'Închide'}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="req-modal-icon is-warning">!</div>
            <h3 className="req-modal-title">
              {isEn ? 'Confirm cancellation' : 'Confirmă anularea'}
            </h3>
            <p className="req-modal-desc">
              {isEn
                ? `Are you sure you want to cancel your adoption request for ${animalName}?`
                : `Ești sigur că vrei să anulezi cererea de adopție pentru ${animalName}?`}
            </p>
            {hasError && <p className="req-modal-desc" role="alert">
              {isEn ? 'The request could not be cancelled. Try again.' : 'Cererea nu a putut fi anulată. Încearcă din nou.'}
            </p>}
            <div className="req-modal-actions">
              <button
                type="button"
                className="req-modal-btn req-modal-btn--secondary"
                onClick={onClose}
                disabled={isSubmitting}
              >
                {isEn ? 'Keep request' : 'Renunță'}
              </button>
              <button
                type="button"
                className="req-modal-btn req-modal-btn--danger"
                onClick={onConfirm}
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? isEn
                    ? 'Cancelling...'
                    : 'Se anulează...'
                  : isEn
                    ? 'Confirm cancellation'
                    : 'Confirmă anularea'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
};

export default CancelRequestModal;
