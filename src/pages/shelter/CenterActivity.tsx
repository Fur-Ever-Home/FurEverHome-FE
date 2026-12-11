import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { API_BASE_URL } from '../../config';
import { centerPath, dateKey, formatDate, getVisitHours, requestStatuses, type CenterAnimal, type CenterData, type CenterRequest, type Translate } from './centerData';
import { CenterScheduleForm } from './CenterForms';

type DataProps = { t: Translate; data: CenterData; locale: string };
type UpdateData = (next: CenterData) => boolean;
export type ConfirmAction = (title: string, detail: string, action: () => boolean) => void;
const money = (amount: number, locale: string) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'RON' }).format(amount);

type CenterAnimalWithMeta = CenterAnimal & {
  locationType?: string;
  location?: string;
  shelterId?: number | string | null;
  needType?: string;
};

function normalizeToken(value?: string): string {
  return (value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

type BackendAnimalRecord = {
  id?: number | string;
  idAnimal?: number | string;
  id_animal?: number | string;
  name?: string;
  nume?: string;
  species?: string;
  specie?: string;
  status?: string;
  gender?: string;
  sex?: string;
  age?: string | number;
  varsta?: string | number;
  size?: string;
  talie?: string;
  shelter?: string;
  numeCentru?: string;
  shelterId?: number | string | null;
  location?: string;
  locationType?: string;
  tipLocatie?: string;
  vaccinated?: boolean;
  dewormed?: boolean;
  sterilized?: boolean;
  imageUrl?: string;
  image?: string;
  images?: string[];
  isDistanceAdoption?: boolean;
  adoptionType?: string;
  monthlyDonationTarget?: number;
  monthlyGoal?: number;
  fundedAmount?: number;
  fundingMonth?: string;
  addedOn?: string;
  createdAt?: string;
  date?: string;
};

function mapBackendAnimalToCenterAnimal(
  entry: any,
  index: number,
  fallbackShelterName: string
): CenterAnimalWithMeta {
  const raw: BackendAnimalRecord = entry?.animal ?? entry ?? {};
  const rawId = raw.id ?? raw.idAnimal ?? raw.id_animal ?? index;
  const normalizedId = String(rawId).startsWith('catalog-')
    ? String(rawId)
    : `catalog-${rawId}`;

  const statusLower = normalizeToken(raw.status);
  const mappedStatus: CenterAnimal['status'] =
    statusLower.includes('adopt') ? 'adopted'
    : statusLower.includes('rezerv') ? 'reserved'
    : 'available';

  const imageUrl = raw.imageUrl ?? raw.image ?? entry?.imageUrl ?? '';
  const imagesList: string[] = Array.isArray(raw.images) && raw.images.length
    ? raw.images
    : Array.isArray(entry?.images) && entry.images.length
      ? entry.images
      : imageUrl
        ? [imageUrl]
        : [];

  const isDistance = Boolean(
    raw.isDistanceAdoption ||
      normalizeToken(raw.adoptionType).includes('distanta')
  );

  const rawAge = raw.age ?? raw.varsta ?? '';
  const rawLocationType = normalizeToken(raw.locationType ?? raw.tipLocatie);

  return {
    ...(raw as unknown as CenterAnimal),
    id: normalizedId,
    name: raw.name ?? raw.nume ?? '',
    species: raw.species ?? raw.specie ?? '',
    status: mappedStatus,
    gender: (raw.gender ?? raw.sex ?? '') as CenterAnimal['gender'],
    age: String(rawAge),
    size: (raw.size ?? raw.talie ?? '') as CenterAnimal['size'],
    shelter: raw.shelter ?? raw.numeCentru ?? fallbackShelterName,
    shelterId: raw.shelterId ?? null,
    location: raw.location ?? '',
    locationType: rawLocationType.includes('foster') ? 'foster' : 'center',
    vaccinated: raw.vaccinated !== false,
    dewormed: raw.dewormed !== false,
    sterilized: raw.sterilized !== false,
    imageUrl,
    photos: [...new Set(imagesList.filter((src): src is string => Boolean(src && src.trim())))],
    distance: isDistance,
    monthlyGoal: Number(raw.monthlyGoal ?? raw.monthlyDonationTarget ?? 0),
    fundedAmount: Number(raw.fundedAmount ?? 0),
    fundingMonth: raw.fundingMonth ?? '',
    addedOn: raw.addedOn ?? (raw.createdAt ?? raw.date ? String(raw.createdAt ?? raw.date).slice(0, 10) : ''),
  };
}

export function CenterEmpty({ title, detail, action, to }: {
  title: string; detail: string; action?: string; to?: string;
}) {
  return <section className="center-panel center-empty-state">
    <h2>{title}</h2>
    <p>{detail}</p>
    {action && to && <Link className="center-action" to={to}>{action}</Link>}
  </section>;
}

function RequestRows({ t, data, requests, locale, onReview }: {
  t: Translate; data: CenterData; requests: CenterRequest[]; locale: string; onReview: (id: string) => void;
}) {
  if (!requests.length) {
    return <section className="center-panel">
      <p className="center-empty">{t('Nu există cereri pentru această selecție.', 'There are no requests for this selection.')}</p>
    </section>;
  }
  return <ul className="center-request-cards">
    {requests.map((request) => {
      const status = requestStatuses.find(([key]) => key === request.status) ?? requestStatuses[0];
      const matchedAnimal = data.animals.find((a) => a.id === request.animalId || a.name === request.animalName);
      const animalLabel = matchedAnimal?.species ? `${request.animalName} (${matchedAnimal.species})` : request.animalName;
      const extraDetails = [
        (request as CenterRequest & { housing?: string }).housing,
        (request as CenterRequest & { notes?: string }).notes,
      ].filter(Boolean).join(' · ');

      return <li key={request.id} className="center-request-card">
        <div className="center-request-card-body">
          <div className="center-inline">
            <strong className="center-request-applicant">{request.applicant}</strong>
            <span className="center-tag">{t(status[1], status[2])}</span>
          </div>
          <p className="center-request-meta">
            {t('Animal', 'Animal')}: <strong>{animalLabel}</strong> · {t('Vizită', 'Visit')}: {formatDate(request.date, locale)}, {request.time}
          </p>
          {extraDetails && <p className="center-request-extra">{extraDetails}</p>}
        </div>
        <button type="button" className="center-primary center-request-btn" onClick={() => onReview(request.id)}>
          {t('Verifică chestionar', 'Review questionnaire')}
        </button>
      </li>;
    })}
  </ul>;
}

export function CenterDashboard({ t, data, locale, update, confirm, onReview }: DataProps & {
  update: UpdateData; confirm: ConfirmAction; onReview: (id: string) => void;
}) {
  const today = dateKey(new Date());
  const pending = data.requests.filter((request) => request.status === 'pending');
  const visits = data.requests.filter((request) => request.date === today && request.visitStatus);
  const reservedAnimals = data.animals.filter((animal) => animal.status === 'reserved');
  const amount = data.donations.filter((donation) => donation.date.startsWith(today.slice(0, 7))).reduce((sum, donation) => sum + donation.amount, 0);
  const steps = [
    [Boolean(data.profile.name && data.profile.county && data.profile.city && data.profile.address), 'setari?editeaza=da#identitate', t('Completează datele centrului', 'Complete the center profile'), t('Județul și adresa îi ajută pe adoptatori să găsească centrul.', 'County and address help adopters find the center.'), t('Configurează', 'Set up')],
    [Boolean(data.schedule.limit), 'calendar?editeaza=da#program', t('Setează programul de vizite', 'Set visiting hours'), t('Adoptatorii își pot alege un interval liber.', 'Adopters can choose an available time slot.'), t('Setează', 'Set hours')],
    [data.animals.length > 0, data.animals.length ? 'animale' : 'animale?edit=nou', t('Adaugă primul animal', 'Add the first animal'), t('Pregătește profilul animalului, cu fotografii și descriere.', 'Prepare the animal profile with photos and a description.'), t('Adaugă animal', 'Add animal')],
    [Boolean(data.profile.iban), 'setari?editeaza=da#cont-bancar', t('Configurează contul IBAN', 'Set up the IBAN'), t('Completează datele necesare pentru donații și adopții la distanță.', 'Enter the details needed for donations and distance adoptions.'), t('Adaugă IBAN', 'Add IBAN')],
  ] as const;
  const complete = steps.filter(([done]) => done).length;
  const active = complete > 0 || data.requests.length > 0 || data.donations.length > 0;

  function finishVisit(visit: CenterRequest, completeVisit: boolean) {
    const changed = completeVisit ? 'completed' : 'cancelled';
    const animals = data.animals.map((animal) => {
      if (animal.id !== visit.animalId || animal.status === 'adopted') return animal;
      const hasOtherVisit = data.requests.some((request) => request.id !== visit.id &&
        request.animalId === animal.id && request.visitStatus === 'confirmed');
      if (!completeVisit) return { ...animal, status: hasOtherVisit ? 'reserved' as const : 'available' as const };
      return { ...animal, status: 'adopted' as const, adoptedOn: dateKey(new Date()) };
    });
    const requests = data.requests.map((request) => {
      if (request.id === visit.id) return { ...request, visitStatus: changed } as CenterRequest;
      return completeVisit && request.animalId === visit.animalId && request.visitStatus === 'confirmed'
        ? { ...request, visitStatus: 'cancelled' as const } : request;
    });
    return update({ ...data, animals, requests });
  }

  return <>
    <section className="center-hero">
      {data.profile.county && <p>{data.profile.county} · {data.profile.city}</p>}
      <h1>{active ? `${t('Bine ai revenit', 'Welcome back')}${data.profile.name ? ', ' + data.profile.name : ''}!` : t('Bine ai venit pe FurEverHome!', 'Welcome to FurEverHome!')}</h1>
      <Metrics items={[
        [t('Cereri în așteptare', 'Pending requests'), pending.length, '/cereri'],
        [t('Vizite azi', 'Visits today'), visits.filter((v) => v.visitStatus === 'confirmed').length, '/calendar'],
        [t('Animale în catalog', 'Animals in catalog'), data.animals.length, '/animale'],
        [t('Donații luna curentă', 'Donations this month'), money(amount, locale), '/donatii'],
      ]} />
    </section>
    {complete < steps.length && <section className="center-panel">
      <h2>{t('Pași de configurare inițială', 'Initial setup')}</h2>
      <div className="center-inline center-between center-progress-label">
        <p>{complete} / {steps.length} {t('pași completați', 'steps completed')}</p>
        <strong>{Math.round((complete / steps.length) * 100)}%</strong>
      </div>
      <progress aria-label={t('Pași de configurare completați', 'Setup steps completed')} value={complete} max={steps.length} />
      <ul className="center-list center-setup">
        {steps.map(([done, to, label, detail, action], index) => <li key={to}>
          <span className="center-step-number" aria-hidden="true">{done ? '✓' : index + 1}</span>
          <div><strong>{label}</strong><p>{detail}</p></div>
          {done ? <span className="center-tag">{t('Completat', 'Complete')}</span> :
            <Link className="center-action" to={`${centerPath}/${to}`} aria-label={label}>{action}</Link>}
        </li>)}
      </ul>
    </section>}
    {(complete === steps.length || data.requests.length > 0) && <div className="center-columns">
      <section className="center-panel">
        <div className="center-inline center-between">
          <h2>{t('Cereri în așteptare', 'Pending requests')}</h2>
          <Link className="center-section-link" to={centerPath + '/cereri'}>{t('Vezi toate →', 'See all →')}</Link>
        </div>
        <RequestRows t={t} data={data} locale={locale} requests={pending.slice(0, 3)} onReview={onReview} />
      </section>
      <div className="center-stack">
        <section className="center-panel">
          <div className="center-inline center-between">
            <h2>{t('Vizite programate azi', 'Visits scheduled today')}</h2>
            <Link className="center-section-link" to={centerPath + '/calendar'}>{t('Calendar', 'Calendar')}</Link>
          </div>
          {!visits.length && <p className="center-empty">{t('Nu ai vizite programate azi.', 'No visits are scheduled today.')}</p>}
          <ul className="center-dash-visits">
            {visits.map((visit) => {
              const matchedAnimal = data.animals.find((a) => a.id === visit.animalId || a.name === visit.animalName);
              const animalSubtitle = matchedAnimal?.species ? `${visit.animalName} (${matchedAnimal.species})` : visit.animalName;
              const statusText = visit.visitStatus === 'confirmed'
                ? t('Confirmată', 'Confirmed')
                : visit.visitStatus === 'completed'
                  ? t('Finalizată', 'Completed')
                  : t('Anulată', 'Cancelled');
              return <li key={visit.id} className="center-dash-visit-card">
                <div className="center-inline center-between">
                  <span className="center-visit-time">{visit.time}</span>
                  <span className="center-visit-badge">{statusText}</span>
                </div>
                <strong className="center-visit-applicant">{visit.applicant}</strong>
                <p className="center-visit-animal">{animalSubtitle}</p>
                {visit.visitStatus === 'confirmed' && <div className="center-visit-actions">
                  <button type="button" className="center-adopt-btn" onClick={() => confirm(
                    t('Finalizezi adopția?', 'Complete this adoption?'),
                    t(`Adopția pentru ${visit.animalName} va fi finalizată.`, `The adoption of ${visit.animalName} will be completed.`),
                    () => finishVisit(visit, true),
                  )}>{t('Adoptat', 'Adopted')}</button>
                  <button type="button" className="center-available-btn" onClick={() => confirm(
                    t('Marchezi animalul ca disponibil?', 'Mark animal as available?'),
                    `${visit.applicant} · ${visit.animalName}`,
                    () => finishVisit(visit, false),
                  )}>{t('Disponibil', 'Available')}</button>
                </div>}
              </li>;
            })}
          </ul>
        </section>
        <section className="center-panel center-reserved-panel">
          <div className="center-inline center-between">
            <h2>{t('Animale rezervate', 'Reserved animals')}</h2>
            <span className="center-reserved-count">{reservedAnimals.length} {t('active', 'active')}</span>
          </div>
          <div className="center-inline center-between center-reserved-row">
            <div>
              {reservedAnimals.length ? reservedAnimals.map((animal) => (
                <p key={animal.id}><strong>{animal.name}</strong>{animal.species ? ` (${animal.species})` : ''}</p>
              )) : <p className="center-muted-text">{t('Niciun animal rezervat momentan.', 'No reserved animals at the moment.')}</p>}
            </div>
            <Link className="center-section-link" to={centerPath + '/animale'}>{t('Administrează', 'Manage')}</Link>
          </div>
        </section>
      </div>
    </div>}
  </>;
}

export function CenterRequests({ t, data, locale, onReview }: DataProps & { onReview: (id: string) => void }) {
  const [filter, setFilter] = useState('');
  const [query, setQuery] = useState('');
  if (!data.requests.length) return <>
    <h1>{t('Cereri și chestionare', 'Requests and questionnaires')}</h1>
    <CenterEmpty title={t('Nu ai primit încă nicio cerere de adopție', 'No adoption requests yet')}
      detail={data.animals.length
        ? t('Cererile și chestionarele de pre-adopție apar aici când sunt disponibile.', 'Requests and pre-adoption questionnaires appear here when available.')
        : t('Adaugă primul animal și configurează programul de vizite pentru a pregăti centrul.', 'Add your first animal and set visiting hours to get your center ready.')}
      action={data.animals.length ? undefined : t('Adaugă primul animal', 'Add the first animal')}
      to={centerPath + '/animale?edit=nou'} />
  </>;
  const requests = data.requests.filter((request) => (
    (!filter || request.status === filter) &&
    `${request.applicant} ${request.animalName}`.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale))
  ));
  return <>
    <div className="center-requests-header">
      <div>
        <h1>{t('Cereri și chestionare', 'Requests and questionnaires')}</h1>
        <p>{t('Verifică formularele de pre-adopție și confirmă vizitele.', 'Review pre-adoption forms and confirm visits.')}</p>
      </div>
      <input
        type="search"
        className="center-requests-search"
        aria-label={t('Caută adoptator sau animal', 'Search adopters or animals')}
        placeholder={t('Caută adoptator sau animal...', 'Search adopter or animal...')}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
    </div>
    <div className="center-inline center-request-filters">
      {([['', 'Toate', 'All'], ...requestStatuses] as const).map(([key, ro, en]) =>
        <button type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} key={key}>{t(ro, en)}</button>
      )}
    </div>
    <RequestRows t={t} data={data} locale={locale} requests={requests} onReview={onReview} />
  </>;
}

