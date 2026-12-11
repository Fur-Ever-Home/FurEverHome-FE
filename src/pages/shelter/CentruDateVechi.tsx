import { Link } from 'react-router-dom';
import { centerPath, dateKey, formatDate, requestStatuses, type CenterData, type Translate } from './centerData';

type Props = {
  t: Translate;
  data: CenterData;
  locale: string;
  onReview: (id: string) => void;
};

const money = (amount: number, locale: string) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'RON' }).format(amount);

export default function CentruDateVechi({ t, data, locale, onReview }: Props) {
  const today = dateKey(new Date());
  const pending = data.requests.filter((request) => request.status === 'pending');
  const visits = data.requests.filter((request) => request.date === today && request.visitStatus === 'confirmed');
  const reservedAnimals = data.animals.filter((animal) => animal.status === 'reserved');
  const amount = data.donations
    .filter((donation) => donation.date.startsWith(today.slice(0, 7)))
    .reduce((sum, donation) => sum + donation.amount, 0);

  return (
    <>
      <section className="center-hero">
        {(data.profile.county || data.profile.city) && (
          <p>{[data.profile.county, data.profile.city].filter(Boolean).join(' · ')}</p>
        )}
        <h1>{t('Bine ai revenit', 'Welcome back')}, {data.profile.name}!</h1>
        <dl className="center-metrics">
          <div className="center-panel"><dt>{t('Cereri în așteptare', 'Pending requests')}</dt><dd>{pending.length}</dd></div>
          <div className="center-panel"><dt>{t('Vizite azi', 'Visits today')}</dt><dd>{visits.length}</dd></div>
          <div className="center-panel"><dt>{t('Animale în catalog', 'Animals in catalog')}</dt><dd>{data.animals.length}</dd></div>
          <div className="center-panel"><dt>{t('Donații luna curentă', 'Donations this month')}</dt><dd>{money(amount, locale)}</dd></div>
        </dl>
      </section>

      <div className="center-columns">
        <section className="center-panel">
          <div className="center-inline center-between">
            <h2>{t('Cereri în așteptare', 'Pending requests')}</h2>
            <Link to={centerPath + '/cereri'}>{t('Vezi toate →', 'See all →')}</Link>
          </div>
          {!pending.length ? (
            <p className="center-empty">{t('Nu există cereri în așteptare.', 'There are no pending requests.')}</p>
          ) : (
            <ul className="center-list">
              {pending.slice(0, 3).map((request) => {
                const status = requestStatuses.find(([key]) => key === request.status) ?? requestStatuses[0];
                return (
                  <li key={request.id} className="center-inline center-between">
                    <div>
                      <strong>{request.applicant}</strong> <span className="center-tag">{t(status[1], status[2])}</span>
                      <p>{t('Pentru', 'For')} {request.animalName} · {formatDate(request.date, locale)}, {request.time}</p>
                    </div>
                    <button type="button" className="center-primary" onClick={() => onReview(request.id)}>
                      {t('Verifică', 'Review')}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="center-stack">
          <section className="center-panel">
            <div className="center-inline center-between">
              <h2>{t('Vizite programate azi', 'Visits scheduled today')}</h2>
              <Link to={centerPath + '/calendar'}>{t('Calendar', 'Calendar')}</Link>
            </div>
            {!visits.length ? (
              <p className="center-empty">{t('Nu ai vizite programate azi.', 'No visits are scheduled today.')}</p>
            ) : (
              <ul className="center-list">
                {visits.map((visit) => (
                  <li key={visit.id}>
                    <strong>{visit.time} · {visit.applicant}</strong>
                    <p>{visit.animalName}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="center-panel">
            <div className="center-inline center-between">
              <h2>{t('Animale rezervate', 'Reserved animals')}</h2>
              <span>{reservedAnimals.length} {t('active', 'active')}</span>
            </div>
            {!reservedAnimals.length ? (
              <p className="center-empty">{t('Niciun animal rezervat momentan.', 'No reserved animals right now.')}</p>
            ) : (
              <ul className="center-list">
                {reservedAnimals.map((animal) => (
                  <li key={animal.id} className="center-inline center-between">
                    <span><strong>{animal.name}</strong> ({animal.species})</span>
                    <Link to={`${centerPath}/animale?edit=${animal.id}`}>{t('Administrează', 'Manage')}</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}