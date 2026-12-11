import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Footer from '../../../components/Footer';
import FloatingBtn from '../../../components/floating-btn';
import { AnimalModal } from '../../../components/AnimalModal';
import { API_BASE_URL } from '../../../config';
import { mockAnimals as animalsMock } from '../../../data/animalsMock';
import {
  decodeAdopterProfile,
  emptyAdopterProfile,
  readLocalProfile,
  type AdopterProfile,
} from '../../../data/adopterProfile';
import {
  isApplicable,
  sections,
  yesNo,
  type Field,
} from '../../../pages/adopterProfileFields';
import { useAuthSession } from '../../../useAuthSession';
import { useLanguage } from '../../../useLanguage';
import { useRequests } from '../context/RequestsContext';
import RequestStepper from '../components/RequestStepper';
import CancelRequestModal from '../components/CancelRequestModal';
import ContactShelterModal from '../components/ContactShelterModal';
import type { AdoptionRequestItem } from '../types/request.types';
import './DetaliiCererePage.css';

function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatFieldDisplayValue(
  field: Field,
  profile: AdopterProfile,
  email: string,
  en: boolean
): string {
  if (field.key === 'email') return email;
  if (field.key === 'speciesInterest') {
    return (
      field.options
        ?.filter(([val]) => profile.speciesInterest.includes(val))
        .map(([, ro, english]) => (en ? english : ro))
        .join(', ') || ''
    );
  }
  const raw = profile[field.key];
  if (!raw) return '';
  if (field.key === 'phone') {
    return `${profile.phonePrefix || '+40'} ${raw}`.trim();
  }
  const option = (field.type === 'checkbox' ? yesNo : field.options)?.find(
    ([id]) => id === raw
  );
  return option ? option[en ? 2 : 1] : String(raw);
}

