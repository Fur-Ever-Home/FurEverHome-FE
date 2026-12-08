import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Footer from '../../../components/Footer';
import FloatingBtn from '../../../components/floating-btn';
import { AnimalModal } from '../../../components/AnimalModal';
import { API_BASE_URL } from '../../../config';
import { mockAnimals as animalsMock } from '../../../data/animalsMock';
import { useLanguage } from '../../../useLanguage';
import { useRequests } from '../context/RequestsContext';
import RequestStepper from '../components/RequestStepper';
import CancelRequestModal from '../components/CancelRequestModal';
import ContactShelterModal from '../components/ContactShelterModal';
import type { AdoptionRequestItem } from '../types/request.types';
import './DetaliiCererePage.css';

function findLocalAnimal(
  animalId: string | number,
  animalName: string
): Record<string, any> | null {
  const targetId = String(animalId ?? '').trim();
  const targetName = String(animalName ?? '').trim().toLowerCase();

  return (
    (animalsMock as Record<string, any>[]).find((item) => {
      const sameId =
        targetId !== '' && String(item?.id ?? '').trim() === targetId;
      const sameName =
        targetName !== '' &&
        String(item?.name ?? '').trim().toLowerCase() === targetName;
      return sameId || sameName;
    }) || null
  );
}

function buildAnimalModalData(
  request: AdoptionRequestItem,
  fetchedAnimal: Record<string, any> | null
): Record<string, any> {
  const localMatch = findLocalAnimal(request.animalId, request.animalName);
  const source = { ...localMatch, ...fetchedAnimal };

  const rawImages: string[] = Array.isArray(source.images)
    ? source.images.filter(
        (img: unknown): img is string =>
          typeof img === 'string' && img.trim() !== ''
      )
    : [];

  const primaryImage =
    rawImages[0] ||
    (typeof source.imageUrl === 'string' && source.imageUrl.trim() !== ''
      ? source.imageUrl.trim()
      : '') ||
    (typeof source.image === 'string' && source.image.trim() !== ''
      ? source.image.trim()
      : '') ||
    (typeof request.animalImage === 'string' &&
    request.animalImage.trim() !== ''
      ? request.animalImage.trim()
      : '');

  const images =
    rawImages.length > 0 ? rawImages : primaryImage ? [primaryImage] : [];

  return {
    ...source,
    id: source.id ?? request.animalId,
    name: source.name || request.animalName,
    species: source.species || 'Câine',
    breed: source.breed || 'Rasă comună',
    sex: source.sex || source.gender || 'Necunoscut',
    gender: source.gender || source.sex || 'Necunoscut',
    age: source.age || 'Nespecificat',
    size: source.size || 'Medie',
    temperament: source.temperament || 'Prietenos',
    color: source.color || 'Nespecificat',
    shelter: source.shelter || request.shelterName,
    location: source.location || source.shelter || request.shelterName,
    locationType: source.locationType || 'Centru',
    status: source.status || 'Disponibil',
    imageUrl: primaryImage,
    image: primaryImage,
    images,
    vaccinated: source.vaccinated ?? true,
    dewormed: source.dewormed ?? true,
    sterilized: source.sterilized ?? true,
    microchipped: source.microchipped ?? true,
    petFriendly: source.petFriendly ?? true,
    childFriendly: source.childFriendly ?? true,
    noAllergies: source.noAllergies ?? true,
  };
}

export const DetaliiCererePage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const { getRequestById, cancelRequest } = useRequests();
  const stateRequest = (
    location.state as { request?: AdoptionRequestItem; from?: string } | null
  )?.request;
  const fromPage = (location.state as { from?: string } | null)?.from;

  const request = getRequestById(id) || stateRequest;

  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [cancelSuccess, setCancelSuccess] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);

  const [fetchedAnimal, setFetchedAnimal] = useState<Record<
    string,
    any
  > | null>(null);
  const [selectedAnimalForModal, setSelectedAnimalForModal] = useState<Record<
    string,
    any
  > | null>(null);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  useEffect(() => {
    if (!request) return;
    setAvatarLoadError(false);

    const numericId = String(request.animalId ?? '').trim();
    if (!/^\d+$/.test(numericId)) return;

    const controller = new AbortController();
    fetch(`${API_BASE_URL}/api/animals/${encodeURIComponent(numericId)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!controller.signal.aborted && data && typeof data === 'object') {
          setFetchedAnimal(data);
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [request]);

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
              &larr;{' '}
              {isEn
                ? 'Back to My adoption requests'
                : 'Înapoi la cererile mele de adopție'}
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

  const animalModalData = buildAnimalModalData(request, fetchedAnimal);
  const avatarPhoto = !avatarLoadError ? animalModalData.imageUrl : '';

  const isActive =
    request.status === 'in_review' || request.status === 'approved';
  const initialLetter =
    (request.animalName || 'A').trim().charAt(0).toUpperCase() || 'A';

  const statusLabel = (() => {
    if (request.status === 'cancelled') return isEn ? 'Cancelled' : 'Anulată';
    if (request.status === 'completed')
      return isEn ? 'Completed' : 'Finalizată';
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
                {avatarPhoto ? (
                  <img
                    src={avatarPhoto}
                    alt={request.animalName}
                    className="detalii-avatar-circle"
                    style={{ objectFit: 'cover' }}
                    onError={() => setAvatarLoadError(true)}
                  />
                ) : (
                  <div className="detalii-avatar-circle">{initialLetter}</div>
                )}
                <div>
                  <span className="detalii-eyebrow">
                    {isEn
                      ? 'ADOPTION REQUEST DETAILS'
                      : 'DETALII CERERE DE ADOPȚIE'}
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
                onClick={() => setSelectedAnimalForModal(animalModalData)}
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
                    : request.status === 'approved' ||
                        request.status === 'completed'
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
                    {isEn
                      ? 'Your submitted notes'
                      : 'Detaliile trimise de tine'}
                  </strong>
                  <p>{request.applicantNotes}</p>
                </div>
              )}
            </section>
          </div>
        </main>
      </div>

      {selectedAnimalForModal && (
        <AnimalModal
          animal={selectedAnimalForModal as any}
          onClose={() => setSelectedAnimalForModal(null)}
        />
      )}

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