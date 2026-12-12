import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimalCard } from '../../components/AnimalCard';
import FloatingBtn from '../../components/floating-btn';
import logo from '../../assets/logo.png';
import { API_BASE_URL } from '../../config';
import { CSRF_HEADER, useAuthSession, type SessionUser } from '../../useAuthSession';
import { useLanguage } from '../../useLanguage';
import { CenterAnimalForm, CenterProfileForm } from './CenterForms';
import {
  animalStatuses, centerPath, centerSections, centerStorageKey, dateKey, formatDate, getVisitHours, readCenter, timeInMinutes,
  type CenterAnimal, type CenterData, type CenterRequest, type Translate,
} from './centerData';
import { fetchCenterCatalog, type CenterCatalog } from './centerCatalog';
import './CenterPortal.css';
import CentruDateNoi from './CentruDateNoi';
import CentruDateVechi from './CentruDateVechi';
import { CenterRequests, CenterCalendar, CenterDonations, CenterReports, type ConfirmAction } from './CenterActivity';

export default function CenterPortal() {
  const { user, isCheckingSession } = useAuthSession();
  const { lang } = useLanguage();
  if (isCheckingSession && !user) return <p className="center-loading" role="status">{lang === 'ro' ? 'Se verifică sesiunea…' : 'Checking your session…'}</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'shelter') return <Navigate to="/panoul-meu" replace />;
  return <CenterAccount key={user.email} user={user} />;
}

function CenterAccount({ user }: { user: SessionUser }) {
  const { lang } = useLanguage();
  const [catalog, setCatalog] = useState<CenterCatalog>();
  const [catalogFailed, setCatalogFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort('timeout'), 3500);
    void fetchCenterCatalog(user, controller.signal).then((catalog) => {
      if (!controller.signal.aborted) setCatalog(catalog);
    }).catch(() => {
      if (controller.signal.aborted && controller.signal.reason !== 'timeout') return;
      setCatalog({ isNewShelter: true, animals: [] });
      setCatalogFailed(true);
    }).finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [user]);
  if (!catalog) return <p className="center-loading" role="status">{lang === 'ro' ? 'Se încarcă datele centrului…' : 'Loading center details…'}</p>;
  return <CenterWorkspace user={user} catalog={catalog} catalogFailed={catalogFailed} />;
}

function CenterDialog({ title, closeLabel, onClose, children, wide = false, suspendModal = false }: {
  title: string; closeLabel: string; onClose: () => void; children: ReactNode; wide?: boolean; suspendModal?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (suspendModal) {
      if (dialog.open) dialog.close();
      dialog.show();
    } else {
      if (dialog.open) dialog.close();
      dialog.showModal();
    }
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [suspendModal]);

  return (
    <dialog
      ref={ref}
      className={[
        wide ? 'center-dialog center-dialog-wide' : 'center-dialog',
        suspendModal ? 'center-dialog-suspended' : '',
      ].filter(Boolean).join(' ')}
      aria-labelledby="center-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (suspendModal || document.body.dataset.pickingFiles === '1') return;
        onClose();
      }}
    >
      <div className="center-inline center-between center-dialog-head">
        <h2 id="center-dialog-title">{title}</h2>
        <button type="button" className="center-dialog-close" aria-label={closeLabel} onClick={onClose}>×</button>
      </div>
      {children}
    </dialog>
  );
}

