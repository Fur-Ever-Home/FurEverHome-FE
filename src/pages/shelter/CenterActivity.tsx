import { useState } from 'react';
import { Link } from 'react-router-dom';
import { centerPath, dateKey, formatDate, requestStatuses, type CenterData, type CenterRequest, type Translate } from './centerData';
import { CenterScheduleForm } from './CenterForms';

type DataProps = { t: Translate; data: CenterData; locale: string };
type UpdateData = (next: CenterData) => boolean;
const money = (amount: number, locale: string) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'RON' }).format(amount);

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
    [Boolean(data.profile.name && data.profile.county && data.profile.city && data.profile.address), 'setari#identitate', t('Completează datele centrului', 'Complete the center profile')],
    [Boolean(data.schedule.limit), 'calendar#program', t('Setează programul de vizite', 'Set visiting hours')],
    [data.animals.length > 0, 'animale?edit=nou', t('Adaugă primul animal', 'Add the first animal')],
    [Boolean(data.profile.iban), 'setari#cont-bancar', t('Configurează contul IBAN', 'Set up the IBAN')],
  ] as const;
  const complete = steps.filter(([done]) => done).length;
  const active = complete > 0 || data.requests.length > 0 || data.donations.length > 0;
  return <>
    <section className="center-hero">
      {data.profile.county && <p>{data.profile.county} · {data.profile.city}</p>}
      <h1>{active ? `${t('Bine ai revenit', 'Welcome back')}, ${data.profile.name}!` : t('Bine ai venit pe FurEverHome!', 'Welcome to FurEverHome!')}</h1>
      {!active && <p>{t('Configurează contul centrului pentru a începe.', 'Set up your center account to get started.')}</p>}
      <Metrics items={[
        [t('Cereri în așteptare', 'Pending requests'), pending.length],
        [t('Vizite azi', 'Visits today'), visits.length],
        [t('Animale înregistrate', 'Animals on file'), data.animals.length],
        [t('Donații luna curentă', 'Donations this month'), money(amount, locale)],
      ]} />
    </section>
    {complete < steps.length && <section className="center-panel">
      <h2>{t('Pași de configurare inițială', 'Initial setup')}</h2>
      <p>{complete} / {steps.length} {t('pași completați', 'steps completed')}</p>
      <progress aria-label={t('Progres configurare', 'Setup progress')} value={complete} max={steps.length} />
      <ul className="center-list center-setup">
        {steps.map(([done, to, label]) => <li className="center-inline center-between" key={to}>
          <span>{label}</span>
          <Link className="center-action" to={`${centerPath}/${to}`} aria-label={label}>
            {done ? t('Revizuiește', 'Review') : t('Configurează', 'Set up')}
          </Link>
        </li>)}
      </ul>
    </section>}
    {active && <div className="center-columns">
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

export function CenterCalendar({ t, data, locale, update }: DataProps & { update: UpdateData }) {
  const [selected, setSelected] = useState(() => dateKey(new Date()));
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const year = month.getFullYear();
  const index = month.getMonth();
  const offset = (month.getDay() + 6) % 7;
  const days = new Date(year, index + 1, 0).getDate();
  const visits = data.requests.filter((request) => request.visitStatus && request.date === selected)
    .sort((a, b) => a.time.localeCompare(b.time));
  const blocked = data.blockedDays.includes(selected);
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
    update({ ...data, animals, requests });
  }

  return <>
    <div><h1>{t('Calendar vizite', 'Visit calendar')}</h1>
      <p>{t('Programări confirmate și disponibilitatea centrului.', 'Confirmed visits and center availability.')}</p></div>
    <div className="center-columns">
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
            const date = new Date(year, index, i + 1);
            const key = dateKey(date);
            const isFull = data.blockedDays.includes(key);
            const count = data.requests.filter((request) => request.date === key && request.visitStatus === 'confirmed').length;
            const closed = data.schedule.limit > 0 && !data.schedule.weekdays.includes(date.getDay());
            const detail = isFull ? t('Plin', 'Full') : closed ? t('Închis', 'Closed') : count ? `${count}` : '';
            return <button type="button" key={key} aria-pressed={key === selected}
              aria-label={[formatDate(key, locale), detail].filter(Boolean).join(', ')}
              onClick={() => setSelected(key)}>{i + 1}{detail && <small>{detail}</small>}</button>;
          })}
        </div>
      </section>
      <section className="center-panel">
        <div className="center-inline center-between">
          <h2>{formatDate(selected, locale)}</h2>
          <button type="button" aria-pressed={blocked} onClick={() => update({
            ...data, blockedDays: blocked ? data.blockedDays.filter((day) => day !== selected) : [...data.blockedDays, selected],
          })}>{blocked ? t('Redeschide ziua', 'Reopen day') : t('Marchează plin', 'Mark as full')}</button>
        </div>
        {!visits.length && <p>{t('Nu există vizite în ziua selectată.', 'There are no visits on the selected day.')}</p>}
        <ul className="center-list">{visits.map((visit) => <li key={visit.id}>
          <strong>{visit.time} · {visit.applicant}</strong>
          <p>{visit.animalName} · {visitLabels[visit.visitStatus!]}</p>
          {visit.visitStatus === 'confirmed' && <div className="center-inline">
            <button type="button" className="center-primary" onClick={() => finishVisit(visit, true)}>{t('Finalizează adopția', 'Complete adoption')}</button>
            <button type="button" onClick={() => finishVisit(visit, false)}>{t('Anulează rezervarea', 'Cancel booking')}</button>
          </div>}
        </li>)}</ul>
      </section>
    </div>
    <section className="center-panel" id="program">
      <h2>{t('Program de vizite', 'Visiting hours')}</h2>
      <CenterScheduleForm t={t} schedule={data.schedule} onSave={(schedule) => update({ ...data, schedule })} />
    </section>
  </>;
}

