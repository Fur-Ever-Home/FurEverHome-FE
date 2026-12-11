import { useState } from 'react';
import { Link } from 'react-router-dom';
import { centerPath, dateKey, formatDate, getVisitHours, requestStatuses, type CenterData, type CenterRequest, type Translate } from './centerData';
import { CenterScheduleForm } from './CenterForms';

type DataProps = { t: Translate; data: CenterData; locale: string };
type UpdateData = (next: CenterData) => boolean;
export type ConfirmAction = (title: string, detail: string, action: () => boolean) => void;
const money = (amount: number, locale: string) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'RON' }).format(amount);

export function CenterEmpty({ title, detail, action, to }: {
  title: string; detail: string; action?: string; to?: string;
}) {
  return <section className="center-panel center-empty-state">
    <h2>{title}</h2>
    <p>{detail}</p>
    {action && to && <Link className="center-action" to={to}>{action}</Link>}
  </section>;
}

function RequestRows({ t, requests, locale, onReview }: {
  t: Translate; requests: CenterRequest[]; locale: string; onReview: (id: string) => void;
}) {
  if (!requests.length) return <p className="center-empty">{t('Nu există cereri pentru această selecție.', 'There are no requests for this selection.')}</p>;
  return <ul className="center-list">
    {requests.map((request) => {
      const status = requestStatuses.find(([key]) => key === request.status) ?? requestStatuses[0];
      return <li key={request.id} className="center-inline center-between">
        <div>
          <strong>{request.applicant}</strong> <span className="center-tag">{t(status[1], status[2])}</span>
          <p>{request.animalName} · {formatDate(request.date, locale)} {request.time}</p>
        </div>
        <button type="button" onClick={() => onReview(request.id)}>{t('Verifică chestionar', 'Review questionnaire')}</button>
      </li>;
    })}
  </ul>;
}

