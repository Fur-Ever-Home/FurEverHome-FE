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

  const metricCards = [
    {
      label: t('CERERI ÎN AȘTEPTARE', 'PENDING REQUESTS'),
      value: pending.length,
      cta: t('Vezi cererile →', 'See requests →'),
      to: `${centerPath}/cereri`,
    },
    {
      label: t('VIZITE AZI', 'VISITS TODAY'),
      value: visits.length,
      cta: t('Vezi calendarul →', 'View calendar →'),
      to: `${centerPath}/calendar`,
    },
    {
      label: t('ANIMALE ÎN CATALOG', 'ANIMALS IN CATALOG'),
      value: data.animals.length,
      cta: t('Vezi animalele →', 'View animals →'),
      to: `${centerPath}/animale`,
    },
    {
      label: t('DONAȚII LUNA CURENTĂ', 'DONATIONS THIS MONTH'),
      value: money(amount, locale),
      cta: t('Vezi donațiile →', 'View donations →'),
      to: `${centerPath}/donatii`,
    },
  ];

  return (
    <>
      <section className="center-hero">
        {(data.profile.county || data.profile.city) && (
          <p className="center-hero-kicker">
            {[data.profile.county, data.profile.city].filter(Boolean).join(' · ')}
          </p>
        )}
        <h1>{t('Bine ai revenit', 'Welcome back')}, {data.profile.name}!</h1>
        <div className="center-metrics center-metrics-linked">
          {metricCards.map((card) => (
            <Link key={card.to} to={card.to} className="center-panel center-metric-card">
              <span className="center-metric-label">{card.label}</span>
              <strong className="center-metric-value">{card.value}</strong>
              <span className="center-metric-cta">{card.cta}</span>
            </Link>
          ))}
        </div>
      </section>

      <div className="center-columns">
        <section className="center-panel">
          <div className="center-inline center-between center-section-head">
            <h2>{t('Cereri în așteptare', 'Pending requests')}</h2>
            <Link className="center-warm-link" to={centerPath + '/cereri'}>
              {t('Vezi toate →', 'See all →')}
            </Link>
          </div>
          {!pending.length ? (
            <div className="center-soft-empty">
              <p>{t('Nu există cereri în așteptare momentan.', 'There are no pending requests right now.')}</p>
              <Link className="center-pill-btn" to={centerPath + '/animale'}>
                {t('Vezi animalele din catalog →', 'Browse catalog animals →')}
              </Link>
            </div>
          ) : (
            <ul className="center-list center-rich-list">
              {pending.slice(0, 3).map((request) => {
                const status = requestStatuses.find(([key]) => key === request.status) ?? requestStatuses[0];
                const animal = data.animals.find((a) => a.id === request.animalId);
                const thumb = animal?.imageUrl || animal?.photos?.[0];
                return (
                  <li key={request.id} className="center-entity-row">
                    <div className="center-entity-main">
                      {thumb ? (
                        <img className="center-entity-avatar" src={thumb} alt={request.animalName} />
                      ) : (
                        <span className="center-entity-avatar center-entity-fallback" aria-hidden="true">
                          {request.animalName.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div>
                        <div className="center-inline">
                          <strong>{request.applicant}</strong>
                          <span className="center-tag">{t(status[1], status[2])}</span>
                        </div>
                        <p>{t('Pentru', 'For')} <strong>{request.animalName}</strong> · {formatDate(request.date, locale)}, {request.time}</p>
                      </div>
                    </div>
                    <button type="button" className="center-primary" onClick={() => onReview(request.id)}>
                      {t('Verifică →', 'Review →')}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="center-stack">
          <section className="center-panel">
            <div className="center-inline center-between center-section-head">
              <h2>{t('Vizite programate azi', 'Visits scheduled today')}</h2>
              <Link className="center-warm-link" to={centerPath + '/calendar'}>
                {t('Calendar →', 'Calendar →')}
              </Link>
            </div>
            {!visits.length ? (
              <div className="center-soft-empty">
                <p>{t('Nu ai vizite programate azi.', 'No visits are scheduled today.')}</p>
                <Link className="center-pill-btn" to={centerPath + '/calendar?editeaza=da#program'}>
                  {t('Configurează programul →', 'Set visiting hours →')}
                </Link>
              </div>
            ) : (
              <ul className="center-list center-rich-list">
                {visits.map((visit) => {
                  const animal = data.animals.find((a) => a.id === visit.animalId);
                  const thumb = animal?.imageUrl || animal?.photos?.[0];
                  return (
                    <li key={visit.id} className="center-entity-row">
                      <div className="center-entity-main">
                        {thumb ? (
                          <img className="center-entity-avatar" src={thumb} alt={visit.animalName} />
                        ) : (
                          <span className="center-entity-avatar center-entity-fallback" aria-hidden="true">
                            {visit.animalName.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <div>
                          <strong>{visit.time} · {visit.applicant}</strong>
                          <p>{visit.animalName}</p>
                        </div>
                      </div>
                      <Link className="center-pill-btn" to={centerPath + '/calendar'}>
                        {t('Detalii →', 'Details →')}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="center-panel">
            <div className="center-inline center-between center-section-head">
              <h2>{t('Animale rezervate', 'Reserved animals')}</h2>
              <span className="center-tag">{reservedAnimals.length} {t('active', 'active')}</span>
            </div>
            {!reservedAnimals.length ? (
              <div className="center-soft-empty">
                <p>{t('Niciun animal rezervat momentan.', 'No reserved animals right now.')}</p>
              </div>
            ) : (
              <ul className="center-list center-rich-list">
                {reservedAnimals.map((animal) => {
                  const thumb = animal.imageUrl || animal.photos?.[0];
                  return (
                    <li key={animal.id} className="center-entity-row">
                      <div className="center-entity-main">
                        {thumb ? (
                          <img className="center-entity-avatar" src={thumb} alt={animal.name} />
                        ) : (
                          <span className="center-entity-avatar center-entity-fallback" aria-hidden="true">
                            {animal.name.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <div>
                          <strong>{animal.name}</strong>
                          <p>{[animal.species, animal.breed, animal.age].filter(Boolean).join(' · ')}</p>
                        </div>
                      </div>
                      <Link className="center-pill-btn" to={`${centerPath}/animale?edit=${animal.id}`}>
                        {t('Administrează →', 'Manage →')}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}