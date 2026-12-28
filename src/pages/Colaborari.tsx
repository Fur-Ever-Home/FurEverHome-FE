import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Footer from '../components/Footer';
import FloatingBtn from '../components/floating-btn';
import { API_BASE_URL } from '../config';
import { useLanguage } from '../useLanguage';
import { colaborariTranslations } from '../colaborariTranslations';
import {
  sanitizeDecimalNumber,
  sanitizeEmail,
  sanitizePersonName,
  sanitizePhone,
  stripEmojis,
} from '../utils/inputSanitizers';
import './Colaborari.css';
import './Colaborari.mobile.css';

const ROMANIA_COUNTIES = [
  'Alba', 'Arad', 'Argeș', 'Bacău', 'Bihor', 'Bistrița-Năsăud', 'Botoșani', 'Brașov', 'Brăila',
  'București', 'Buzău', 'Caraș-Severin', 'Călărași', 'Cluj', 'Constanța', 'Covasna',
  'Dâmbovița', 'Dolj', 'Galați', 'Giurgiu', 'Gorj', 'Harghita', 'Hunedoara', 'Ialomița', 'Iași',
  'Ilfov', 'Maramureș', 'Mehedinți', 'Mureș', 'Neamț', 'Olt', 'Prahova', 'Satu Mare',
  'Sălaj', 'Sibiu', 'Suceava', 'Teleorman', 'Timiș', 'Tulcea', 'Vaslui', 'Vâlcea', 'Vrancea',
];

interface ColaborareApiItem {
  id: string;
  nume: string;
  tipEntitate: string;
  categorieGhid?: string | null;
  descriereScurta: string;
  produseRecomandate?: string | null;
  beneficiuGhid?: string | null;
  logoUrl?: string | null;
  websiteUrl?: string | null;
  showInGuide?: boolean;
  ordine?: number;
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'FH'
  );
}

function formatEntityType(tip: string, lang: string): string {
  const isEn = lang === 'en';
  switch ((tip || '').toLowerCase()) {
    case 'adapost':
      return isEn ? 'Shelter' : 'Adăpost';
    case 'clinica':
      return isEn ? 'Vet clinic' : 'Clinică veterinară';
    case 'magazin':
      return isEn ? 'Pet shop' : 'Magazin pet';
    case 'ong':
      return isEn ? 'NGO' : 'ONG';
    case 'scoala':
      return isEn ? 'Training' : 'Dresaj';
    case 'institutie':
      return isEn ? 'Local institution' : 'Instituție locală';
    default:
      return tip || (isEn ? 'Partner' : 'Partener');
  }
}

function isShelterEntity(item: ColaborareApiItem): boolean {
  const tip = (item.tipEntitate || '').toLowerCase();
  return (
    tip === 'adapost' ||
    tip.includes('adapost') ||
    tip.includes('adăpost') ||
    tip.includes('centru') ||
    tip.includes('shelter')
  );
}

