import { Link } from 'react-router-dom';
import { centerPath, type CenterData, type Translate } from './centerData';

type Props = {
  t: Translate;
  data: CenterData;
  locale: string;
};

const money = (amount: number, locale: string) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'RON' }).format(amount);

export default function CentruDateNoi({ t, data, locale }: Props) {
  const steps = [
    [
      Boolean(data.profile.name && data.profile.county && data.profile.city && data.profile.address),
      'setari#identitate',
      t('Completează datele centrului (inclusiv județul și adresa)', 'Complete the center profile (including county and address)'),
      t('Necesar pentru filtrarea pe județe în catalogul public.', 'Required for county filtering in the public catalog.'),
      t('Configurează', 'Set up'),
    ],
    [
      Boolean(data.schedule.limit),
      'calendar#program',
      t('Setează programul de vizite și limita de programări/zi', 'Set visiting hours and daily visit limit'),
      t('Adoptatorii vor putea alege doar intervalele libere.', 'Adopters will only be able to choose available slots.'),
      t('Setează', 'Set'),
    ],
    [
      data.animals.length > 0,
      'animale?edit=nou',
      t('Adaugă primul animal în catalog (cu fotografii și descriere)', 'Add the first animal to the catalog (with photos and description)'),
      t('Publică un profil complet pentru adopție fizică sau la distanță.', 'Publish a complete profile for in-person or distance adoption.'),
      t('Adaugă animal', 'Add animal'),
    ],
    [
      Boolean(data.profile.iban),
      'setari#cont-bancar',
      t('Configurează contul IBAN pentru donații', 'Set up the IBAN account for donations'),
      t('Activează donațiile generale și adopțiile la distanță.', 'Enable general donations and distance adoptions.'),
      t('Adaugă IBAN', 'Add IBAN'),
    ],
  ] as const;

  const complete = steps.filter(([done]) => done).length;
  const percent = Math.round((complete / steps.length) * 100);

  return (
    <>
      <section className="center-hero">
        <h1>{t('Bine ai venit pe FurEverHome!', 'Welcome to FurEverHome!')}</h1>
        <p>{t('Configurează datele centrului tău pentru a publica animale în catalog și a primi programări de vizită.', 'Configure your center details to publish animals in the catalog and receive visit bookings.')}</p>
        <div className="center-metrics center-metrics-linked">
          <Link to={`${centerPath}/cereri`} className="center-panel center-metric-card">
            <span className="center-metric-label">{t('CERERI ÎN AȘTEPTARE', 'PENDING REQUESTS')}</span>
            <strong className="center-metric-value">0</strong>
            <span className="center-metric-cta">{t('Vezi cererile →', 'See requests →')}</span>
          </Link>
          <Link to={`${centerPath}/calendar`} className="center-panel center-metric-card">
            <span className="center-metric-label">{t('VIZITE PROGRAMATE', 'SCHEDULED VISITS')}</span>
            <strong className="center-metric-value">0</strong>
            <span className="center-metric-cta">{t('Vezi calendarul →', 'View calendar →')}</span>
          </Link>
          <Link to={`${centerPath}/animale`} className="center-panel center-metric-card">
            <span className="center-metric-label">{t('ANIMALE PUBLICATE', 'PUBLISHED ANIMALS')}</span>
            <strong className="center-metric-value">{data.animals.length}</strong>
            <span className="center-metric-cta">{t('Vezi animalele →', 'View animals →')}</span>
          </Link>
          <Link to={`${centerPath}/donatii`} className="center-panel center-metric-card">
            <span className="center-metric-label">{t('DONAȚII LUNA CURENTĂ', 'DONATIONS THIS MONTH')}</span>
            <strong className="center-metric-value">{money(0, locale)}</strong>
            <span className="center-metric-cta">{t('Vezi donațiile →', 'View donations →')}</span>
          </Link>
        </div>
      </section>

      <section className="center-panel">
        <div className="center-inline center-between">
          <div>
            <h2>{t('Pași de configurare inițială', 'Initial setup steps')}</h2>
            <p>{complete} {t('din', 'of')} {steps.length} {t('pași completați', 'steps completed')}</p>
          </div>
          <span className="center-tag">{percent}%</span>
        </div>
        <progress aria-label={t('Progres configurare', 'Setup progress')} value={complete} max={steps.length} />
        <ul className="center-list center-setup">
          {steps.map(([done, to, title, subtitle, cta], index) => (
            <li className="center-inline center-between" key={to}>
              <div>
                <strong>{index + 1}. {title}</strong>
                <p>{subtitle}</p>
              </div>
              <Link className="center-action" to={`${centerPath}/${to}`} aria-label={title}>
                {done ? t('Revizuiește', 'Review') : cta}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}