function CenterWorkspace({ user, catalog, catalogFailed }: { user: SessionUser; catalog: CenterCatalog; catalogFailed: boolean }) {
  const { lang, changeLanguage } = useLanguage();
  const t: Translate = (ro, en) => lang === 'ro' ? ro : en;
  const locale = lang === 'ro' ? 'ro-RO' : 'en-GB';
  const [savedData, setSavedData] = useState(() => readCenter(user, catalog.profile));
  const [isNewShelter, setIsNewShelter] = useState(catalog.isNewShelter);
  const localIds = new Set(savedData.animals.map((animal) => animal.id));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const data = { ...savedData, animals: [
    ...savedData.animals, ...catalog.animals.filter((animal) => !localIds.has(animal.id)),
  ] };
  const [message, setMessage] = useState<{ ok: boolean; ro: string; en: string }>();
  const [loggingOut, setLoggingOut] = useState(false);
  const [confirmation, setConfirmation] = useState<{ title: string; detail: string; action: () => boolean }>();
  const [rejecting, setRejecting] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const confirm: ConfirmAction = (title, detail, action) => setConfirmation({ title, detail, action });
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { csrfToken, refreshSession } = useAuthSession();
  const slug = location.pathname.slice(centerPath.length).replace(/^\/|\/$/g, '') || 'panou';
  const route = centerSections.find(([key]) => key === slug);
  const centerName =
    data.profile.name ||
    catalog.profile?.name ||
    user.shelterName ||
    t('Cont centru', 'Center account');
  const accountMenu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    const hash = location.hash.slice(1);
    if (hash) {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    }
    if (accountMenu.current) accountMenu.current.open = false;
  }, [location.pathname, location.search, location.hash]);

  const update = (next: CenterData) => {
    try {
      const latest = readCenter(user, catalog.profile);
      if (JSON.stringify(latest) !== JSON.stringify(savedData)) {
        setSavedData(latest);
        setMessage({ ok: false, ro: 'Datele au fost actualizate în altă filă. Verifică schimbările și încearcă din nou.', en: 'Data changed in another tab. Review the changes and try again.' });
        return false;
      }
      const local = { ...next, animals: next.animals.filter((animal) => !catalog.animals.includes(animal)) };
      localStorage.setItem(centerStorageKey(user.email), JSON.stringify(local));
      setSavedData(local);
      setMessage({ ok: true, ro: 'Salvat în acest browser.', en: 'Saved in this browser.' });
      return true;
    } catch {
      setMessage({ ok: false, ro: 'Salvarea a eșuat. Verifică spațiul disponibil în browser.', en: 'Saving failed. Check your browser storage.' });
      return false;
    }
  };

  async function logout() {
    setLoggingOut(true);
    try {
      const result = await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST', credentials: 'include',
        headers: csrfToken ? { [CSRF_HEADER]: csrfToken } : {},
      });
      if (!result.ok && result.status !== 401) throw new Error();
      try { localStorage.removeItem('fureverhome_auth_user_cache'); } catch { /* storage disabled */ }
      await refreshSession();
      navigate('/', { replace: true });
    } catch {
      setMessage({ ok: false, ro: 'Deconectarea a eșuat. Încearcă din nou.', en: 'Sign-out failed. Try again.' });
    } finally {
      setLoggingOut(false);
    }
  }

  const close = () => {
    setRejecting(false);
    setPreviewOpen(false);
    setParams({}, { replace: true });
  };
  const startEditing = params.get('editeaza') === 'da';
  const edit = params.get('edit');
  const defaultDistance = params.get('distanta') === 'da';
  const animal = slug === 'animale' ? data.animals.find((entry) => entry.id === edit) : undefined;
  const request = data.requests.find((entry) => entry.id === params.get('cerere'));
  const donationAnimal = slug === 'donatii' ? data.animals.find((entry) => entry.id === params.get('noutate')) : undefined;

  function review(entry: CenterRequest, approved: boolean) {
    const hours = getVisitHours(data, entry.date);
    const duration = hours?.duration ?? data.schedule.duration;
    const start = timeInMinutes(entry.time);
    const visits = data.requests.filter((other) => other.visitStatus === 'confirmed' && other.date === entry.date);
    const hasConfirmedSlot = visits.some((other) => {
      const otherStart = timeInMinutes(other.time);
      return start < otherStart + (other.visitDuration ?? duration) && otherStart < start + duration;
    });
    const outOfSchedule = !hours || start < timeInMinutes(hours.start)
      || start + duration > timeInMinutes(hours.end) || visits.length >= hours.limit;
    const adopted = data.animals.some((entryAnimal) => entryAnimal.id === entry.animalId && entryAnimal.status === 'adopted');
    if (approved && (!entry.date || !Number.isFinite(start) || entry.date < dateKey(new Date()) ||
      data.blockedDays.includes(entry.date) || hasConfirmedSlot || outOfSchedule || adopted)) {
      setMessage({ ok: false, ro: 'Intervalul sau animalul nu mai este disponibil.', en: 'The time slot or animal is no longer available.' });
      return;
    }
    const next: CenterData = {
      ...data,
      requests: data.requests.map((item) => item.id === entry.id
        ? { ...item, status: approved ? 'approved' : 'rejected', reviewedOn: dateKey(new Date()),
          visitStatus: approved ? 'confirmed' : undefined, visitDuration: approved ? duration : undefined } : item),
      animals: data.animals.map((entryAnimal) => approved && entryAnimal.id === entry.animalId
        ? { ...entryAnimal, status: 'reserved' } : entryAnimal),
    };
    if (update(next)) close();
  }

  function changeAnimalStatus(animal: CenterAnimal, status: CenterAnimal['status']) {
    const activeVisits = data.requests.some((item) => item.animalId === animal.id && item.visitStatus === 'confirmed');
    if (activeVisits && status !== 'reserved') {
      setMessage({ ok: false, ro: 'Gestionează vizitele confirmate din Calendar înainte de a schimba starea animalului.', en: 'Manage confirmed visits in Calendar before changing the animal’s status.' });
      return;
    }
    const saveStatus = () => update({
      ...data,
      animals: data.animals.map((entry) => entry.id === animal.id ? {
        ...entry, status, adoptedOn: status === 'adopted' ? entry.adoptedOn ?? dateKey(new Date()) : undefined,
      } : entry),
    });
    if (status === 'adopted') confirm(t('Marchezi animalul ca adoptat?', 'Mark this animal as adopted?'), animal.name, saveStatus);
    else saveStatus();
  }

  if (!route) return <Navigate to={centerPath} replace />;
  const sectionProps = { t, data, locale };
  const dialogProps = { closeLabel: t('Închide', 'Close'), onClose: close };
  const openRequest = (id: string) => {
    setRejecting(false);
    setParams({ cerere: id });
  };
  return (
    <div className="center-shell">
      <header className="center-header site-header">
        <div className="center-header-inner">
          <Link to={centerPath} className="center-brand logo-container">
            <img src={logo} alt="" />
            <span className="logo-text">
              <span className="logo-dark">FUREVER</span>
              <span className="logo-gold">HOME</span>
            </span>
          </Link>

          <nav className="center-desktop-nav" aria-label={t('Navigare centru', 'Center navigation')}>
            {centerSections.slice(0, -1).map(([key, ro, en]) => (
              <NavLink className="nav-item" key={key} end to={key === 'panou' ? centerPath : `${centerPath}/${key}`}>
                {t(ro, en)}
              </NavLink>
            ))}
          </nav>

          <div className="center-header-actions">
            <details className="center-account center-desktop-only" ref={accountMenu}>
              <summary className="btn-user-pill">
                {data.profile.logo && <img src={data.profile.logo} alt="" />}
                {centerName}
              </summary>
              <div className="user-dropdown-menu">
                <Link
                  to={centerPath + '/setari'}
                  onClick={() => {
                    if (accountMenu.current) accountMenu.current.open = false;
                  }}
                >
                  {t('Setările centrului', 'Center settings')}
                </Link>
                <button
                  type="button"
                  className="center-logout-danger"
                  disabled={loggingOut}
                  onClick={logout}
                >
                  {t('Deconectare', 'Sign out')}
                </button>
              </div>
            </details>

            <div className="lang-toggle" role="group" aria-label={t('Limba site-ului', 'Site language')}>
              <button
                type="button"
                aria-label="Română"
                className={lang === 'ro' ? 'lang-btn active' : 'lang-btn'}
                aria-pressed={lang === 'ro'}
                onClick={() => changeLanguage('ro')}
              >
                RO
              </button>
              <button
                type="button"
                aria-label="English"
                className={lang === 'en' ? 'lang-btn active' : 'lang-btn'}
                aria-pressed={lang === 'en'}
                onClick={() => changeLanguage('en')}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              className={mobileMenuOpen ? 'center-hamburger open' : 'center-hamburger'}
              aria-label={mobileMenuOpen ? t('Închide meniul', 'Close menu') : t('Deschide meniul', 'Open menu')}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <>
            <div className="center-mobile-backdrop" onClick={() => setMobileMenuOpen(false)} />
            <div className="center-mobile-drawer" role="dialog" aria-label={t('Meniu mobil centru', 'Center mobile menu')}>
              <nav className="center-mobile-nav" aria-label={t('Navigare mobilă centru', 'Center mobile navigation')}>
                {centerSections.slice(0, -1).map(([key, ro, en]) => (
                  <NavLink
                    key={key}
                    end
                    className="center-mobile-link"
                    to={key === 'panou' ? centerPath : `${centerPath}/${key}`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    {t(ro, en)}
                  </NavLink>
                ))}
              </nav>

              <div className="center-mobile-divider" />

              <div className="center-mobile-secondary">
                <NavLink
                  className="center-mobile-link"
                  to={centerPath + '/setari'}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {t('Setările centrului', 'Center settings')} · {centerName}
                </NavLink>
              </div>

              <button
                type="button"
                className="center-mobile-logout"
                disabled={loggingOut}
                onClick={() => {
                  setMobileMenuOpen(false);
                  void logout();
                }}
              >
                {t('Deconectare', 'Sign out')}
              </button>
            </div>
          </>
        )}
      </header>
      <main className="center-content center-stack">
        {catalogFailed && <p className="center-error" role="status">{t('Catalogul nu este disponibil momentan.', 'The catalog is temporarily unavailable.')}</p>}
        {message && <p className={message.ok ? 'center-success' : 'center-error'}
          role={message.ok ? 'status' : 'alert'}>{t(message.ro, message.en)}</p>}
        {slug === 'panou' && (isNewShelter
          ? <CentruDateNoi {...sectionProps} />
          : <CentruDateVechi {...sectionProps} onReview={openRequest} />
        )}
        {slug === 'cereri' && <CenterRequests {...sectionProps} onReview={openRequest} />}
        {slug === 'calendar' && <CenterCalendar key={String(startEditing)} {...sectionProps} update={update} confirm={confirm} startEditing={startEditing} />}
        {slug === 'animale' && <CenterAnimals t={t} data={data} onEdit={(id) => setParams({ edit: id })} onChangeStatus={changeAnimalStatus} />}
        {slug === 'donatii' && <CenterDonations {...sectionProps} onUpdate={(id) => setParams({ noutate: id })} />}
        {slug === 'rapoarte' && <CenterReports {...sectionProps} />}
        {slug === 'setari' && <>
          <div className="center-page-head">
            <div>
              <p className="center-page-kicker">{t('SETĂRI ȘI PROFIL', 'SETTINGS & PROFILE')}</p>
              <h1>{t('Profil centru și setări', 'Center profile and settings')}</h1>
              <p>{t('Datele organizației, informațiile de contact și detaliile bancare.', 'Organization details, contact information and bank details.')}</p>
            </div>
          </div>
          <CenterProfileForm key={`${startEditing}-${location.hash}`} t={t} profile={data.profile} startEditing={startEditing} onSave={(profile) => {
            if (!update({ ...data, profile })) return false;
            void (async () => {
              try {
                const res = await fetch(`${API_BASE_URL}/api/shelter/me`, {
                  method: 'POST',
                  credentials: 'include',
                  headers: {
                    'Content-Type': 'application/json',
                    ...(csrfToken ? { [CSRF_HEADER]: csrfToken } : {}),
                  },
                  body: JSON.stringify({
                    numeCentru: profile.name,
                    codTara: profile.prefix,
                    nrTelefon: profile.phone,
                    email: profile.email,
                    adresa: profile.address,
                    oras: profile.city,
                    judet: profile.county,
                    descriereRo: profile.description,
                    urlSiteOficial: profile.website,
                    urlPozaProfil: profile.logo,
                  }),
                });
                if (res.ok) setIsNewShelter(false);
              } catch {
                // fallback local
              }
            })();
            return true;
          }} />
        </>}
      </main>
      <footer className="center-footer"><span>FurEverHome · {t('Portal centru de adopție', 'Adoption center portal')}</span>
        {data.profile.county && <span>{data.profile.county}</span>}
      </footer>
      <FloatingBtn />
      {confirmation && <CenterDialog title={confirmation.title} closeLabel={t('Închide', 'Close')} onClose={() => setConfirmation(undefined)}>
        <p>{confirmation.detail}</p>
        <div className="center-inline center-dialog-actions">
          <button type="button" autoFocus onClick={() => setConfirmation(undefined)}>{t('Înapoi', 'Back')}</button>
          <button type="button" className="center-primary" onClick={() => {
            if (confirmation.action()) setConfirmation(undefined);
          }}>{t('Confirmă', 'Confirm')}</button>
        </div>
        {message && !message.ok && <p role="alert">{t(message.ro, message.en)}</p>}
      </CenterDialog>}
      {slug === 'animale' && (edit === 'nou' || animal) && <CenterDialog
        {...dialogProps}
        wide
        suspendModal={previewOpen}
        title={animal ? t('Editează animalul', 'Edit animal') : t('Adaugă animal nou', 'Add animal')}
      >
        <CenterAnimalForm
          key={`${edit}-${defaultDistance}`}
          t={t}
          animal={animal}
          defaultDistance={defaultDistance}
          centerName={centerName}
          onPreviewChange={setPreviewOpen}
          onSave={(saved) => {
            if (animal && saved.status !== animal.status && data.requests.some((item) => item.animalId === animal.id && item.visitStatus === 'confirmed')) {
              setMessage({ ok: false, ro: 'Gestionează mai întâi vizitele confirmate din Calendar.', en: 'Manage confirmed visits in Calendar first.' });
              return;
            }
            const animals = animal ? data.animals.map((item) => item.id === saved.id ? saved : item) : [...data.animals, saved];
            if (update({ ...data, animals })) close();
          }}
        />
        {message && !message.ok && <p role="alert">{t(message.ro, message.en)}</p>}
      </CenterDialog>}
      {request && (slug === 'panou' || slug === 'cereri') && <CenterDialog {...dialogProps} title={t('Chestionar de pre-adopție', 'Pre-adoption questionnaire')}>
        <p><strong>{request.applicant}</strong> · {request.animalName} · {formatDate(request.date, locale)} {request.time}</p>
        <dl className="center-answers">{request.answers.map(({ question, answer }, index) => <div key={index}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
        {request.status === 'pending' && (rejecting ? <div className="center-stack">
          <p>{t('Confirmi respingerea cererii de adopție?', 'Confirm rejection of this adoption request?')}</p>
          <div className="center-inline">
            <button type="button" onClick={() => setRejecting(false)}>{t('Înapoi', 'Back')}</button>
            <button type="button" className="center-primary" onClick={() => review(request, false)}>{t('Confirmă respingerea', 'Confirm rejection')}</button>
          </div>
        </div> : <div className="center-inline">
          <button type="button" className="center-primary" onClick={() => review(request, true)}>{t('Aprobă și confirmă vizita', 'Approve and confirm visit')}</button>
          <button type="button" onClick={() => setRejecting(true)}>{t('Respinge cererea', 'Reject request')}</button>
        </div>)}
        {message && !message.ok && <p role="alert">{t(message.ro, message.en)}</p>}
      </CenterDialog>}
      {donationAnimal && <CenterDialog {...dialogProps} title={t('Noutate pentru donatori', 'Donor update')}>
        <form className="center-stack" onSubmit={(event) => {
          event.preventDefault();
          const draft = String(new FormData(event.currentTarget).get('update') ?? '').trim();
          if (update({ ...data, donorUpdates: { ...data.donorUpdates, [donationAnimal.id]: draft } })) close();
        }}>
          <label>{donationAnimal.name}
            <textarea name="update" rows={6} maxLength={2000} defaultValue={data.donorUpdates[donationAnimal.id]} />
          </label>
          <button type="submit" className="center-primary">{t('Salvează ciorna', 'Save draft')}</button>
          {message && !message.ok && <p role="alert">{t(message.ro, message.en)}</p>}
        </form>
      </CenterDialog>}
    </div>
  );
}