export function CenterCalendar({ t, data, locale, update, confirm, startEditing }: DataProps & {
  update: UpdateData; confirm: ConfirmAction; startEditing: boolean;
}) {
  const [selected, setSelected] = useState(() => dateKey(new Date()));
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [editing, setEditing] = useState<'regular' | 'day' | null>(() => startEditing ? 'regular' : null);
  const year = month.getFullYear();
  const index = month.getMonth();
  const offset = (month.getDay() + 6) % 7;
  const days = new Date(year, index + 1, 0).getDate();
  const visits = data.requests.filter((request) => request.visitStatus && request.date === selected)
    .sort((a, b) => a.time.localeCompare(b.time));
  const selectedHours = getVisitHours(data, selected);
  const blocked = data.blockedDays.includes(selected);
  const dayOverride = data.dayHours[selected];
  const visitLabels = {
    confirmed: t('Confirmată', 'Confirmed'),
    completed: t('Finalizată', 'Completed'),
    cancelled: t('Anulată', 'Cancelled'),
  };

  function finishVisit(visit: CenterRequest, complete: boolean) {
    const changed = complete ? 'completed' : 'cancelled';
    const animals = data.animals.map((animal) => {
      if (animal.id !== visit.animalId || animal.status === 'adopted') return animal;
      const hasOtherVisit = data.requests.some((request) => request.id !== visit.id &&
        request.animalId === animal.id && request.visitStatus === 'confirmed');
      if (!complete) return { ...animal, status: hasOtherVisit ? 'reserved' as const : 'available' as const };
      return { ...animal, status: 'adopted' as const, adoptedOn: dateKey(new Date()) };
    });
    const requests = data.requests.map((request) => {
      if (request.id === visit.id) return { ...request, visitStatus: changed } as CenterRequest;
      return complete && request.animalId === visit.animalId && request.visitStatus === 'confirmed'
        ? { ...request, visitStatus: 'cancelled' as const } : request;
    });
    return update({ ...data, animals, requests });
  }

  return <>
    <div className="center-calendar-heading">
      <h1>{t('Calendar vizite', 'Visit calendar')}</h1>
      <p>{t('Programări confirmate și zile disponibile pentru adoptatori.', 'Confirmed bookings and available days for adopters.')}</p>
    </div>
    <div className="center-cal-workspace">
      <section className="center-panel center-cal-month-panel">
        <div className="center-cal-month-bar">
          <button
            type="button"
            className="center-cal-nav-btn"
            aria-label={t('Luna anterioară', 'Previous month')}
            onClick={() => setMonth(new Date(year, index - 1, 1))}
          >
            ‹
          </button>
          <h2 className="center-cal-month-title">
            {month.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}
          </h2>
          <button
            type="button"
            className="center-cal-nav-btn"
            aria-label={t('Luna următoare', 'Next month')}
            onClick={() => setMonth(new Date(year, index + 1, 1))}
          >
            ›
          </button>
        </div>
        <div className="center-calendar center-cal-grid">
          {t('L,MA,MI,J,V,S,D', 'M,TU,W,TH,F,SA,SU').split(',').map((day) => (
            <span key={day} className="center-cal-weekday">{day}</span>
          ))}
          {Array.from({ length: offset }, (_, i) => <span key={`offset-${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const key = dateKey(new Date(year, index, i + 1));
            const hours = getVisitHours(data, key);
            const count = data.requests.filter((request) => request.date === key && request.visitStatus === 'confirmed').length;
            const full = data.blockedDays.includes(key) || Boolean(hours && count >= hours.limit);
            const closed = data.schedule.limit > 0 && !hours;
            const hasVisit = count > 0;
            const detail = full ? t('PLIN', 'FULL') : closed ? t('ÎNCHIS', 'CLOSED') : '';
            return (
              <button
                type="button"
                key={key}
                aria-pressed={key === selected}
                data-full={full || undefined}
                aria-label={[formatDate(key, locale), detail, hasVisit ? `${count} ${t('vizite', 'visits')}` : ''].filter(Boolean).join(', ')}
                onClick={() => { setSelected(key); if (editing === 'day') setEditing(null); }}
              >
                <span className="center-cal-day-num">{i + 1}</span>
                {detail ? <small className="center-cal-day-tag">{detail}</small>
                  : hasVisit && <span className="center-cal-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </section>

      <section className="center-panel center-cal-day-panel">
        <div className="center-cal-day-header">
          <div>
            <span className="center-cal-eyebrow">{t('ZI SELECTATĂ', 'SELECTED DATE')}</span>
            <p className="center-cal-selected-date">{selected}</p>
          </div>
          <button
            type="button"
            className={blocked ? 'center-cal-reopen-btn' : 'center-cal-full-btn'}
            aria-pressed={blocked}
            onClick={() => update({
              ...data,
              blockedDays: blocked ? data.blockedDays.filter((day) => day !== selected) : [...data.blockedDays, selected],
            })}
          >
            {blocked ? t('Redeschide ziua', 'Reopen day') : t('Marchează plin', 'Mark as full')}
          </button>
        </div>

        {!visits.length && (
          <p className="center-empty">
            {t('Nu există vizite în ziua selectată.', 'There are no visits on the selected day.')}
          </p>
        )}

        <ul className="center-cal-visit-cards">
          {visits.map((visit) => {
            const matchedAnimal = data.animals.find((a) => a.id === visit.animalId || a.name === visit.animalName);
            const animalDisplay = matchedAnimal?.species ? `${visit.animalName} (${matchedAnimal.species})` : visit.animalName;
            return (
              <li key={visit.id} className="center-cal-visit-card">
                <div className="center-cal-visit-top">
                  <span className="center-cal-visit-time">{visit.time}</span>
                  <span className="center-cal-visit-status">{visitLabels[visit.visitStatus!]}</span>
                </div>
                <strong className="center-cal-visit-name">{visit.applicant}</strong>
                <p className="center-cal-visit-animal">{animalDisplay}</p>
                {visit.visitStatus === 'confirmed' && (
                  <div className="center-cal-visit-actions">
                    <button
                      type="button"
                      className="center-cal-finish-btn"
                      onClick={() => confirm(
                        t('Finalizezi adopția?', 'Complete this adoption?'),
                        t(
                          `Adopția pentru ${visit.animalName} va fi finalizată, iar celelalte vizite pentru acest animal vor fi anulate.`,
                          `The adoption of ${visit.animalName} will be completed and other visits for this animal will be cancelled.`
                        ),
                        () => finishVisit(visit, true),
                      )}
                    >
                      {t('Finalizează adopția', 'Complete adoption')}
                    </button>
                    <button
                      type="button"
                      className="center-cal-cancel-btn"
                      onClick={() => confirm(
                        t('Anulezi rezervarea?', 'Cancel this booking?'),
                        `${visit.applicant} · ${visit.animalName} · ${formatDate(visit.date, locale)} ${visit.time}`,
                        () => finishVisit(visit, false),
                      )}
                    >
                      {t('Anulează rezervarea', 'Cancel booking')}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>

    <section className="center-panel center-stack center-cal-schedule-box" id="program">
      <div className="center-inline center-between">
        <h2>{t('Program de vizite', 'Visiting hours')}</h2>
        {editing !== 'regular' && (
          <button
            type="button"
            className="center-schedule-edit-btn"
            onClick={() => setEditing('regular')}
          >
            {t('Modifică', 'Edit')}
          </button>
        )}
      </div>
      {editing ? (
        <CenterScheduleForm
          key={editing === 'day' ? selected : 'regular'}
          t={t}
          schedule={editing === 'day' ? { ...data.schedule, ...selectedHours } : data.schedule}
          singleDay={editing === 'day'}
          onCancel={() => setEditing(null)}
          onSave={(schedule) => {
            const { start, end, duration, limit } = schedule;
            const next = editing === 'day'
              ? { ...data, dayHours: { ...data.dayHours, [selected]: { start, end, duration, limit } } }
              : { ...data, schedule };
            if (update(next)) setEditing(null);
          }}
        />
      ) : (
        <>
          <div>
            <strong>{t('Program obișnuit', 'Regular hours')}</strong>
            <p>
              {data.schedule.limit
                ? `${data.schedule.start} – ${data.schedule.end} · ${data.schedule.duration} min. · ${data.schedule.limit} ${t('vizite/zi', 'visits/day')}`
                : t('Stabilește intervalul orar, durata unei vizite și zilele disponibile.', 'Set hours, visit duration and the available days.')}
            </p>
          </div>
          <div className="center-inline">
            <button type="button" onClick={() => setEditing('day')}>
              {t('Program special pentru ziua aleasă', 'Set special hours for this date')}
            </button>
            {dayOverride && (
              <button
                type="button"
                onClick={() => confirm(
                  t('Revii la programul obișnuit?', 'Revert to regular hours?'),
                  formatDate(selected, locale),
                  () => {
                    const dayHours = { ...data.dayHours };
                    delete dayHours[selected];
                    return update({ ...data, dayHours });
                  }
                )}
              >
                {t('Revino la programul obișnuit', 'Revert to regular hours')}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  </>;
}

function Metrics({ items, variant }: { items: [string, string | number, string?][]; variant?: 'donations' }) {
  return <dl className={variant === 'donations' ? 'center-metrics center-donations-metrics' : 'center-metrics'}>{items.map(([label, amount, to]) =>
    <div className="center-panel" key={label}>
      <dt>{to ? <Link to={centerPath + to}>{label}</Link> : label}</dt><dd>{amount}</dd>
    </div>
  )}</dl>;
}

export function CenterDonations({ t, data, locale, onUpdate }: DataProps & { onUpdate: (id: string) => void }) {
  const [filter, setFilter] = useState('all');

  if (!data.donations.length) {
    return <>
      <h1 className="center-donations-heading">{t('Donații și adopții la distanță', 'Donations and distance adoptions')}</h1>
      <CenterEmpty
        title={t('Nu ai primit încă donații', 'You have not received any donations yet')}
        detail={data.profile.iban
          ? t('Donațiile generale și adopțiile la distanță apar aici de îndată ce sunt înregistrate.', 'General donations and distance adoptions appear here once recorded.')
          : t('Completează datele bancare pentru a pregăti donațiile generale și adopțiile la distanță.', 'Enter bank details to prepare general donations and distance adoptions.')}
        action={data.profile.iban ? undefined : t('Adaugă IBAN', 'Add IBAN')}
        to={data.profile.iban ? undefined : centerPath + '/setari?editeaza=da#cont-bancar'}
      />
    </>;
  }

  const currentMonth = dateKey(new Date()).slice(0, 7);
  const monthly = data.donations.filter((entry) => entry.date.startsWith(currentMonth));
  const sum = (items: typeof monthly) => items.reduce((total, entry) => total + entry.amount, 0);
  const donations = data.donations.filter((entry) => filter === 'all' || Boolean(entry.animalId) === (filter === 'distance'));
  const programs = (data.animals as CenterAnimalWithMeta[]).filter((animal) => animal.distance && animal.status !== 'adopted');

  return <section className="center-donations-page">
    <h1 className="center-donations-heading">{t('Donații și adopții la distanță', 'Donations and distance adoptions')}</h1>

    <Metrics
      variant="donations"
      items={[
        [t('Total luna curentă', 'Total this month'), money(sum(monthly), locale)],
        [t('Donații recurente active', 'Active recurring donations'), money(sum(monthly.filter((entry) => entry.recurring)), locale)],
        [t('Donații generale centru', 'General center donations'), money(sum(monthly.filter((entry) => !entry.animalId)), locale)],
      ]}
    />

    {!!programs.length && <div className="center-programs center-donations-programs">
      {programs.map((animal) => {
        const amount = sum(monthly.filter((entry) => entry.animalId === animal.id));
        const publicAmount = animal.fundingMonth === currentMonth ? animal.fundedAmount ?? 0 : 0;
        const percentage = animal.monthlyGoal > 0 ? Math.min(100, Math.round(Math.max(amount, publicAmount) / animal.monthlyGoal * 100)) : 0;
        return <section className="center-panel center-program-card" key={animal.id}>
          <div className="center-program-card-head">
            <h2>{animal.name}</h2>
            {animal.needType && <span className="center-program-need">{animal.needType}</span>}
          </div>
          <div className="center-program-card-meta">
            <span className="center-program-percent">{percentage}% {t('acoperit', 'covered')}</span>
            <strong className="center-program-goal">{money(animal.monthlyGoal, locale)}/{t('lună', 'month')}</strong>
          </div>
          <progress className="center-program-progress" value={percentage} max={100} aria-label={t('Obiectiv lunar acoperit', 'Monthly goal coverage')} />
          <button type="button" className="center-program-update-btn" onClick={() => onUpdate(animal.id)}>
            {t('Trimite noutate donatorilor', 'Send update to donors')}
          </button>
        </section>;
      })}
    </div>}

    <section className="center-panel center-donations-table-panel">
      <div className="center-inline center-donations-filters">
        {([['all', 'Toate', 'All'], ['distance', 'Adopție la distanță', 'Distance adoption'], ['general', 'Generală', 'General']] as const).map(([key, ro, en]) =>
          <button type="button" key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{t(ro, en)}</button>
        )}
      </div>
      {donations.length ? <div className="center-table center-donations-table">
        <table>
          <thead><tr>{[t('Donator', 'Donor'), t('Destinație', 'Purpose'), t('Tip', 'Type'), t('Sumă', 'Amount')].map((heading) => <th scope="col" key={heading}>{heading}</th>)}</tr></thead>
          <tbody>{donations.map((entry) => <tr key={entry.id}>
            <td>
              <strong className="center-donation-donor">{entry.donor}</strong>
              <span className="center-donation-date">{formatDate(entry.date, locale)}</span>
            </td>
            <td className="center-donation-destination">{entry.destination}</td>
            <td className="center-donation-type">{entry.recurring ? t('Recurentă', 'Recurring') : t('Unică', 'One-time')}</td>
            <td className="center-donation-amount">{money(entry.amount, locale)}</td>
          </tr>)}</tbody>
        </table>
      </div> : <p className="center-empty">{t('Nu există donații pentru această selecție.', 'There are no donations for this selection.')}</p>}
    </section>
  </section>;
}

export function CenterReports({ t, data, locale }: DataProps) {
  const [period, setPeriod] = useState<'month' | 'half' | 'year'>('half');
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const length = period === 'month' ? 1 : period === 'half' ? 6 : month + 1;
  const months = Array.from({ length }, (_, i) => new Date(year, month - length + i + 1, 1));
  const first = dateKey(months[0]);
  const last = dateKey(now);
  const withinRange = (date: string) => date >= first && date <= last;
  const animals = data.animals.filter((animal) => animal.adoptedOn && withinRange(animal.adoptedOn));
  const reviewed = data.requests.filter((request) => request.status !== 'pending' && withinRange(request.reviewedOn ?? request.submittedOn));
  const approved = reviewed.filter((request) => request.status === 'approved').length;
  const donationTotal = data.donations.filter((donation) => withinRange(donation.date)).reduce((sum, donation) => sum + donation.amount, 0);
  const days = animals.map((animal) => (Date.parse(animal.adoptedOn!) - Date.parse(animal.addedOn)) / 86_400_000)
    .filter((elapsed) => Number.isFinite(elapsed) && elapsed >= 0);
  const average = days.length ? Math.round(days.reduce((sum, value) => sum + value, 0) / days.length) : null;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const buckets = period === 'month'
    ? Array.from({ length: Math.ceil(daysInMonth / 7) }, (_, index) => {
        const firstDay = index * 7 + 1;
        const lastDay = Math.min(daysInMonth, firstDay + 6);
        return {
          key: dateKey(new Date(year, month, firstDay)),
          label: `${firstDay}–${lastDay}`,
          total: animals.filter((animal) => {
            const day = Number(animal.adoptedOn?.slice(-2));
            return day >= firstDay && day <= lastDay;
          }).length,
        };
      })
    : months.map((date) => {
        const key = dateKey(date);
        return { key, label: date.toLocaleDateString(locale, { month: 'short' }),
          total: animals.filter((animal) => animal.adoptedOn?.startsWith(key.slice(0, 7))).length };
      });
  const highest = Math.max(1, ...buckets.map(({ total }) => total));
  const species = [...new Set(animals.map((animal) => animal.species))].sort();
  return <>
    <div className="center-inline center-between"><h1>{t('Rapoarte și statistici', 'Reports and statistics')}</h1>
      <div className="center-inline">
        {([['month', t('Luna curentă', 'This month')], ['half', t('6 luni', '6 months')], ['year', year]] as const).map(([key, label]) =>
          <button type="button" key={key} aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>
        )}
      </div>
    </div>
    <Metrics items={[
      [t('Adopții finalizate', 'Completed adoptions'), animals.length],
      [t('Rată aprobare', 'Approval rate'), reviewed.length ? `${Math.round(approved / reviewed.length * 100)}%` : '—'],
      [t('Timp mediu adopție', 'Average time to adoption'), average === null ? '—' : `${average} ${t('zile', 'days')}`],
      [t('Total donații', 'Total donations'), money(donationTotal, locale)],
    ]} />
    <div className="center-columns center-report-charts">
      <section className="center-panel">
        <h2>{period === 'month' ? t('Adopții pe săptămâni', 'Adoptions by week') : t('Adopții pe luni', 'Adoptions by month')}</h2>
        {animals.length ? <ul className="center-chart">{buckets.map(({ key, label, total }) => <li key={key}>
          <span>{total}</span>
          <div aria-hidden="true" className="center-chart-fill" style={{ height: `${total / highest * 105}px` }} />
          <span>{label}</span>
        </li>)}</ul> : <p>{t('Nu există adopții finalizate în această perioadă.', 'There are no completed adoptions in this period.')}</p>}
      </section>
      <section className="center-panel"><h2>{t('Distribuție pe specii', 'Breakdown by species')}</h2>
        {!species.length && <p>{t('Nu există adopții finalizate în această perioadă.', 'There are no completed adoptions in this period.')}</p>}
        <ul className="center-list">{species.map((name) => {
          const percentage = Math.round(animals.filter((animal) => animal.species === name).length / animals.length * 100);
          return <li key={name}>{name} · {percentage}% <progress aria-label={name} value={percentage} max={100} /></li>;
        })}</ul>
      </section>
    </div>
  </>;
}