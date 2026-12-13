import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { API_BASE_URL } from '../../config';
import { centerPath, dateKey, formatDate, getVisitHours, requestStatuses, type CenterAnimal, type CenterData, type CenterRequest, type Translate } from './centerData';
import { CenterScheduleForm } from './CenterForms';
import type { CalendarChange } from './centerVisitApi';

type DataProps = { t: Translate; data: CenterData; locale: string };
type FinishVisit = (visit: CenterRequest, complete: boolean) => Promise<boolean>;
export type ConfirmAction = (title: string, detail: string, action: () => boolean | Promise<boolean>) => void;
const money = (amount: number, locale: string) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'RON' }).format(amount);

type CenterAnimalWithMeta = CenterAnimal & {
  locationType?: string;
  location?: string;
  shelterId?: number | string | null;
  needType?: string;
};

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

export function CenterDashboard({ t, data, locale, finishVisit, confirm, onReview }: DataProps & {
  finishVisit: FinishVisit; confirm: ConfirmAction; onReview: (id: string) => void;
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

  const counts: Record<string, number> = {
    '': data.requests.length,
    pending: data.requests.filter((r) => r.status === 'pending').length,
    approved: data.requests.filter((r) => r.status === 'approved').length,
    completed: data.requests.filter((r) => r.status === 'completed').length,
    rejected: data.requests.filter((r) => r.status === 'rejected').length,
    cancelled: data.requests.filter((r) => r.status === 'cancelled').length,
  };

  const requests = data.requests.filter((request) => (
    (!filter || request.status === filter) &&
    `${request.applicant} ${request.animalName}`.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale))
  ));

  return (
    <>
      <div className="center-page-head">
        <div>
          <p className="center-page-kicker">{t('CERERI DE ADOPȚIE', 'ADOPTION REQUESTS')}</p>
          <h1>{t('Cereri și chestionare', 'Requests and questionnaires')}</h1>
          <p>{t('Verifică formularele de pre-adopție și confirmă vizitele.', 'Review pre-adoption forms and confirm visits.')}</p>
        </div>

        <label className="center-search-box">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="search"
            aria-label={t('Caută adoptator sau animal', 'Search adopter or animal')}
            placeholder={t('Caută adoptator sau animal...', 'Search adopter or animal...')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>

      <div className="center-filter-pills" role="group" aria-label={t('Filtrează cererile', 'Filter requests')}>
        {([['', 'Toate', 'All'], ...requestStatuses] as const).map(([key, ro, en]) => (
          <button
            type="button"
            className={filter === key ? 'center-filter-pill active' : 'center-filter-pill'}
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            key={key}
          >
            <span>{t(ro, en)}</span>
            {counts[key] > 0 && <span className="center-filter-count">{counts[key]}</span>}
          </button>
        ))}
      </div>

      {requests.length > 0 ? (
        <section className="center-panel">
          <RequestRows t={t} data={data} locale={locale} requests={requests} onReview={onReview} />
        </section>
      ) : (
        <section className="center-warm-empty-card">
          <span className="center-warm-empty-tag">
            {data.requests.length === 0
              ? t('ÎN AȘTEPTAREA PRIMULUI ADOPTATOR', 'WAITING FOR YOUR FIRST ADOPTER')
              : t('NICIUN REZULTAT', 'NO MATCHES')}
          </span>
          <h2>
            {data.requests.length === 0
              ? t('Nu ai primit încă nicio cerere de adopție', 'You haven’t received any adoption requests yet')
              : t('Nu există cereri pentru această selecție', 'No requests match this filter')}
          </h2>
          <p>
            {data.requests.length === 0
              ? t(
                  'Când un adoptator trimite un formular pentru unul dintre animalele centrului, cererea și chestionarul lui de pre-adopție vor apărea automat aici.',
                  'When an adopter submits a form for one of your center’s animals, their request and pre-adoption questionnaire will appear here automatically.'
                )
              : t(
                  'Încearcă să schimbi filtrul selectat sau să ștergi termenul de căutare pentru a vedea toate cererile.',
                  'Try switching the selected filter or clearing the search term to view all requests.'
                )}
          </p>
          <div className="center-inline">
            <Link className="center-pill-btn" to={centerPath + '/animale'}>
              {t('Vezi animalele din catalog →', 'View catalog animals →')}
            </Link>
            <Link className="center-warm-link" to={centerPath + '/calendar'}>
              {t('Verifică programul de vizite →', 'Check visiting hours →')}
            </Link>
          </div>
        </section>
      )}
    </>
  );
}

