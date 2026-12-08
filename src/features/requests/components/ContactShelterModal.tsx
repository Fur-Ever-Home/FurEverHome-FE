import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from '../../../useLanguage';
import { fetchShelterContactByName } from '../services/requestsApi';
import type { ShelterContactInfo } from '../types/request.types';
import './RequestModal.css';

interface ContactShelterModalProps {
  isOpen: boolean;
  shelterName: string;
  animalName: string;
  onClose: () => void;
}

export const ContactShelterModal: React.FC<ContactShelterModalProps> = ({
  isOpen,
  shelterName,
  animalName,
  onClose,
}) => {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [contact, setContact] = useState<ShelterContactInfo | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !shelterName) return;
    const controller = new AbortController();
    setLoading(true);

    fetchShelterContactByName(shelterName, controller.signal)
      .then((info) => {
        if (!controller.signal.aborted) setContact(info);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [isOpen, shelterName]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="req-modal-overlay"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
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
          aria-label={isEn ? 'Close' : 'Închide'}
        >
          ✕
        </button>

        <div className="req-modal-icon is-info">🐾</div>
        <h3 className="req-modal-title">{shelterName}</h3>
        <p className="req-modal-desc">
          {isEn
            ? `Direct contact details for your request regarding ${animalName}.`
            : `Date de contact ale adăpostului pentru cererea privind pe ${animalName}.`}
        </p>

        {loading ? (
          <p className="req-modal-loading">
            {isEn ? 'Loading contact details...' : 'Se încarcă datele de contact...'}
          </p>
        ) : (
          <div className="req-contact-list">
            {contact?.phone && (
              <div className="req-contact-row">
                <span>{isEn ? 'Phone' : 'Telefon'}</span>
                <a href={`tel:${contact.phone.replace(/\s+/g, '')}`}>
                  {contact.phone}
                </a>
              </div>
            )}
            {contact?.email && (
              <div className="req-contact-row">
                <span>Email</span>
                <a href={`mailto:${contact.email}`}>{contact.email}</a>
              </div>
            )}
            {contact?.address && (
              <div className="req-contact-row">
                <span>{isEn ? 'Address' : 'Adresă'}</span>
                <strong>{contact.address}</strong>
              </div>
            )}
            {contact?.schedule && (
              <div className="req-contact-row">
                <span>{isEn ? 'Schedule' : 'Program'}</span>
                <strong>{contact.schedule}</strong>
              </div>
            )}
          </div>
        )}

        <div className="req-modal-actions">
          <button
            type="button"
            className="req-modal-btn req-modal-btn--primary"
            onClick={onClose}
          >
            {isEn ? 'Close' : 'Închide'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ContactShelterModal;