function CenterAnimals({ t, data, onEdit, onChangeStatus }: {
  t: Translate; data: CenterData; onEdit: (id: string) => void;
  onChangeStatus: (animal: CenterAnimal, status: CenterAnimal['status']) => void;
}) {
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [query, setQuery] = useState('');

  const counts: Record<string, number> = {
    '': data.animals.length,
    available: data.animals.filter((a) => a.status === 'available').length,
    reserved: data.animals.filter((a) => a.status === 'reserved').length,
    adopted: data.animals.filter((a) => a.status === 'adopted').length,
  };

  const animals = data.animals.filter((animal) =>
    (!status || animal.status === status) &&
    (!type || animal.distance === (type === 'distance')) &&
    `${animal.name} ${animal.species} ${animal.breed ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  const hasFilters = Boolean(status || type || query.trim());

  function renderAnimal(animal: CenterAnimal) {
    const goal = animal.monthlyGoal;
    const date = dateKey(new Date()).slice(0, 7);
    const donated = data.donations.filter((entry) => entry.animalId === animal.id && entry.date.startsWith(date))
      .reduce((sum, entry) => sum + entry.amount, 0);
    const publicAmount = animal.fundingMonth === date ? animal.fundedAmount ?? 0 : 0;
    const fundingPercent = goal > 0 ? Math.min(100, Math.round(Math.max(donated, publicAmount) / goal * 100)) : 0;

    return (
      <div className="center-animal-item" key={animal.id}>
        <AnimalCard
          animal={{ ...animal, shelter: data.profile.name || t('Cont centru', 'Center account'), fundingPercent }}
          isDistanceMode={animal.distance}
          showFavorite={false}
          detailsLabel={t('Editează', 'Edit')}
          onViewDetails={() => onEdit(animal.id)}
        />
        <div className="center-animal-status-bar">
          <span className="center-status-label">{t('Stare', 'Status')}</span>
          <select
            className={`center-status-select status-${animal.status}`}
            value={animal.status}
            aria-label={t(`Starea animalului ${animal.name}`, `Status of ${animal.name}`)}
            onChange={(event) => onChangeStatus(animal, event.target.value as CenterAnimal['status'])}
          >
            {animalStatuses.map(([key, ro, en]) => (
              <option key={key} value={key}>{t(ro, en)}</option>
            ))}
          </select>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="center-page-head">
        <div>
          <p className="center-page-kicker">{t('CATALOGUL CENTRULUI', 'CENTER CATALOG')}</p>
          <div className="center-inline center-animals-title-row">
            <h1>{t('Administrare animale', 'Manage animals')}</h1>
            <span className="center-count-badge">
              {data.animals.length} {t('animale înregistrate', 'animals on file')}
            </span>
          </div>
          <p>{t('Gestionează profilurile animalelor, fotografiile și disponibilitatea acestora.', 'Manage animal profiles, photos and availability.')}</p>
        </div>

        <button type="button" className="center-pill-btn" onClick={() => onEdit('nou')}>
          + {t('Adaugă animal', 'Add animal')}
        </button>
      </div>

      <div className="center-animals-toolbar">
        <div className="center-filter-pills" role="group" aria-label={t('Filtrează după stare', 'Filter by status')}>
          {([['', 'Toate', 'All'], ...animalStatuses] as const).map(([key, ro, en]) => (
            <button
              type="button"
              key={key}
              className={status === key ? 'center-filter-pill active' : 'center-filter-pill'}
              aria-pressed={status === key}
              onClick={() => setStatus(key)}
            >
              <span>{t(ro, en)}</span>
              <span className="center-filter-count">{counts[key]}</span>
            </button>
          ))}
        </div>

        <div className="center-animals-controls">
          <select
            className="center-pill-select"
            value={type}
            onChange={(event) => setType(event.target.value)}
            aria-label={t('Tip adopție', 'Adoption type')}
          >
            <option value="">{t('Toate tipurile', 'All types')}</option>
            <option value="physical">{t('Adopție fizică', 'In-person adoption')}</option>
            <option value="distance">{t('Adopție la distanță', 'Distance adoption')}</option>
          </select>

          <label className="center-search-box">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('Caută nume sau specie...', 'Search by name or species...')}
              aria-label={t('Caută nume sau specie', 'Search by name or species')}
            />
          </label>
        </div>
      </div>

      {animals.length > 0 ? (
        <div className="center-animals">{animals.map(renderAnimal)}</div>
      ) : (
        <section className="center-warm-empty-card">
          <span className="center-warm-empty-tag">
            {data.animals.length === 0
              ? t('CATALOG GOL', 'EMPTY CATALOG')
              : t('NICIUN ANIMAL GĂSIT', 'NO ANIMALS FOUND')}
          </span>
          <h2>
            {data.animals.length === 0
              ? t('Nu ai adăugat încă niciun animal în catalog', 'You haven’t added any animals to the catalog yet')
              : t('Nu există animale pentru această selecție', 'No animals match this selection')}
          </h2>
          <p>
            {data.animals.length === 0
              ? t(
                  'Adaugă fotografii și completează profilul primului animal pentru a-l afișa adoptatorilor.',
                  'Add photos and complete your first animal profile to display it to adopters.'
                )
              : t(
                  'Încearcă să schimbi starea, tipul de adopție sau termenul de căutare pentru a vedea toate animalele.',
                  'Try changing the status, adoption type or search term to view all animals.'
                )}
          </p>
          <div className="center-inline">
            {hasFilters && (
              <button
                type="button"
                className="center-warm-link"
                onClick={() => { setStatus(''); setType(''); setQuery(''); }}
              >
                {t('Resetează filtrele', 'Reset filters')}
              </button>
            )}
            <button type="button" className="center-pill-btn" onClick={() => onEdit('nou')}>
              + {t('Adaugă animal', 'Add animal')}
            </button>
          </div>
        </section>
      )}
    </>
  );
}