function downloadRequestAsPdf(
  request: AdoptionRequestItem,
  statusLabel: string,
  userEmail: string,
  en: boolean
): void {
  let parsedDetails: {
    profile?: Record<string, unknown>;
    living?: Record<string, unknown>;
  } | null = null;

  if (typeof request.applicantDetails === 'string' && request.applicantDetails.trim()) {
    try {
      parsedDetails = JSON.parse(request.applicantDetails);
    } catch {
      parsedDetails = null;
    }
  }

  const fallbackLocal = userEmail ? readLocalProfile(userEmail) : null;
  const profile: AdopterProfile = decodeAdopterProfile({
    ...emptyAdopterProfile(),
    ...fallbackLocal,
    ...(parsedDetails?.profile ?? {}),
  });

  let living: Record<string, any> | null = parsedDetails?.living ?? null;
  if (!living && userEmail) {
    try {
      const rawLiving = localStorage.getItem(
        `fureverhome_living_conditions_${userEmail}`
      );
      if (rawLiving) living = JSON.parse(rawLiving);
    } catch {
      living = null;
    }
  }

  const questionnaireSections = sections.filter(
    ({ id }) => id !== 'preferinte' && id !== 'conditii-de-trai'
  );

  const sectionsHtml = questionnaireSections
    .map((sec) => {
      const rows = sec.fields
        .filter((f) => isApplicable(f, profile))
        .map((f) => {
          const val = formatFieldDisplayValue(f, profile, userEmail, en);
          return `
            <tr>
              <td class="lbl">${escapeHtml(en ? f.title[1] : f.title[0])}</td>
              <td class="val">${escapeHtml(val || '—')}</td>
            </tr>
          `;
        })
        .join('');

      return `
        <div class="section">
          <h3>${escapeHtml(en ? sec.title[1] : sec.title[0])}</h3>
          <table>${rows}</table>
        </div>
      `;
    })
    .join('');

  const hoursMap: Record<string, string> = {
    '0': en ? 'None / under 1 hour' : 'Deloc / sub 1 oră',
    '2': en ? '1–3 hours' : '1–3 ore',
    '5': en ? '4–6 hours' : '4–6 ore',
    '7': en ? '6–8 hours' : '6–8 ore',
    '9': en ? 'Over 8 hours' : 'Peste 8 ore',
  };

  const yesNoText = (v: unknown) =>
    v === 'yes' ? (en ? 'Yes' : 'Da') : v === 'no' ? (en ? 'No' : 'Nu') : '—';

  const livingHoursVal =
    living?.hoursAloneOption || profile.hoursAlone
      ? hoursMap[String(living?.hoursAloneOption || profile.hoursAlone)] ||
        `${living?.hoursAloneOption || profile.hoursAlone} h`
      : '—';

  const petList =
    Array.isArray(living?.petDescriptions) &&
    living.petDescriptions.some((d: unknown) => typeof d === 'string' && d.trim())
      ? living.petDescriptions.filter((d: string) => d.trim()).join('; ')
      : Array.isArray(profile.currentPets) && profile.currentPets.length > 0
        ? profile.currentPets
            .map((p) => [p.species, p.breed, p.age].filter(Boolean).join(', '))
            .join('; ')
        : '—';

  const livingHtml = `
    <div class="section">
      <h3>${escapeHtml(en ? 'Animal living conditions' : 'Condițiile de trai ale animalului')}</h3>
      <table>
        <tr>
          <td class="lbl">${escapeHtml(en ? 'Other pets in household' : 'Alte animale de companie')}</td>
          <td class="val">${escapeHtml(yesNoText(living?.hasOtherPets ?? profile.otherPets))}</td>
        </tr>
        ${
          (living?.hasOtherPets ?? profile.otherPets) === 'yes'
            ? `<tr>
                <td class="lbl">${escapeHtml(en ? 'Existing pets details' : 'Detalii animale existente')}</td>
                <td class="val">${escapeHtml(petList)}</td>
              </tr>`
            : ''
        }
        <tr>
          <td class="lbl">${escapeHtml(en ? 'First pet of this species' : 'Primul animal din această specie')}</td>
          <td class="val">${escapeHtml(yesNoText(living?.isFirstOfSpecies))}</td>
        </tr>
        <tr>
          <td class="lbl">${escapeHtml(en ? 'Hours alone per day' : 'Ore singur pe zi')}</td>
          <td class="val">${escapeHtml(livingHoursVal)}</td>
        </tr>
        <tr>
          <td class="lbl">${escapeHtml(en ? 'Days alone per week' : 'Zile singur pe săptămână')}</td>
          <td class="val">${escapeHtml(living?.daysAlonePerWeek ? `${living.daysAlonePerWeek} ${en ? 'days/week' : 'zile/săptămână'}` : '—')}</td>
        </tr>
        <tr>
          <td class="lbl">${escapeHtml(en ? 'Where pet stays when alone' : 'Unde stă în lipsa ta')}</td>
          <td class="val">${escapeHtml(living?.whereAlone || profile.placeWhenAlone || '—')}</td>
        </tr>
        <tr>
          <td class="lbl">${escapeHtml(en ? 'Outdoor access while away' : 'Acces exterior în lipsa ta')}</td>
          <td class="val">${escapeHtml(yesNoText(living?.outdoorAccess))}</td>
        </tr>
        <tr>
          <td class="lbl">${escapeHtml(en ? 'Sleeping area at night' : 'Unde doarme noaptea')}</td>
          <td class="val">${escapeHtml(living?.whereSleep || profile.placeToSleep || '—')}</td>
        </tr>
      </table>
    </div>
  `;

  const html = `
    <!doctype html>
    <html lang="${en ? 'en' : 'ro'}">
    <head>
      <meta charset="utf-8" />
      <title>${escapeHtml(en ? 'Pre-adoption Request' : 'Cerere de pre-adopție')} - ${escapeHtml(request.animalName)}</title>
      <style>
        @page { size: A4; margin: 16mm; }
        body { font-family: Arial, Helvetica, sans-serif; color: #3F2C20; margin: 0; padding: 0; font-size: 12px; line-height: 1.45; }
        .header { border-bottom: 2px solid #3F2C20; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
        .brand { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #7a6b5f; font-weight: bold; }
        h1 { font-family: Georgia, serif; font-size: 22px; margin: 4px 0 0; color: #3F2C20; }
        .badge { background: #EFECE4; border: 1px solid #DFCEB8; padding: 5px 12px; border-radius: 999px; font-weight: bold; font-size: 11px; }
        .section { margin-bottom: 14px; border: 1px solid #DFCEB8; border-radius: 10px; padding: 10px 14px; page-break-inside: avoid; }
        .section h3 { margin: 0 0 8px; font-size: 13px; color: #3F2C20; border-bottom: 1px solid #EFECE4; padding-bottom: 4px; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 4px 0; vertical-align: top; }
        td.lbl { width: 42%; color: #6e5d50; font-weight: 600; padding-right: 10px; }
        td.val { width: 58%; color: #2b1d14; }
        .footer { margin-top: 18px; font-size: 11px; color: #7a6b5f; text-align: center; }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <div class="brand">FurEverHome · ${escapeHtml(en ? 'Pre-Adoption Form' : 'Formular de pre-adopție')}</div>
          <h1>${escapeHtml(request.animalName)}</h1>
        </div>
        <div class="badge">${escapeHtml(statusLabel)}</div>
      </div>

      <div class="section">
        <h3>${escapeHtml(en ? 'Request Summary' : 'Informații generale cerere')}</h3>
        <table>
          <tr><td class="lbl">${escapeHtml(en ? 'Request ID' : 'Număr cerere')}</td><td class="val">#${escapeHtml(request.id)}</td></tr>
          <tr><td class="lbl">${escapeHtml(en ? 'Animal' : 'Animal solicitat')}</td><td class="val">${escapeHtml(request.animalName)}</td></tr>
          <tr><td class="lbl">${escapeHtml(en ? 'Shelter' : 'Centru / Adăpost')}</td><td class="val">${escapeHtml(request.shelterName)}</td></tr>
          <tr><td class="lbl">${escapeHtml(en ? 'Submitted date' : 'Data trimiterii')}</td><td class="val">${escapeHtml(request.submittedDate)}</td></tr>
          <tr><td class="lbl">${escapeHtml(en ? 'Preferred visit slot' : 'Data și ora vizitei')}</td><td class="val">${escapeHtml(request.proposedVisit || '—')}</td></tr>
          ${
            request.applicantNotes
              ? `<tr><td class="lbl">${escapeHtml(en ? 'Applicant notes' : 'Mesaj / observații')}</td><td class="val">${escapeHtml(request.applicantNotes)}</td></tr>`
              : ''
          }
        </table>
      </div>

      ${sectionsHtml}
      ${livingHtml}

      <div class="footer">
        ${escapeHtml(en ? 'Generated from FurEverHome platform' : 'Document generat din platforma FurEverHome')} · ${new Date().toLocaleDateString('ro-RO')}
      </div>
    </body>
    </html>
  `;

  const printFrame = document.createElement('iframe');
  printFrame.style.position = 'fixed';
  printFrame.style.right = '0';
  printFrame.style.bottom = '0';
  printFrame.style.width = '0';
  printFrame.style.height = '0';
  printFrame.style.border = '0';
  document.body.appendChild(printFrame);

  const frameDoc = printFrame.contentWindow?.document;
  if (!frameDoc || !printFrame.contentWindow) {
    document.body.removeChild(printFrame);
    return;
  }

  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();

  setTimeout(() => {
    printFrame.contentWindow?.focus();
    printFrame.contentWindow?.print();
    setTimeout(() => {
      if (document.body.contains(printFrame)) {
        document.body.removeChild(printFrame);
      }
    }, 1500);
  }, 200);
}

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
  const { user } = useAuthSession();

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

              <button
                type="button"
                className="detalii-outline-btn"
                style={{ marginLeft: 'auto' }}
                onClick={() =>
                  downloadRequestAsPdf(
                    request,
                    statusLabel,
                    user?.email || '',
                    isEn
                  )
                }
              >
                {isEn ? 'Download PDF' : 'Descarcă cerere PDF'}
              </button>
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