export function CenterDashboard({ t, data, locale, onReview }: DataProps & { onReview: (id: string) => void }) {
  const today = dateKey(new Date());
  const pending = data.requests.filter((request) => request.status === 'pending');
  const visits = data.requests.filter((request) => request.date === today && request.visitStatus === 'confirmed');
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
        [t('Vizite azi', 'Visits today'), visits.length, '/calendar'],
        [t('Animale înregistrate', 'Animals on file'), data.animals.length, '/animale'],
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
        <h2>{t('Cereri în așteptare', 'Pending requests')}</h2>
        <RequestRows t={t} locale={locale} requests={pending.slice(0, 3)} onReview={onReview} />
        <Link to={centerPath + '/cereri'}>{t('Vezi toate cererile', 'See all requests')}</Link>
      </section>
      <section className="center-panel">
        <h2>{t('Vizite programate azi', 'Visits scheduled today')}</h2>
        <ul className="center-list">{visits.map((visit) => <li key={visit.id}>{visit.time} · {visit.applicant} · {visit.animalName}</li>)}</ul>
        {!visits.length && <p>{t('Nu ai vizite programate azi.', 'No visits are scheduled today.')}</p>}
        <Link to={centerPath + '/calendar'}>{t('Vezi calendarul', 'View calendar')}</Link>
      </section>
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
    <div><h1>{t('Cereri și chestionare', 'Requests and questionnaires')}</h1>
      <p>{t('Verifică formularele de pre-adopție și confirmă vizitele.', 'Review pre-adoption forms and confirm visits.')}</p></div>
    <div className="center-inline center-between">
      <div className="center-inline">
        {([['', 'Toate', 'All'], ...requestStatuses] as const).map(([key, ro, en]) =>
          <button type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} key={key}>{t(ro, en)}</button>
        )}
      </div>
      <input type="search" aria-label={t('Caută adoptator sau animal', 'Search adopters or animals')}
        placeholder={t('Caută adoptator sau animal', 'Search adopters or animals')} value={query} onChange={(event) => setQuery(event.target.value)} />
    </div>
    <section className="center-panel"><RequestRows t={t} locale={locale} requests={requests} onReview={onReview} /></section>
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
    <div><h1>{t('Calendar vizite', 'Visit calendar')}</h1>
      <p>{t('Programări confirmate și disponibilitatea centrului.', 'Confirmed visits and center availability.')}</p></div>
    <div className="center-columns center-calendar-layout">
      <section className="center-panel">
        <div className="center-inline center-between">
          <button type="button" aria-label={t('Luna anterioară', 'Previous month')} onClick={() => setMonth(new Date(year, index - 1, 1))}>‹</button>
          <h2>{month.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</h2>
          <button type="button" aria-label={t('Luna următoare', 'Next month')} onClick={() => setMonth(new Date(year, index + 1, 1))}>›</button>
        </div>
        <div className="center-calendar">
          {t('Lu,Ma,Mi,Jo,Vi,Sâ,Du', 'Mo,Tu,We,Th,Fr,Sa,Su').split(',').map((day) => <span key={day}>{day}</span>)}
          {Array.from({ length: offset }, (_, i) => <span key={`offset-${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const key = dateKey(new Date(year, index, i + 1));
            const hours = getVisitHours(data, key);
            const count = data.requests.filter((request) => request.date === key && request.visitStatus === 'confirmed').length;
            const full = data.blockedDays.includes(key) || Boolean(hours && count >= hours.limit);
            const closed = data.schedule.limit > 0 && !hours;
            const detail = full ? t('Plin', 'Full') : closed ? t('Închis', 'Closed') : count ? String(count) : '';
            return <button type="button" key={key} aria-pressed={key === selected} data-full={full || undefined}
              aria-label={[formatDate(key, locale), detail].filter(Boolean).join(', ')}
              onClick={() => { setSelected(key); if (editing === 'day') setEditing(null); }}>
              {i + 1}{detail && <small>{detail}</small>}
            </button>;
          })}
        </div>
      </section>
      <section className="center-panel center-stack" id="program">
        <h2>{t('Program de vizite', 'Visiting hours')}</h2>
        {editing ? <CenterScheduleForm key={editing === 'day' ? selected : 'regular'} t={t}
          schedule={editing === 'day' ? { ...data.schedule, ...selectedHours } : data.schedule}
          singleDay={editing === 'day'} onCancel={() => setEditing(null)}
          onSave={(schedule) => {
            const { start, end, duration, limit } = schedule;
            const next = editing === 'day'
              ? { ...data, dayHours: { ...data.dayHours, [selected]: { start, end, duration, limit } } }
              : { ...data, schedule };
            if (update(next)) setEditing(null);
          }} /> : <>
          <div>
            <strong>{t('Program obișnuit', 'Regular hours')}</strong>
            <p>{data.schedule.limit ? `${data.schedule.start} – ${data.schedule.end} · ${data.schedule.duration} min. · ${data.schedule.limit} ${t('vizite/zi', 'visits/day')}`
              : t('Stabilește intervalul orar, durata unei vizite și zilele disponibile.', 'Set hours, visit duration and the available days.')}</p>
          </div>
          <button type="button" className="center-primary" onClick={() => setEditing('regular')}>{data.schedule.limit
            ? t('Editează programul', 'Edit schedule') : t('Configurează programul', 'Set visiting hours')}</button>
          <div>
            <strong>{formatDate(selected, locale)}</strong>
            <p>{selectedHours ? `${selectedHours.start} – ${selectedHours.end} · ${selectedHours.duration} min.`
              : t('Program nesetat pentru această zi.', 'No hours set for this day.')}</p>
          </div>
          <div className="center-inline">
            <button type="button" onClick={() => setEditing('day')}>{t('Program special pentru ziua aleasă', 'Set special hours for this date')}</button>
            {dayOverride && <button type="button" onClick={() => confirm(
              t('Revii la programul obișnuit?', 'Revert to regular hours?'),
              formatDate(selected, locale),
              () => {
                const dayHours = { ...data.dayHours };
                delete dayHours[selected];
                return update({ ...data, dayHours });
              }
            )}>{t('Revino la programul obișnuit', 'Revert to regular hours')}</button>}
          </div>
        </>}
      </section>
    </div>
    <section className="center-panel">
      <div className="center-inline center-between">
        <div><h2>{t('Vizite în ziua selectată', 'Visits on selected date')}</h2><p>{formatDate(selected, locale)}</p></div>
        <button type="button" className={blocked ? undefined : 'center-caution'} aria-pressed={blocked} onClick={() => update({
          ...data, blockedDays: blocked ? data.blockedDays.filter((day) => day !== selected) : [...data.blockedDays, selected],
        })}>{blocked ? t('Redeschide ziua', 'Reopen day') : t('Marchează plin', 'Mark as full')}</button>
      </div>
      {!visits.length && <p className="center-empty">{t('Nu există vizite în ziua selectată.', 'There are no visits on the selected day.')}</p>}
      <ul className="center-list center-visit-list">{visits.map((visit) => <li key={visit.id}>
        <div className="center-inline center-between">
          <strong>{visit.time} · {visit.applicant}</strong><span className="center-tag">{visitLabels[visit.visitStatus!]}</span>
        </div>
        <p>{visit.animalName}</p>
        {visit.visitStatus === 'confirmed' && <div className="center-inline">
          <button type="button" className="center-primary" onClick={() => confirm(
            t('Finalizezi adopția?', 'Complete this adoption?'),
            t(`Adopția pentru ${visit.animalName} va fi finalizată, iar celelalte vizite pentru acest animal vor fi anulate.`,
              `The adoption of ${visit.animalName} will be completed and other visits for this animal will be cancelled.`),
            () => finishVisit(visit, true),
          )}>{t('Finalizează adopția', 'Complete adoption')}</button>
          <button type="button" onClick={() => confirm(
            t('Anulezi rezervarea?', 'Cancel this booking?'),
            `${visit.applicant} · ${visit.animalName} · ${formatDate(visit.date, locale)} ${visit.time}`,
            () => finishVisit(visit, false),
          )}>{t('Anulează rezervarea', 'Cancel booking')}</button>
        </div>}
      </li>)}</ul>
    </section>
  </>;
}

function Metrics({ items }: { items: [string, string | number, string?][] }) {
  return <dl className="center-metrics">{items.map(([label, amount, to]) =>
    <div className="center-panel" key={label}>
      <dt>{to ? <Link to={centerPath + to}>{label}</Link> : label}</dt><dd>{amount}</dd>
    </div>
  )}</dl>;
}

export function CenterDonations({ t, data, locale, onUpdate }: DataProps & { onUpdate: (id: string) => void }) {
  const [filter, setFilter] = useState('all');
  const currentMonth = dateKey(new Date()).slice(0, 7);
  const monthly = data.donations.filter((entry) => entry.date.startsWith(currentMonth));
  const sum = (items: typeof monthly) => items.reduce((total, entry) => total + entry.amount, 0);
  const donations = data.donations.filter((entry) => filter === 'all' || Boolean(entry.animalId) === (filter === 'distance'));
  const programs = data.animals.filter((animal) => animal.distance && animal.status !== 'adopted');
  return <>
    <h1>{t('Donații și adopții la distanță', 'Donations and distance adoptions')}</h1>
    {!data.profile.iban && <CenterEmpty title={t('Configurează donațiile centrului', 'Set up center donations')}
      detail={t('Completează datele bancare pentru a pregăti donațiile generale și adopțiile la distanță.',
        'Enter bank details to prepare general donations and distance adoptions.')}
      action={t('Adaugă IBAN', 'Add IBAN')} to={centerPath + '/setari?editeaza=da#cont-bancar'} />}
    <Metrics items={[
      [t('Total luna curentă', 'Total this month'), money(sum(monthly), locale)],
      [t('Donații recurente luna aceasta', 'Recurring donations this month'), money(sum(monthly.filter((entry) => entry.recurring)), locale)],
      [t('Donații generale luna aceasta', 'General donations this month'), money(sum(monthly.filter((entry) => !entry.animalId)), locale)],
    ]} />
    {!programs.length && data.profile.iban && <CenterEmpty
      title={t('Nu ai animale disponibile pentru adopție la distanță', 'No animals available for distance adoption')}
      detail={t('Poți configura acest tip de adopție din profilul unui animal.', 'You can set up this adoption type on an animal’s profile.')}
      action={t('Mergi la animale', 'Manage animals')} to={centerPath + '/animale'} />}
    {!!programs.length && <div className="center-programs">
      {programs.map((animal) => {
        const amount = sum(monthly.filter((entry) => entry.animalId === animal.id));
        const publicAmount = animal.fundingMonth === currentMonth ? animal.fundedAmount ?? 0 : 0;
        const percentage = animal.monthlyGoal > 0 ? Math.min(100, Math.round(Math.max(amount, publicAmount) / animal.monthlyGoal * 100)) : 0;
        return <section className="center-panel" key={animal.id}>
          <h2>{animal.name}</h2><p>{animal.needType}</p>
          <p>{percentage}% · {money(animal.monthlyGoal, locale)} / {t('lună', 'month')}</p>
          <progress value={percentage} max={100} aria-label={t('Obiectiv lunar acoperit', 'Monthly goal coverage')} />
          <button type="button" onClick={() => onUpdate(animal.id)}>
            {t('Pregătește o noutate pentru donatori', 'Draft a donor update')}
          </button>
        </section>;
      })}
    </div>}
    <section className="center-panel">
      {data.donations.length > 0 && <div className="center-inline">
        {([['all', 'Toate', 'All'], ['distance', 'Adopție la distanță', 'Distance adoption'], ['general', 'Generală', 'General']] as const).map(([key, ro, en]) =>
          <button type="button" key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{t(ro, en)}</button>
        )}
      </div>}
      {donations.length ? <div className="center-table">
        <table>
          <thead><tr>{[t('Donator', 'Donor'), t('Data', 'Date'), t('Destinație', 'Purpose'), t('Tip', 'Type'), t('Sumă', 'Amount')].map((heading) => <th scope="col" key={heading}>{heading}</th>)}</tr></thead>
          <tbody>{donations.map((entry) => <tr key={entry.id}>
            <td>{entry.donor}</td><td>{formatDate(entry.date, locale)}</td><td>{entry.destination}</td>
            <td>{entry.recurring ? t('Recurentă', 'Recurring') : t('Unică', 'One-time')}</td>
            <td>{money(entry.amount, locale)}</td>
          </tr>)}</tbody>
        </table>
      </div> : <p className="center-empty">{data.donations.length
        ? t('Nu există donații pentru această selecție.', 'There are no donations for this selection.')
        : t('Nu ai primit încă donații.', 'You have not received any donations yet.')}</p>}
    </section>
  </>;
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