function Metrics({ items }: { items: [string, string | number][] }) {
  return <dl className="center-metrics">{items.map(([label, amount]) =>
    <div className="center-panel" key={label}><dt>{label}</dt><dd>{amount}</dd></div>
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
    <Metrics items={[
      [t('Total luna curentă', 'Total this month'), money(sum(monthly), locale)],
      [t('Donații recurente luna aceasta', 'Recurring donations this month'), money(sum(monthly.filter((entry) => entry.recurring)), locale)],
      [t('Donații generale luna aceasta', 'General donations this month'), money(sum(monthly.filter((entry) => !entry.animalId)), locale)],
    ]} />
    {!!programs.length && <div className="center-programs">
      {programs.map((animal) => {
        const amount = sum(monthly.filter((entry) => entry.animalId === animal.id));
        const percentage = animal.monthlyGoal > 0 ? Math.min(100, Math.round(amount / animal.monthlyGoal * 100)) : 0;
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
      <div className="center-inline">
        {([['all', 'Toate', 'All'], ['distance', 'Adopție la distanță', 'Distance adoption'], ['general', 'Generală', 'General']] as const).map(([key, ro, en]) =>
          <button type="button" key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{t(ro, en)}</button>
        )}
      </div>
      {donations.length ? <div className="center-table">
        <table>
          <thead><tr>{[t('Donator', 'Donor'), t('Data', 'Date'), t('Destinație', 'Purpose'), t('Tip', 'Type'), t('Sumă', 'Amount')].map((heading) => <th scope="col" key={heading}>{heading}</th>)}</tr></thead>
          <tbody>{donations.map((entry) => <tr key={entry.id}>
            <td>{entry.donor}</td><td>{formatDate(entry.date, locale)}</td><td>{entry.destination}</td>
            <td>{entry.recurring ? t('Recurentă', 'Recurring') : t('Unică', 'One-time')}</td>
            <td>{money(entry.amount, locale)}</td>
          </tr>)}</tbody>
        </table>
      </div> : <p className="center-empty">{t('Nu există donații pentru această selecție.', 'There are no donations for this selection.')}</p>}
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
  const reviewed = data.requests.filter((request) => request.status !== 'pending' && withinRange(request.submittedOn));
  const approved = reviewed.filter((request) => request.status === 'approved').length;
  const donationTotal = data.donations.filter((donation) => withinRange(donation.date)).reduce((sum, donation) => sum + donation.amount, 0);
  const days = animals.map((animal) => (Date.parse(animal.adoptedOn!) - Date.parse(animal.addedOn)) / 86_400_000);
  const average = days.length ? Math.round(days.reduce((sum, value) => sum + value, 0) / days.length) : null;
  const totals = months.map((date) => animals.filter((animal) => animal.adoptedOn?.startsWith(dateKey(date).slice(0, 7))).length);
  const highest = Math.max(1, ...totals);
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
    <div className="center-columns">
      <section className="center-panel"><h2>{t('Adopții pe perioadă', 'Adoptions by period')}</h2>
        <ul className="center-chart">{months.map((date, index) => <li key={dateKey(date)}>
          <span>{totals[index]}</span>
          <div className="center-chart-fill" style={{ height: `${totals[index] / highest * 105 + 3}px` }} />
          <span>{date.toLocaleDateString(locale, { month: 'short' })}</span>
        </li>)}</ul>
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