export default function Colaborari() {
  const { lang } = useLanguage();
  const t = colaborariTranslations[lang] || colaborariTranslations.ro;
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (window.location.hash) {
      const id = window.location.hash.replace('#', '');
      const el = document.getElementById(id);
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 100);
        return;
      }
    }
    window.scrollTo(0, 0);
  }, []);

  const [stats, setStats] = useState({
    partners: t.statPartnersNum,
    sponsors: t.statSponsorsNum,
    volunteers: t.statVolunteersNum,
  });

  useEffect(() => {
    setStats({
      partners: t.statPartnersNum,
      sponsors: t.statSponsorsNum,
      volunteers: t.statVolunteersNum,
    });
  }, [t]);

  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    fetch(`${API_BASE_URL}/api/colaborari/stats`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && !controller.signal.aborted) {
          setStats({
            partners: String(data.partners ?? data.parteneri ?? t.statPartnersNum),
            sponsors: String(data.sponsors ?? data.sponsori ?? t.statSponsorsNum),
            volunteers: String(data.volunteers ?? data.voluntari ?? t.statVolunteersNum),
          });
        }
      })
      .catch(() => {})
      .finally(() => clearTimeout(timeoutId));

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [t]);

  const [dbPartners, setDbPartners] = useState<ColaborareApiItem[]>([]);
  const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_BASE_URL}/api/colaborari`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data)) {
          setDbPartners(data);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const shelterPartners = dbPartners.filter(isShelterEntity);
  const brandSponsors = dbPartners.filter((item) => !isShelterEntity(item));

  const [volData, setVolData] = useState({
    nume: '',
    telefon: '',
    email: '',
    judet: '',
    activitate: '',
    disponibilitate: '',
    despreTine: '',
    gdpr: false,
  });
  const [volSubmitted, setVolSubmitted] = useState(false);

  const [selectedAmount, setSelectedAmount] = useState<number | 'custom'>(50);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [isRecurring, setIsRecurring] = useState<boolean>(false);
  const [donData, setDonData] = useState({
    nume: '',
    email: '',
    adapost: '',
  });

  useEffect(() => {
    const prefill = (location.state as any)?.prefillDonation;
    if (!prefill) return;
    const amt = Number(prefill.amount);
    if (amt === 20 || amt === 50 || amt === 100) {
      setSelectedAmount(amt);
      setCustomAmount('');
    } else if (amt > 0) {
      setSelectedAmount('custom');
      setCustomAmount(String(amt));
    }
    setIsRecurring(Boolean(prefill.isRecurring));
    setDonData({
      nume: prefill.nume || '',
      email: prefill.email || '',
      adapost: prefill.adapost && prefill.adapost !== 'oricare' ? prefill.adapost : '',
    });
  }, [location.state]);

  interface CentruOption {
    id: number;
    nume: string;
    imagine?: string;
  }
  const [centre, setCentre] = useState<CentruOption[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    fetch(`${API_BASE_URL}/api/shelters`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data) && data.length > 0) {
          const mapped = data
            .map((c: any) => ({
              id: Number(c.id ?? c.idCentru ?? c.id_centru),
              nume: String(c.name ?? c.nume ?? c.numeCentru ?? '').trim(),
              imagine: String(c.logo || c.imageUrl || c.imagine || c.poza || '').trim(),
            }))
            .filter((c) => c.id > 0 && c.nume);
          setCentre(mapped);
        }
      })
      .catch(() => {})
      .finally(() => clearTimeout(timeoutId));

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  const currentTotalAmount =
    selectedAmount === 'custom'
      ? parseFloat(customAmount) > 0
        ? parseFloat(customAmount)
        : 0
      : selectedAmount;

  const netopiaFee =
    currentTotalAmount > 0
      ? Math.round((currentTotalAmount * 0.0119 + 0.3) * 100) / 100
      : 0;
  const platformFee =
    currentTotalAmount > 0
      ? Math.round(currentTotalAmount * 0.03 * 100) / 100
      : 0;
  const shelterAmount =
    currentTotalAmount > 0
      ? Math.max(0, Math.round((currentTotalAmount - netopiaFee - platformFee) * 100) / 100)
      : 0;

  const shelterPct =
    currentTotalAmount > 0
      ? ((shelterAmount / currentTotalAmount) * 100).toFixed(1)
      : '95.2';

  const shelterVal = shelterAmount.toFixed(2);
  const platformVal = platformFee.toFixed(2);
  const feeVal = netopiaFee.toFixed(2);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleVolSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!volData.gdpr) {
      alert(t.volGdprAlert);
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/voluntariat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          numeComplet: volData.nume.trim(),
          telefon: volData.telefon.trim(),
          email: volData.email.trim(),
          judet: volData.judet.trim(),
          activitateDorita: volData.activitate,
          disponibilitate: volData.disponibilitate,
          despreTine: volData.despreTine.trim(),
          acordGdpr: volData.gdpr,
        }),
      });

      if (response.ok) {
        setVolSubmitted(true);
      } else {
        alert('A apărut o eroare la salvarea datelor pe server.');
      }
    } catch (error) {
      console.error('Eroare conexiune backend:', error);
      alert('Nu s-a putut conecta la server. Verifică dacă backend-ul este pornit.');
    }
  };

  const handleDonSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalAmount =
      selectedAmount === 'custom' ? parseFloat(customAmount) : selectedAmount;
    if (!finalAmount || isNaN(finalAmount) || finalAmount <= 0) {
      alert(t.donAmountAlert);
      return;
    }

    const idCentruSelectat = Number(donData.adapost);
    const shelterMatch = centre.find((c) => c.id === idCentruSelectat);
    if (!donData.adapost || !shelterMatch) {
      alert(
        lang === 'en'
          ? 'Please choose a shelter before continuing.'
          : 'Trebuie să alegi un adăpost înainte de a continua.'
      );
      return;
    }

    navigate('/plata-donatie', {
      state: {
        amount: finalAmount,
        isRecurring,
        donorName: donData.nume.trim(),
        donorEmail: donData.email.trim(),
        shelterId: idCentruSelectat,
        shelterName: shelterMatch.nume,
        shelterImage: shelterMatch.imagine || '',
        rawAdapostValue: donData.adapost,
      },
    });
  };

  const partners = [
    {
      initials: t.partner1Initials,
      name: t.partner1Name,
      category: t.partner1Category,
      desc: t.partner1Desc,
    },
    {
      initials: t.partner2Initials,
      name: t.partner2Name,
      category: t.partner2Category,
      desc: t.partner2Desc,
    },
    {
      initials: t.partner3Initials,
      name: t.partner3Name,
      category: t.partner3Category,
      desc: t.partner3Desc,
    },
    {
      initials: t.partner4Initials,
      name: t.partner4Name,
      category: t.partner4Category,
      desc: t.partner4Desc,
    },
    {
      initials: t.partner5Initials,
      name: t.partner5Name,
      category: t.partner5Category,
      desc: t.partner5Desc,
    },
    {
      initials: t.partner6Initials,
      name: t.partner6Name,
      category: t.partner6Category,
      desc: t.partner6Desc,
    },
  ];

  const mainSponsors = [
    { name: t.sponsor1Name, label: t.sponsorPrincipalLabel },
    { name: t.sponsor2Name, label: t.sponsorPrincipalLabel },
  ];

  const regularSponsors = [
    { name: t.sponsor3Name, label: t.sponsorRegularLabel },
    { name: t.sponsor4Name, label: t.sponsorRegularLabel },
    { name: t.sponsor5Name, label: t.sponsorRegularLabel },
    { name: t.sponsor6Name, label: t.sponsorRegularLabel },
  ];

  const renderCard = (
    partner: {
      id: string;
      initials: string;
      name: string;
      category: string;
      desc: string;
      logoUrl: string;
      websiteUrl: string;
    },
    isPhoto = false
  ) => (
    <article key={partner.id} className="colab-partner-card">
      <div className="colab-partner-header">
        {partner.logoUrl && !failedLogos[partner.id] ? (
          <div
            className={`colab-partner-badge colab-partner-badge--img ${
              isPhoto ? 'colab-partner-badge--photo' : ''
            }`}
          >
            <img
              src={partner.logoUrl}
              alt={partner.name}
              className="colab-partner-logo"
              onError={() =>
                setFailedLogos((prev) => ({ ...prev, [partner.id]: true }))
              }
            />
          </div>
        ) : (
          <div className="colab-partner-badge">{partner.initials}</div>
        )}
        <div className="colab-partner-info">
          <h3 className="colab-partner-name">{partner.name}</h3>
          <span className="colab-partner-category">{partner.category}</span>
        </div>
      </div>
      <p className="colab-partner-desc">{partner.desc}</p>
      {partner.websiteUrl && (
        <a
          href={partner.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="colab-partner-link"
        >
          {lang === 'en' ? 'Visit website →' : 'Vezi site →'}
        </a>
      )}
    </article>
  );

  return (
    <div className="colaborari-page">
      <main className="colaborari-container">
        <section className="colab-hero">
          <div className="colab-hero-left">
            <span className="colab-hero-tag">{t.heroTag}</span>
            <h1 className="colab-hero-title">
              {t.heroTitleLine1}
              <br />
              {t.heroTitleLine2}
            </h1>
            <p className="colab-hero-desc">{t.heroDesc}</p>
            <div className="colab-hero-cta-group">
              <button
                type="button"
                className="colab-btn-primary"
                onClick={() => {
                  setVolData((prev) => ({ ...prev, activitate: prev.activitate || 'voluntar' }));
                  scrollToSection('formular-voluntar');
                }}
              >
                {t.btnVolunteer}
              </button>
              <button
                type="button"
                className="colab-btn-secondary"
                onClick={() => scrollToSection('formular-doneaza')}
              >
                {t.btnDonate}
              </button>
            </div>
          </div>

          <div className="colab-stats-card">
            <div className="colab-stat-row">
              <span className="colab-stat-number">{stats.partners}</span>
              <span className="colab-stat-label">{t.statPartnersLabel}</span>
            </div>
            <div className="colab-stat-divider"></div>
            <div className="colab-stat-row">
              <span className="colab-stat-number">{stats.sponsors}</span>
              <span className="colab-stat-label">{t.statSponsorsLabel}</span>
            </div>
            <div className="colab-stat-divider"></div>
            <div className="colab-stat-row">
              <span className="colab-stat-number">{stats.volunteers}</span>
              <span className="colab-stat-label">{t.statVolunteersLabel}</span>
            </div>
          </div>
        </section>

        <section className="colab-section">
          <h2 className="colab-section-title">{t.partnersTitle}</h2>
          <p className="colab-section-desc">{t.partnersDesc}</p>

          <div className="colab-partners-grid">
            {(shelterPartners.length > 0
              ? shelterPartners.map((item) => ({
                  id: item.id,
                  initials: getInitials(item.nume),
                  name: item.nume,
                  category: formatEntityType(item.tipEntitate, lang),
                  desc: item.descriereScurta,
                  logoUrl: item.logoUrl || '',
                  websiteUrl: item.websiteUrl || '',
                }))
              : partners.map((p, i) => ({
                  id: `fallback-${i}`,
                  ...p,
                  logoUrl: '',
                  websiteUrl: '',
                }))
            ).map((item) => renderCard(item, true))}
          </div>
        </section>

        <section className="colab-section">
          <h2 className="colab-section-title">{t.sponsorsTitle}</h2>
          <p className="colab-section-desc">{t.sponsorsDesc}</p>

          {brandSponsors.length > 0 ? (
            <div className="colab-partners-grid">
              {brandSponsors
                .map((item) => ({
                  id: item.id,
                  initials: getInitials(item.nume),
                  name: item.nume,
                  category: formatEntityType(item.tipEntitate, lang),
                  desc: item.descriereScurta,
                  logoUrl: item.logoUrl || '',
                  websiteUrl: item.websiteUrl || '',
                }))
                .map((item) => renderCard(item, false))}
            </div>
          ) : (
            <>
              <h3 className="colab-sponsors-group-title">{t.sponsorsMainTitle}</h3>
              <div className="colab-sponsors-main-grid">
                {mainSponsors.map((sponsor, index) => (
                  <div key={index} className="colab-sponsor-card">
                    <div className="colab-sponsor-logo-box main">LOGO</div>
                    <h4 className="colab-sponsor-name">{sponsor.name}</h4>
                    <p className="colab-sponsor-label">{sponsor.label}</p>
                  </div>
                ))}
              </div>

              <h3 className="colab-sponsors-group-title">{t.sponsorsRegularTitle}</h3>
              <div className="colab-sponsors-regular-grid">
                {regularSponsors.map((sponsor, index) => (
                  <div key={index} className="colab-sponsor-card">
                    <div className="colab-sponsor-logo-box regular">LOGO</div>
                    <h4 className="colab-sponsor-name">{sponsor.name}</h4>
                    <p className="colab-sponsor-label">{sponsor.label}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="colab-section" id="sectiune-implicare">
          <h2 className="colab-section-title">{t.getInvolvedTitle}</h2>
          <p className="colab-section-desc">{t.getInvolvedDesc}</p>

          <div className="colab-forms-grid">
            <div className="colab-form-card" id="formular-voluntar">
              <h3 className="colab-form-title">{t.volFormTitle}</h3>
              <p className="colab-form-subtitle">{t.volFormDesc}</p>

              {volSubmitted ? (
                <div className="colab-success-alert">
                  {t.volSuccessMessage}
                </div>
              ) : (
                <form onSubmit={handleVolSubmit}>
                  <div className="colab-form-row-2col">
                    <div className="colab-form-group">
                      <label className="colab-form-label" htmlFor="vol-nume">
                        {t.labelFullName}
                      </label>
                      <input
                        id="vol-nume"
                        type="text"
                        maxLength={100}
                        className="colab-input"
                        placeholder={t.placeholderFullName}
                        value={volData.nume}
                        onChange={(e) =>
                          setVolData({
                            ...volData,
                            nume: sanitizePersonName(e.target.value),
                          })
                        }
                        required
                      />
                    </div>
                    <div className="colab-form-group">
                      <label className="colab-form-label" htmlFor="vol-telefon">
                        {t.labelPhone}
                      </label>
                      <input
                        id="vol-telefon"
                        type="tel"
                        maxLength={20}
                        className="colab-input"
                        placeholder={t.placeholderPhone}
                        value={volData.telefon}
                        onChange={(e) =>
                          setVolData({
                            ...volData,
                            telefon: sanitizePhone(e.target.value),
                          })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="colab-form-row-2col">
                    <div className="colab-form-group">
                      <label className="colab-form-label" htmlFor="vol-email">
                        {t.labelEmail}
                      </label>
                      <input
                        id="vol-email"
                        type="email"
                        maxLength={120}
                        className="colab-input"
                        placeholder={t.placeholderEmail}
                        value={volData.email}
                        onChange={(e) =>
                          setVolData({
                            ...volData,
                            email: sanitizeEmail(e.target.value),
                          })
                        }
                        required
                      />
                    </div>

                    <div className="colab-form-group">
                      <label className="colab-form-label" htmlFor="vol-judet">
                        {lang === 'en' ? 'County' : 'Județ'}
                      </label>
                      <select
                        id="vol-judet"
                        className="colab-select"
                        value={volData.judet}
                        onChange={(e) =>
                          setVolData({
                            ...volData,
                            judet: e.target.value,
                          })
                        }
                        required
                      >
                        <option value="" disabled>
                          {lang === 'en' ? 'Select a county' : 'Alege județul'}
                        </option>
                        {ROMANIA_COUNTIES.map((county) => (
                          <option key={county} value={county}>
                            {county}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="colab-form-group">
                    <label className="colab-form-label" htmlFor="vol-activitate">
                      {t.labelHelpWith}
                    </label>
                    <select
                      id="vol-activitate"
                      className="colab-select"
                      value={volData.activitate}
                      onChange={(e) => setVolData({ ...volData, activitate: e.target.value })}
                      required
                    >
                      <option value="" disabled>
                        {t.chooseActivity}
                      </option>
                      <option value="voluntar">{t.activityVolunteer}</option>
                      <option value="sponsor">{t.activitySponsor}</option>
                      <option value="promovare">{t.activityPromotion}</option>
                      <option value="ingrijire">{t.activityShelterCare}</option>
                      <option value="transport">{t.activityTransport}</option>
                      <option value="evenimente">{t.activityEvents}</option>
                      <option value="altceva">{t.activityOther}</option>
                    </select>
                  </div>

                  <div className="colab-form-group">
                    <label className="colab-form-label" htmlFor="vol-disponibilitate">
                      {t.labelAvailability}
                    </label>
                    <select
                      id="vol-disponibilitate"
                      className="colab-select"
                      value={volData.disponibilitate}
                      onChange={(e) => setVolData({ ...volData, disponibilitate: e.target.value })}
                      required
                    >
                      <option value="" disabled>
                        {t.chooseAvailability}
                      </option>
                      <option value="weekend">{t.availWeekend}</option>
                      <option value="weekdays">{t.availWeekdays}</option>
                      <option value="flexibil">{t.availFlexible}</option>
                      <option value="peste5ore">{t.availMore}</option>
                    </select>
                  </div>

                  <div className="colab-form-group">
                    <label className="colab-form-label" htmlFor="vol-despre">
                      {t.labelAboutYou}
                    </label>
                    <textarea
                      id="vol-despre"
                      maxLength={1500}
                      className="colab-textarea"
                      placeholder={t.placeholderAboutYou}
                      value={volData.despreTine}
                      onChange={(e) =>
                        setVolData({
                          ...volData,
                          despreTine: stripEmojis(e.target.value),
                        })
                      }
                      rows={3}
                    />
                  </div>

                  <label className="colab-checkbox-group">
                    <input
                      type="checkbox"
                      className="colab-checkbox"
                      checked={volData.gdpr}
                      onChange={(e) => setVolData({ ...volData, gdpr: e.target.checked })}
                      required
                    />
                    <span className="colab-checkbox-text">
                      {t.gdprAgreementVol.includes('Politicii de confidențialitate') ? (
                        <>
                          Sunt de acord cu prelucrarea datelor conform{' '}
                          <Link to="/politica-confidentialitate">Politicii de confidențialitate</Link>.
                        </>
                      ) : t.gdprAgreementVol.includes('Privacy Policy') ? (
                        <>
                          I agree to the processing of personal data according to the{' '}
                          <Link to="/politica-confidentialitate">Privacy Policy</Link>.
                        </>
                      ) : (
                        t.gdprAgreementVol
                      )}
                    </span>
                  </label>

                  <button type="submit" className="colab-btn-submit-vol">
                    {t.btnSubmitVol}
                  </button>
                </form>
              )}
            </div>

            <div className="colab-form-card" id="formular-doneaza">
              <h3 className="colab-form-title">{t.donFormTitle}</h3>
              <p className="colab-form-subtitle">{t.donFormDesc}</p>

              <form onSubmit={handleDonSubmit}>
                <label className="colab-form-label">{t.donLabelAmount}</label>
                <div className="colab-chips-group">
                  <button
                    type="button"
                    className={`colab-chip ${selectedAmount === 20 ? 'active' : ''}`}
                    onClick={() => setSelectedAmount(20)}
                  >
                    {t.donChip20}
                  </button>
                  <button
                    type="button"
                    className={`colab-chip ${selectedAmount === 50 ? 'active' : ''}`}
                    onClick={() => setSelectedAmount(50)}
                  >
                    {t.donChip50}
                  </button>
                  <button
                    type="button"
                    className={`colab-chip ${selectedAmount === 100 ? 'active' : ''}`}
                    onClick={() => setSelectedAmount(100)}
                  >
                    {t.donChip100}
                  </button>
                  <button
                    type="button"
                    className={`colab-chip ${selectedAmount === 'custom' ? 'active' : ''}`}
                    onClick={() => setSelectedAmount('custom')}
                  >
                    {t.donChipCustom}
                  </button>
                </div>

                {selectedAmount === 'custom' && (
                  <div className="colab-form-group colab-custom-amount-input">
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      className="colab-input"
                      placeholder={t.donCustomAmountPlaceholder}
                      value={customAmount}
                      onChange={(e) =>
                        setCustomAmount(sanitizeDecimalNumber(e.target.value))
                      }
                      autoFocus
                      required
                    />
                  </div>
                )}

                <label className="colab-checkbox-group" style={{ margin: '12px 0 12px 0' }}>
                  <input
                    type="checkbox"
                    className="colab-checkbox"
                    checked={isRecurring}
                    onChange={(e) => setIsRecurring(e.target.checked)}
                  />
                  <span className="colab-checkbox-text">{t.donRecurringCheckbox}</span>
                </label>

                <div className="colab-transparency-box">
                  <div className="colab-transparency-header">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="colab-transparency-icon">
                      <circle cx="12" cy="12" r="10"></circle>
                      <line x1="12" y1="16" x2="12" y2="12"></line>
                      <line x1="12" y1="8" x2="12.01" y2="8"></line>
                    </svg>
                    <span>
                      {t.donTransparencyTitle}{' '}
                      {currentTotalAmount > 0 && <strong className="colab-transparency-total">({currentTotalAmount} RON)</strong>}
                    </span>
                  </div>
                  <div className="colab-transparency-pills">
                    <div className="colab-transparency-pill shelter">
                      <span className="colab-pill-pct">{currentTotalAmount > 0 ? `${shelterPct}%` : '~95%'}</span>
                      <span className="colab-pill-label">{t.donTransparencyShelters}:</span>
                      <span className="colab-pill-amount">{currentTotalAmount > 0 ? `${shelterVal} RON` : ''}</span>
                    </div>
                    <div className="colab-transparency-pill platform">
                      <span className="colab-pill-pct">3%</span>
                      <span className="colab-pill-label">{t.donTransparencyPlatform}:</span>
                      <span className="colab-pill-amount">{currentTotalAmount > 0 ? `${platformVal} RON` : ''}</span>
                    </div>
                    <div className="colab-transparency-pill fee">
                      <span className="colab-pill-pct">{t.donTransparencyNetopiaFormula}</span>
                      <span className="colab-pill-label">Netopia:</span>
                      <span className="colab-pill-amount">{currentTotalAmount > 0 ? `${feeVal} RON` : ''}</span>
                    </div>
                  </div>
                  <p className="colab-transparency-desc">
                    {currentTotalAmount > 0 ? (
                      lang === 'ro' ? (
                        <>
                          Din suma de <strong>{currentTotalAmount} RON</strong>: <strong>{shelterVal} RON</strong> ({shelterPct}%) ajung direct la adăposturi pentru hrana și îngrijirea animalelor, <strong>{platformVal} RON</strong> (3%) susțin mentenanța platformei, iar <strong>{feeVal} RON</strong> acoperă tariful Netopia Payments (1.19% + 0.3 lei/tranzacție).
                        </>
                      ) : (
                        <>
                          From your donation of <strong>{currentTotalAmount} RON</strong>: <strong>{shelterVal} RON</strong> ({shelterPct}%) goes directly to shelters for animal care and food, <strong>{platformVal} RON</strong> (3%) supports platform operations, and <strong>{feeVal} RON</strong> covers the Netopia Payments fee (1.19% + 0.3 RON/transaction).
                        </>
                      )
                    ) : (
                      t.donTransparencyDesc
                    )}
                  </p>
                </div>

                <div className="colab-form-row-2col">
                  <div className="colab-form-group">
                    <label className="colab-form-label" htmlFor="don-nume">
                      {t.labelFullName}
                    </label>
                    <input
                      id="don-nume"
                      type="text"
                      maxLength={100}
                      className="colab-input"
                      placeholder={t.placeholderFullName}
                      value={donData.nume}
                      onChange={(e) =>
                        setDonData({
                          ...donData,
                          nume: sanitizePersonName(e.target.value),
                        })
                      }
                      required
                    />
                  </div>
                  <div className="colab-form-group">
                    <label className="colab-form-label" htmlFor="don-email">
                      {t.labelEmail}
                    </label>
                    <input
                      id="don-email"
                      type="email"
                      maxLength={120}
                      className="colab-input"
                      placeholder={t.placeholderEmail}
                      value={donData.email}
                      onChange={(e) =>
                        setDonData({
                          ...donData,
                          email: sanitizeEmail(e.target.value),
                        })
                      }
                      required
                    />
                  </div>
                </div>

                <div className="colab-form-group">
                  <label className="colab-form-label" htmlFor="don-adapost">
                    {t.donLabelShelter}
                  </label>
                  <select
                    id="don-adapost"
                    className="colab-select"
                    value={donData.adapost}
                    onChange={(e) => setDonData({ ...donData, adapost: e.target.value })}
                    required
                  >
                    <option value="" disabled>
                      {lang === 'en' ? 'Choose a shelter' : 'Alege'}
                    </option>
                    {centre.map((centru) => (
                      <option key={centru.id} value={String(centru.id)}>
                        {centru.nume}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="colab-security-note">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                  </svg>
                  <span>{t.donSecurityNote}</span>
                </div>

                <button type="submit" className="colab-btn-submit-don">
                  {t.btnSubmitDon}
                </button>
              </form>
            </div>
          </div>
        </section>

        <section className="colab-bottom-banner">
          <h2 className="colab-banner-title">
            {t.bannerTitlePrefix}
            <span className="colab-banner-highlight">{t.bannerTitleHighlight}</span>
            {t.bannerTitleSuffix}
          </h2>
          <button
            type="button"
            className="colab-btn-banner"
            onClick={() => {
              setVolData((prev) => ({ ...prev, activitate: prev.activitate || 'sponsor' }));
              scrollToSection('formular-voluntar');
              const input = document.getElementById('vol-nume');
              if (input) input.focus();
            }}
          >
            {t.btnContactUs}
          </button>
        </section>
      </main>

      <Footer />
      <FloatingBtn />
    </div>
  );
}