export function CenterCalendar({ t, data, locale, finishVisit, saveCalendar, confirm, startEditing }: DataProps & {
  finishVisit: FinishVisit; saveCalendar: (change: CalendarChange) => Promise<boolean>; confirm: ConfirmAction; startEditing: boolean;
}) {
  const [selected, setSelected] = useState(() => dateKey(new Date()));
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [editing, setEditing] = useState<'regular' | 'day' | null>(() => startEditing ? 'regular' : null);
  const [saving, setSaving] = useState(false);
  const year = month.getFullYear();
  const index = month.getMonth();
  const offset = (month.getDay() + 6) % 7;
  const days = new Date(year, index + 1, 0).getDate();
  const visits = data.requests.filter((request) => request.visitStatus && request.date === selected)
    .sort((a, b) => a.time.localeCompare(b.time));
  const selectedHours = getVisitHours(data, selected);
  const blocked = data.blockedDays.includes(selected);
  const dayOverride = data.dayHours[selected];
  const weekdayNames = t('Dum,Lun,Mar,Mie,Joi,Vin,Sâm', 'Sun,Mon,Tue,Wed,Thu,Fri,Sat').split(',');
  const visitLabels = {
    confirmed: t('Confirmată', 'Confirmed'),
    completed: t('Finalizată', 'Completed'),
    cancelled: t('Anulată', 'Cancelled'),
  };

  const rawMonthTitle = month.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const monthTitle = rawMonthTitle.charAt(0).toLocaleUpperCase(locale) + rawMonthTitle.slice(1);

  async function save(change: CalendarChange) {
    setSaving(true);
    try {
      return await saveCalendar(change);
    } finally {
      setSaving(false);
    }
  }

  return <>
    <div className="center-page-head">
      <div>
        <p className="center-page-kicker">{t('PROGRAMĂRI ȘI DISPONIBILITATE', 'BOOKINGS & AVAILABILITY')}</p>
        <h1>{t('Calendar vizite', 'Visit calendar')}</h1>
        <p>{t('Programări confirmate și zile disponibile pentru adoptatori.', 'Confirmed bookings and available days for adopters.')}</p>
      </div>
    </div>

    <div className="center-cal-workspace">
      <section className="center-panel center-cal-month-panel">
        <div className="center-cal-month-bar">
          <button
            type="button"
            className="center-cal-nav-btn"
            aria-label={t('Luna anterioară', 'Previous month')}
            disabled={saving}
            onClick={() => setMonth(new Date(year, index - 1, 1))}
          >
            ‹
          </button>
          <h2 className="center-cal-month-title">{monthTitle}</h2>
          <button
            type="button"
            className="center-cal-nav-btn"
            aria-label={t('Luna următoare', 'Next month')}
            disabled={saving}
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
            const count = data.requests.filter((request) => request.date === key && request.time
              && (request.visitStatus === 'confirmed' || request.status === 'pending')).length;
            const full = data.blockedDays.includes(key) || Boolean(hours && count >= hours.limit);
            const closed = data.schedule.limit > 0 && !hours;
            const hasVisit = count > 0;
            const detail = full ? t('PLIN', 'FULL') : closed ? t('ÎNCHIS', 'CLOSED') : '';
            return (
              <button
                type="button"
                key={key}
                aria-pressed={key === selected}
                disabled={saving}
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
            <p className="center-cal-selected-date">{formatDate(selected, locale)}</p>
          </div>
          <button
            type="button"
            className={blocked ? 'center-cal-reopen-btn' : 'center-cal-full-btn'}
            aria-pressed={blocked}
            disabled={saving}
            onClick={() => void save({ date: selected, action: blocked ? 'REOPEN' : 'BLOCK' })}
          >
            {blocked ? t('Redeschide ziua', 'Reopen day') : t('Marchează plin', 'Mark as full')}
          </button>
        </div>

        {!visits.length && (
          <div className="center-soft-empty center-cal-empty-box">
            <p>{t('Nu există vizite în ziua selectată.', 'There are no visits on the selected day.')}</p>
          </div>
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
        {!editing && (
          <button
            type="button"
            className="center-schedule-edit-btn"
            disabled={saving}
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
          saving={saving}
          onCancel={() => setEditing(null)}
          onSave={async (schedule) => {
            const { start, end, duration, limit } = schedule;
            const change: CalendarChange = editing === 'day'
              ? { date: selected, action: 'SPECIAL', hours: { start, end, duration, limit } }
              : { schedule };
            if (await save(change)) setEditing(null);
          }}
        />
      ) : (
        <>
          <div>
            <strong>{t('Program obișnuit', 'Regular hours')}</strong>
            <p className="center-cal-schedule-sub">
              {data.schedule.limit
                ? `${data.schedule.start} – ${data.schedule.end} · ${data.schedule.duration} min. · ${data.schedule.limit} ${t('vizite/zi', 'visits/day')}`
                : t('Stabilește intervalul orar, durata unei vizite și zilele disponibile.', 'Set hours, visit duration and the available days.')}
            </p>
            {data.schedule.limit > 0 && (
              <p className="center-cal-schedule-sub">{[1, 2, 3, 4, 5, 6, 0].filter((day) => data.schedule.weekdays.includes(day))
                .map((day) => weekdayNames[day]).join(', ')}</p>
            )}
            {dayOverride && (
              <p className="center-cal-schedule-sub">{t('Program special', 'Special hours')} · {formatDate(selected, locale)} · {dayOverride.start} – {dayOverride.end}
                {' · '}{dayOverride.duration} min. · {dayOverride.limit} {t('vizite/zi', 'visits/day')}</p>
            )}
          </div>
          <div className="center-inline">
            <button type="button" className="center-cal-special-btn" disabled={saving} onClick={() => setEditing('day')}>
              {t('Program special pentru ziua aleasă', 'Set special hours for this date')}
            </button>
            {dayOverride && (
              <button
                type="button"
                disabled={saving}
                onClick={() => confirm(
                  t('Revii la programul obișnuit?', 'Revert to regular hours?'),
                  formatDate(selected, locale),
                  () => save({ date: selected, action: 'REGULAR' })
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

type CenterDonationStats = {
  totalLunaCurenta: number;
  totalRecurente: number;
  totalGeneral: number;
  animale: {
    idAnimal: number;
    nume: string;
    stransLuna: number;
    necesarLunar: number | null;
    procentAcoperit: number;
  }[];
};

type CenterDonationHistory = {
  id: string;
  animalId: string | null;
  donor: string;
  date: string;
  destination: string;
  amount: number;
  recurring: boolean;
};

export function CenterDonations({
  t,
  data,
  locale,
  centerId,
  onUpdate,
}: DataProps & {
  centerId?: number;
  onUpdate: (id: string) => void;
}) {
  const [filter, setFilter] = useState('all');
  const [stats, setStats] = useState<CenterDonationStats | null>(null);
  const [history, setHistory] = useState<CenterDonationHistory[]>([]);

  useEffect(() => {
    setStats(null);
    setHistory([]);

    if (!centerId) return;

    const controller = new AbortController();
    const options = {
      credentials: 'include' as const,
      signal: controller.signal,
    };

    fetch(`${API_BASE_URL}/api/donatii/centru/${centerId}/statistici`, options)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Eroare HTTP: ${response.status}`);
        }
        return response.json();
      })
      .then((result: CenterDonationStats) => {
        setStats(result);
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          console.error('Eroare statistici:', error);
        }
      });

    fetch(`${API_BASE_URL}/api/donatii/centru/${centerId}/istoric`, options)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Eroare HTTP: ${response.status}`);
        }
        return response.json();
      })
      .then((result: CenterDonationHistory[]) => {
        setHistory(result);
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          console.error('Eroare istoric:', error);
        }
      });

    return () => controller.abort();
  }, [centerId]);

  const hasIban = Boolean(data.profile.iban?.trim());
  const programs = (data.animals as CenterAnimalWithMeta[]).filter((animal) => animal.distance && animal.status !== 'adopted');
  const hasPrograms = programs.length > 0;
  const hasDonations = history.length > 0;

  const donations = history.filter(
    (entry) => filter === 'all' || Boolean(entry.animalId) === (filter === 'distance')
  );

  return (
    <section className="center-donations-page center-stack">
      <div className="center-page-head">
        <div>
          <p className="center-page-kicker">{t('DONAȚII ȘI SUSȚINERE', 'DONATIONS & SUPPORT')}</p>
          <h1 className="center-donations-heading">{t('Donații și adopții la distanță', 'Donations and distance adoptions')}</h1>
          <p>{t('Urmărește contribuțiile primite și progresul lunar al animalelor susținute la distanță.', 'Track received contributions and monthly progress for distance-adopted animals.')}</p>
        </div>
      </div>

      {(!hasIban || !hasPrograms) && (
        <div className={!hasIban && !hasPrograms ? 'center-donations-setup-grid' : 'center-donations-setup-single'}>
          {!hasIban && (
            <section className="center-panel center-donation-setup-card">
              <span className="center-setup-pill">{t('CONT BANCAR', 'BANK ACCOUNT')}</span>
              <h2>{t('1. Configurează contul IBAN', '1. Set up the IBAN account')}</h2>
              <p>
                {t(
                  'Introdu datele bancare ale centrului pentru a putea primi donații generale și recurente.',
                  'Enter your center’s bank details to receive general and recurring donations.'
                )}
              </p>
              <Link className="center-pill-btn" to={centerPath + '/setari?editeaza=da#cont-bancar'}>
                {t('Mergi la Profil', 'Go to Profile')}
              </Link>
            </section>
          )}

          {!hasPrograms && (
            <section className="center-panel center-donation-setup-card">
              <span className="center-setup-pill gold">{t('ADOPȚIE LA DISTANȚĂ', 'DISTANCE ADOPTION')}</span>
              <h2>
                {!hasIban
                  ? t('2. Publică un animal la distanță', '2. Publish a distance adoption animal')
                  : t('Publică primul animal la distanță', 'Publish your first distance animal')}
              </h2>
              <p>
                {t(
                  'Nu ai încă niciun animal disponibil pentru adopție la distanță. Adaugă un animal cu nevoi speciale și setează necesarul lunar de donații.',
                  'You don’t have any animals listed for distance adoption yet. Add an animal with special needs and set a monthly donation goal.'
                )}
              </p>
              <Link className="center-gold-pill-btn" to={centerPath + '/animale?edit=nou&distanta=da'}>
                {t('Adaugă animal la distanță', 'Add distance animal')}
              </Link>
            </section>
          )}
        </div>
      )}

      {(hasIban || hasPrograms || hasDonations) && (
        <>
          <Metrics
            variant="donations"
            items={[
              [
                t('Total luna curentă', 'Total this month'),
                money(stats?.totalLunaCurenta ?? 0, locale),
              ],
              [
                t('Donații recurente înregistrate', 'Recorded recurring donations'),
                money(stats?.totalRecurente ?? 0, locale),
              ],
              [
                t('Total donații centru', 'Total center donations'),
                money(stats?.totalGeneral ?? 0, locale),
              ],
            ]}
          />

          {hasPrograms && (
            <div className="center-programs center-donations-programs">
              {programs.map((animal) => {
                const animalId = Number(animal.id.replace('catalog-', ''));
                const animalStats = stats?.animale.find(
                  (entry) => entry.idAnimal === animalId
                );
                const percentage = Math.max(
                  0,
                  Math.min(100, animalStats?.procentAcoperit ?? 0)
                );
                return (
                  <section className="center-panel center-program-card" key={animal.id}>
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
                  </section>
                );
              })}
            </div>
          )}

          <section className="center-panel center-donations-table-panel">
            <div className="center-filter-pills center-donations-filters">
              {([['all', 'Toate', 'All'], ['distance', 'Adopție la distanță', 'Distance adoption'], ['general', 'Generală', 'General']] as const).map(([key, ro, en]) => (
                <button
                  type="button"
                  key={key}
                  className={filter === key ? 'center-filter-pill active' : 'center-filter-pill'}
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                >
                  {t(ro, en)}
                </button>
              ))}
            </div>

            {donations.length > 0 ? (
              <div className="center-table center-donations-table">
                <table>
                  <thead>
                    <tr>
                      {[t('Donator', 'Donor'), t('Destinație', 'Purpose'), t('Tip', 'Type'), t('Sumă', 'Amount')].map((heading) => (
                        <th scope="col" key={heading}>{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {donations.map((entry) => (
                      <tr key={entry.id}>
                        <td>
                          <strong className="center-donation-donor">{entry.donor}</strong>
                          <span className="center-donation-date">{formatDate(entry.date.slice(0, 10), locale)}</span>
                        </td>
                        <td className="center-donation-destination">{entry.destination}</td>
                        <td className="center-donation-type">{entry.recurring ? t('Recurentă', 'Recurring') : t('Unică', 'One-time')}</td>
                        <td className="center-donation-amount">{money(entry.amount, locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="center-soft-empty center-donations-empty-box">
                <p>
                  {!hasDonations
                    ? t(
                        'Nu ai primit încă donații pentru animalele sau proiectele centrului. De îndată ce un susținător face o contribuție, tranzacția va apărea aici.',
                        'You haven’t received any donations for your center’s animals or projects yet. As soon as a supporter contributes, the transaction will appear here.'
                      )
                    : t(
                        'Nu există donații înregistrate pentru această categorie.',
                        'There are no recorded donations for this category.'
                      )}
                </p>
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}

export function CenterReports({ t, data, locale }: DataProps) {
  const [period, setPeriod] = useState<'month' | 'half' | 'year'>('half');
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  const rawCurrentMonthName = now.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const currentMonthLabel = rawCurrentMonthName.charAt(0).toLocaleUpperCase(locale) + rawCurrentMonthName.slice(1);

  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Intervalul de filtrare pentru metrici
  const rangeStartDate =
    period === 'month'
      ? new Date(year, month, 1)
      : period === 'half'
        ? new Date(year, month - 5, 1)
        : new Date(year, 0, 1);

  const rangeEndDate =
    period === 'year'
      ? new Date(year, 11, 31)
      : new Date(year, month, daysInMonth);

  const first = dateKey(rangeStartDate);
  const last = dateKey(rangeEndDate);
  const withinRange = (date: string) => date >= first && date <= last;

  const adoptedAnimals = data.animals.filter((animal) => animal.adoptedOn && withinRange(animal.adoptedOn));
  const reviewed = data.requests.filter((request) => request.status !== 'pending' && withinRange(request.reviewedOn ?? request.submittedOn));
  const approved = reviewed.filter((request) => request.status === 'approved' || request.status === 'completed').length;
  const donationTotal = data.donations.filter((donation) => withinRange(donation.date)).reduce((sum, donation) => sum + donation.amount, 0);

  const days = adoptedAnimals
    .map((animal) => (Date.parse(animal.adoptedOn!) - Date.parse(animal.addedOn)) / 86_400_000)
    .filter((elapsed) => Number.isFinite(elapsed) && elapsed >= 0);
  const average = days.length ? Math.round(days.reduce((sum, value) => sum + value, 0) / days.length) : null;

  // Coloanele graficului în funcție de perioada aleasă
  const buckets =
    period === 'month'
      ? Array.from({ length: Math.ceil(daysInMonth / 7) }, (_, index) => {
          const firstDay = index * 7 + 1;
          const lastDay = Math.min(daysInMonth, firstDay + 6);
          return {
            key: `w-${firstDay}`,
            label: `${firstDay}–${lastDay}`,
            total: adoptedAnimals.filter((animal) => {
              const day = Number(animal.adoptedOn?.slice(-2));
              return day >= firstDay && day <= lastDay;
            }).length,
          };
        })
      : period === 'half'
        ? Array.from({ length: 6 }, (_, i) => {
            const d = new Date(year, month - 5 + i, 1);
            const key = dateKey(d);
            const shortMonth = d.toLocaleDateString(locale, { month: 'short' }).replace(/\.$/, '');
            return {
              key,
              label: shortMonth.charAt(0).toLocaleUpperCase(locale) + shortMonth.slice(1),
              total: adoptedAnimals.filter((animal) => animal.adoptedOn?.startsWith(key.slice(0, 7))).length,
            };
          })
        : Array.from({ length: 12 }, (_, m) => {
            const d = new Date(year, m, 1);
            const key = dateKey(d);
            const shortMonth = d.toLocaleDateString(locale, { month: 'short' }).replace(/\.$/, '');
            return {
              key,
              label: shortMonth.charAt(0).toLocaleUpperCase(locale) + shortMonth.slice(1),
              total: adoptedAnimals.filter((animal) => animal.adoptedOn?.startsWith(key.slice(0, 7))).length,
            };
          });

  const highest = Math.max(1, ...buckets.map(({ total }) => total));

  // Sub-eticheta intervalului afișată lângă „Adopții pe perioadă”
  const rangeSubtitle =
    period === 'month'
      ? currentMonthLabel
      : period === 'half'
        ? `${buckets[0]?.label} – ${buckets[buckets.length - 1]?.label} ${year}`
        : `${buckets[0]?.label} – ${buckets[buckets.length - 1]?.label} ${year}`;

  // Distribuție pe specii calculată din animalele reale ale centrului
  const catalogAnimals = data.animals;
  const speciesDistribution = (() => {
    if (!catalogAnimals.length) return [];
    const total = catalogAnimals.length;
    const isDog = (s: string) => /c[aâ]ine|dog/i.test(s);
    const isCat = (s: string) => /pisic|cat/i.test(s);

    const dogs = catalogAnimals.filter((a) => isDog(a.species)).length;
    const cats = catalogAnimals.filter((a) => isCat(a.species)).length;
    const others = total - dogs - cats;

    const groups = [
      { key: 'dogs', label: t('Câini', 'Dogs'), count: dogs, color: '#3a2618' },
      { key: 'cats', label: t('Pisici', 'Cats'), count: cats, color: '#c89143' },
      { key: 'others', label: t('Iepuri, păsări și altele', 'Rabbits, birds & others'), count: others, color: '#4a7c44' },
    ].filter((g) => g.count > 0);

    // Calculăm procentaje exacte care însumează 100%
    const raw = groups.map((g) => (g.count / total) * 100);
    const floored = raw.map(Math.floor);
    let remainder = 100 - floored.reduce((s, v) => s + v, 0);
    const order = raw.map((val, idx) => ({ idx, frac: val - floored[idx] })).sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < remainder; i++) {
      floored[order[i % order.length].idx] += 1;
    }

    return groups.map((g, idx) => ({ ...g, percentage: floored[idx] }));
  })();

  return (
    <section className="center-reports-page center-stack">
      <div className="center-page-head">
        <div>
          <p className="center-page-kicker">{t('ANALIZĂ ȘI ACTIVITATE', 'ANALYTICS & ACTIVITY')}</p>
          <h1>{t('Rapoarte și statistici', 'Reports and statistics')}</h1>
          <p>{t('Evoluția adopțiilor, rata de aprobare și structura animalelor din centru.', 'Adoption trends, approval rate and center catalog breakdown.')}</p>
        </div>

        <div className="center-period-switch" role="group" aria-label={t('Selectează perioada', 'Select period')}>
          {([
            ['month', currentMonthLabel],
            ['half', t('Ultimele 6 luni', 'Last 6 months')],
            ['year', String(year)],
          ] as const).map(([key, label]) => (
            <button
              type="button"
              key={key}
              className={period === key ? 'center-period-btn active' : 'center-period-btn'}
              aria-pressed={period === key}
              onClick={() => setPeriod(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <Metrics
        variant="donations"
        items={[
          [t('Adopții finalizate', 'Completed adoptions'), adoptedAnimals.length],
          [t('Rată aprobare', 'Approval rate'), reviewed.length ? `${Math.round((approved / reviewed.length) * 100)}%` : '—'],
          [t('Timp mediu adopție', 'Average time to adoption'), average === null ? '—' : `${average} ${t('zile', 'days')}`],
          [t('Total donații', 'Total donations'), money(donationTotal, locale)],
        ]}
      />

      <div className="center-columns center-report-charts">
        <section className="center-panel center-report-card">
          <div className="center-inline center-between center-report-card-head">
            <h2>{t('Adopții pe perioadă', 'Adoptions over time')}</h2>
            <span className="center-report-range-badge">{rangeSubtitle}</span>
          </div>

          <ul className={period === 'year' ? 'center-chart center-chart-year' : 'center-chart'}>
            {buckets.map(({ key, label, total }) => (
              <li key={key}>
                <span className={total > 0 ? 'center-chart-val' : 'center-chart-val zero'}>{total}</span>
                <div
                  aria-hidden="true"
                  className={total > 0 ? 'center-chart-fill' : 'center-chart-fill empty'}
                  style={{ height: total > 0 ? `${Math.max(14, (total / highest) * 115)}px` : '6px' }}
                />
                <span className="center-chart-lbl">{label}</span>
              </li>
            ))}
          </ul>

          {!adoptedAnimals.length && (
            <p className="center-report-hint">
              {t('Nu există adopții finalizate în intervalul selectat.', 'There are no completed adoptions in the selected period.')}
            </p>
          )}
        </section>

        <section className="center-panel center-report-card">
          <div className="center-inline center-between center-report-card-head">
            <h2>{t('Distribuție pe specii', 'Breakdown by species')}</h2>
            {catalogAnimals.length > 0 && (
              <span className="center-report-range-badge">
                {catalogAnimals.length} {t('animale', 'animals')}
              </span>
            )}
          </div>

          {speciesDistribution.length > 0 ? (
            <ul className="center-species-list">
              {speciesDistribution.map(({ key, label, count, percentage, color }) => (
                <li key={key} className="center-species-row">
                  <div className="center-inline center-between">
                    <span className="center-species-name">
                      {label} <small>({count})</small>
                    </span>
                    <strong className="center-species-pct">{percentage}%</strong>
                  </div>
                  <div className="center-species-track" role="progressbar" aria-label={label} aria-valuenow={percentage} aria-valuemin={0} aria-valuemax={100}>
                    <div className="center-species-bar" style={{ width: `${percentage}%`, backgroundColor: color }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="center-report-hint">
              {t('Adaugă animale în catalog pentru a vedea distribuția pe specii.', 'Add animals to the catalog to see the species breakdown.')}
            </p>
          )}
        </section>
      </div>
    </section>
  );
}