import React, { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Footer from '../../../components/Footer';
import FloatingBtn from '../../../components/floating-btn';
import { useLanguage } from '../../../useLanguage';
import { useRequests } from '../context/RequestsContext';
import RequestStepper from '../components/RequestStepper';
import CancelRequestModal from '../components/CancelRequestModal';
import ContactShelterModal from '../components/ContactShelterModal';
import type { AdoptionRequestItem } from '../types/request.types';
import './DetaliiCererePage.css';

export const DetaliiCererePage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const { getRequestById, cancelRequest } = useRequests();
  const stateRequest = (location.state as { request?: AdoptionRequestItem; from?: string } | null)
    ?.request;
  const fromPage = (location.state as { from?: string } | null)?.from;

  const request = getRequestById(id) || stateRequest;

  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [cancelSuccess, setCancelSuccess] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);

  const backPath = fromPage === 'panoul-meu' ? '/panoul-meu' : '/cereri-adoptie';
  const backLabel =
    fromPage === 'panoul-meu'
      ? isEn
        ? 'Back to My Dashboard'
        : 'Înapoi la Panoul meu'
      : isEn
        ? 'Back to My adoption requests'
        : 'Înapoi la cererile mele de adopție';

  if (!request) {
    return (
      <>
        <div className="detalii-cerere-page">
          <main className="detalii-cerere-container">
            <button
              type="button"
              className="detalii-back-link"
              onClick={() => navigate('/cereri-adoptie')}
            >
              &larr; {isEn ? 'Back to My adoption requests' : 'Înapoi la cererile mele de adopție'}
            </button>

            <div className="detalii-empty-box">
              <h1>{isEn ? 'Request not found' : 'Cererea nu a fost găsită'}</h1>
              <p>
                {isEn
                  ? 'We could not find details for this adoption request.'
                  : 'Nu am găsit detalii pentru această cerere de adopție.'}
              </p>
              <button
                type="button"
                className="detalii-primary-btn"
                onClick={() => navigate('/cereri-adoptie')}
              >
                {isEn ? 'View all requests' : 'Vezi toate cererile'}
              </button>
            </div>
          </main>
        </div>
        <Footer />
        <FloatingBtn />
      </>
    );
  }

  const isActive = request.status === 'in_review' || request.status === 'approved';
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

  const handleConfirmCancel = async () => {
    if (isCancelling) return;
    setIsCancelling(true);
    const ok = await cancelRequest(request.id);
    setIsCancelling(false);
    if (ok) {
      setCancelSuccess(true);
    }
  };

  return (
    <>
      <div className="detalii-cerere-page">
        <main className="detalii-cerere-container">
          <button
            type="button"
            className="detalii-back-link"
            onClick={() => navigate(backPath)}
          >
            &larr; {backLabel}
          </button>

          <section className="detalii-hero-card">
            <div className="detalii-hero-top">
              <div className="detalii-animal-block">
                <div className="detalii-avatar-circle">{initialLetter}</div>
                <div>
                  <span className="detalii-eyebrow">
                    {isEn ? 'ADOPTION REQUEST DETAILS' : 'DETALII CERERE DE ADOPȚIE'}
                  </span>
                  <h1 className="detalii-title">{request.animalName}</h1>
                  <p className="detalii-subtitle">
                    {request.shelterName} ·{' '}
                    {isEn
                      ? `Submitted on ${request.submittedDate}`
                      : `Cerere trimisă pe ${request.submittedDate}`}
                  </p>
                </div>
              </div>

              <span className={`detalii-status-pill ${statusClass}`}>
                {statusLabel}
              </span>
            </div>

            {request.status !== 'cancelled' && (
              <div className="detalii-stepper-wrap">
                <RequestStepper stage={request.stage} />
              </div>
            )}

            <div className="detalii-actions-bar">
              <button
                type="button"
                className="detalii-outline-btn"
                onClick={() => navigate(`/animal/${encodeURIComponent(String(request.animalId))}`)}
              >
                {isEn ? 'View animal profile' : 'Vezi profilul animalului'}
              </button>

              <button
                type="button"
                className="detalii-outline-btn"
                onClick={() => setIsContactOpen(true)}
              >
                {isEn ? 'Contact shelter' : 'Contactează adăpostul'}
              </button>

              {isActive && (
                <button
                  type="button"
                  className="detalii-outline-btn detalii-outline-btn--danger"
                  onClick={() => {
                    setCancelSuccess(false);
                    setIsCancelOpen(true);
                  }}
                >
                  {isEn ? 'Cancel request' : 'Anulează cererea'}
                </button>
              )}
            </div>
          </section>

          <div className="detalii-info-grid">
            <section className="detalii-info-card">
              <h2>{isEn ? 'Request information' : 'Informații cerere'}</h2>
              <dl className="detalii-dl">
                <div>
                  <dt>{isEn ? 'Current status' : 'Status curent'}</dt>
                  <dd>{statusLabel}</dd>
                </div>
                <div>
                  <dt>{isEn ? 'Animal' : 'Animal'}</dt>
                  <dd>{request.animalName}</dd>
                </div>
                <div>
                  <dt>{isEn ? 'Shelter' : 'Adăpost'}</dt>
                  <dd>{request.shelterName}</dd>
                </div>
                <div>
                  <dt>{isEn ? 'Submitted date' : 'Dată trimitere'}</dt>
                  <dd>{request.submittedDate}</dd>
                </div>
                {request.completedDate && (
                  <div>
                    <dt>
                      {request.status === 'cancelled'
                        ? isEn
                          ? 'Cancelled on'
                          : 'Anulată pe'
                        : isEn
                          ? 'Completed on'
                          : 'Finalizată pe'}
                    </dt>
                    <dd>{request.completedDate}</dd>
                  </div>
                )}
                {request.proposedVisit && (
                  <div>
                    <dt>{isEn ? 'Preferred interval' : 'Interval preferat'}</dt>
                    <dd>{request.proposedVisit}</dd>
                  </div>
                )}
              </dl>
            </section>

            <section className="detalii-info-card">
              <h2>{isEn ? 'Status & notes' : 'Status și observații'}</h2>
              <div className="detalii-note-box">
                <strong>
                  {request.status === 'cancelled'
                    ? isEn
                      ? 'Cancelled'
                      : 'Cerere anulată'
                    : request.status === 'approved' || request.status === 'completed'
                      ? isEn
                        ? 'Approved'
                        : 'Aprobat'
                      : isEn
                        ? 'In review'
                        : 'În analiză'}
                </strong>
                <p>
                  {request.status === 'cancelled'
                    ? isEn
                      ? 'This adoption request has been cancelled at your request.'
                      : 'Această cerere de adopție a fost anulată la solicitarea ta.'
                    : request.reviewNote ||
                      (isEn
                        ? 'The shelter team is currently reviewing your adoption application.'
                        : 'Echipa adăpostului analizează în prezent cererea ta de adopție.')}
                </p>
              </div>

              {request.applicantNotes && (
                <div className="detalii-note-box">
                  <strong>
                    {isEn ? 'Your submitted notes' : 'Detaliile trimise de tine'}
                  </strong>
                  <p>{request.applicantNotes}</p>
                </div>
              )}
            </section>
          </div>
        </main>
      </div>

      <CancelRequestModal
        isOpen={isCancelOpen}
        animalName={request.animalName}
        isSuccess={cancelSuccess}
        isSubmitting={isCancelling}
        onConfirm={handleConfirmCancel}
        onClose={() => {
          if (isCancelling) return;
          setIsCancelOpen(false);
          setCancelSuccess(false);
        }}
      />

      <ContactShelterModal
        isOpen={isContactOpen}
        shelterName={request.shelterName}
        animalName={request.animalName}
        onClose={() => setIsContactOpen(false)}
      />

      <Footer />
      <FloatingBtn />
    </>
  );
};

export default DetaliiCererePage;
