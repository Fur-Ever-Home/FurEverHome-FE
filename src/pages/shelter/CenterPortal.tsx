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
  animalStatuses, centerPath, centerSections, dateKey, defaultProfile, emptyVisitCalendar, formatDate, readCenterActivity,
  type CenterAnimal, type CenterData, type CenterRequest, type CenterVisitCalendar, type Translate,
} from './centerData';
import { CenterAnimalError, changeCatalogAnimalStatus, fetchCenterCatalog, reorderCatalogAnimalPhotos,
  saveCatalogAnimal, saveCenterSettings, type CenterCatalog, type CenterSettingsUpdate } from './centerCatalog';
import { fetchVisitCalendar, saveVisitCalendar, type CalendarChange } from './centerVisitApi';
import { CenterAdoptionError, changeCenterAdoptionRequest, fetchCenterAdoptionRequests, toCenterRequest,
  type CenterAdoptionAction, type CenterAdoptionRequest } from './centerAdoptionApi';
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
  const [loadAttempt, setLoadAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort('timeout'), 15_000);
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
  }, [user, loadAttempt]);
  if (!catalog) return <p className="center-loading" role="status">{lang === 'ro' ? 'Se încarcă datele centrului…' : 'Loading center details…'}</p>;
  return <CenterWorkspace user={user} catalog={catalog} catalogFailed={catalogFailed} onRetry={() => {
    setCatalog(undefined);
    setCatalogFailed(false);
    setLoadAttempt((attempt) => attempt + 1);
  }} />;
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

function CenterWorkspace({ user, catalog, catalogFailed, onRetry }: {
  user: SessionUser; catalog: CenterCatalog; catalogFailed: boolean; onRetry: () => void;
}) {
  const { lang, changeLanguage } = useLanguage();
  const t: Translate = (ro, en) => lang === 'ro' ? ro : en;
  const locale = lang === 'ro' ? 'ro-RO' : 'en-GB';
  const [savedData] = useState(() => readCenterActivity(user.email));
  const [profile, setProfile] = useState(() => catalog.profile ?? defaultProfile(user));
  const [visitCalendar, setVisitCalendar] = useState<CenterVisitCalendar>();
  const [calendarLoadFailed, setCalendarLoadFailed] = useState(false);
  const [calendarAttempt, setCalendarAttempt] = useState(0);
  const [adoptions, setAdoptions] = useState<CenterAdoptionRequest[]>();
  const [adoptionLoadFailed, setAdoptionLoadFailed] = useState(false);
  const [adoptionLoadAttempt, setAdoptionLoadAttempt] = useState(0);
  const [savingAdoption, setSavingAdoption] = useState(false);
  const adoptionLoad = useRef<AbortController | null>(null);
  const [animals, setAnimals] = useState(catalog.animals);
  const [savingAnimal, setSavingAnimal] = useState(false);
  const catalogReload = useRef<AbortController | null>(null);
  const [isNewShelter, setIsNewShelter] = useState(catalog.isNewShelter);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const data: CenterData = { ...savedData, ...(visitCalendar ?? emptyVisitCalendar), profile,
    requests: (adoptions ?? []).map((request) => toCenterRequest(request, t)), animals,
  };
  const [message, setMessage] = useState<{ ok: boolean; ro: string; en: string }>();
  const [loggingOut, setLoggingOut] = useState(false);
  const [sendingUpdate, setSendingUpdate] = useState(false);
  const [confirmation, setConfirmation] = useState<{ title: string; detail: string; action: () => boolean | Promise<boolean> }>();
  const [confirming, setConfirming] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const confirm: ConfirmAction = (title, detail, action) => {
    setMessage(undefined);
    setConfirmation({ title, detail, action });
  };
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { csrfToken, refreshSession } = useAuthSession();
  const slug = location.pathname.slice(centerPath.length).replace(/^\/|\/$/g, '') || 'panou';
  const calendarReady = slug === 'calendar' && Boolean(visitCalendar);
  const route = centerSections.find(([key]) => key === slug);
  const centerName =
    data.profile.name ||
    user.shelterName ||
    t('Cont centru', 'Center account');
  const accountMenu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (slug !== 'animale') return;
    const controller = new AbortController();
    catalogReload.current = controller;
    void fetchCenterCatalog(user, AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]))
      .then((catalog) => { if (!controller.signal.aborted) setAnimals(catalog.animals); })
      .catch(() => {});
    return () => controller.abort();
  }, [slug, user]);

  useEffect(() => {
    const controller = new AbortController();
    adoptionLoad.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    void fetchCenterAdoptionRequests(signal).then((requests) => {
      if (!controller.signal.aborted) {
        setAdoptions(requests);
        setAdoptionLoadFailed(false);
      }
    }).catch(() => {
      if (!controller.signal.aborted) setAdoptionLoadFailed(true);
    });
    return () => controller.abort();
  }, [slug, adoptionLoadAttempt]);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    void fetchVisitCalendar(signal).then((calendar) => {
      if (!controller.signal.aborted) setVisitCalendar(calendar);
    }).catch(() => {
      if (!controller.signal.aborted) setCalendarLoadFailed(true);
    });
    return () => controller.abort();
  }, [calendarAttempt]);

  useEffect(() => {
    setMobileMenuOpen(false);
    const hash = location.hash.slice(1);
    if (hash) {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    }
    if (accountMenu.current) accountMenu.current.open = false;
  }, [location.pathname, location.search, location.hash, calendarReady]);

  async function saveProfile(update: CenterSettingsUpdate) {
    const saved = await saveCenterSettings(update, user, csrfToken);
    setProfile(saved);
    setIsNewShelter(false);
    return saved;
  }

  async function saveCalendar(change: CalendarChange) {
    setMessage(undefined);
    try {
      setVisitCalendar(await saveVisitCalendar(change, csrfToken));
      setIsNewShelter(false);
      setMessage({ ok: true, ro: 'Programul de vizite a fost actualizat.', en: 'Visiting hours were updated.' });
      return true;
    } catch {
      setMessage({ ok: false, ro: 'Programul nu a putut fi salvat. Încearcă din nou.', en: 'Could not save visiting hours. Try again.' });
      return false;
    }
  }

  async function logout() {
    setLoggingOut(true);
    try {
      const result = await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST', credentials: 'include',
        headers: csrfToken ? { [CSRF_HEADER]: csrfToken } : {},
      });
      if (!result.ok && result.status !== 401) throw new Error();
      try { localStorage.removeItem('fureverhome_auth_user_cache'); } catch {}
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

  async function changeAdoption(entry: CenterRequest, action: CenterAdoptionAction) {
    if (savingAdoption) return false;
    setSavingAdoption(true);
    setMessage(undefined);
    try {
      const updated = await changeCenterAdoptionRequest(entry.id, action, csrfToken);
      adoptionLoad.current?.abort();
      setAdoptions(updated);
      setAdoptionLoadFailed(false);
      const changed = updated.find((request) => String(request.id) === entry.id);
      if (changed) {
        const status = changed.animalStatus?.toLowerCase();
        const statusLocked = updated.some((request) => request.animalId === changed.animalId && request.date && request.time &&
          (request.status === 'approved' || request.status === 'in_review'));
        setAnimals((current) => current.map((animal) => animal.id === entry.animalId ? {
          ...animal, statusLocked, adoptedOn: changed.adoptedOn ?? undefined,
          status: status === 'adoptat' || status === 'adopted' ? 'adopted'
            : status === 'rezervat' || status === 'reserved' ? 'reserved' : 'available',
        } : animal));
      }
      setMessage({ ok: true, ro: 'Cererea de adopție a fost actualizată.', en: 'The adoption request was updated.' });
      return true;
    } catch (error) {
      const conflict = error instanceof CenterAdoptionError && (error.status === 409 || error.status === 400);
      setMessage({ ok: false,
        ro: conflict ? 'Intervalul, cererea sau animalul nu mai este disponibil pentru această acțiune.' : 'Cererea nu a putut fi actualizată. Încearcă din nou.',
        en: conflict ? 'The time slot, request or animal is no longer available for this action.' : 'The request could not be updated. Try again.',
      });
      return false;
    } finally {
      setSavingAdoption(false);
    }
  }

  async function review(entry: CenterRequest, approved: boolean) {
    if (await changeAdoption(entry, approved ? 'APPROVE' : 'REJECT')) close();
  }

  const finishVisit = (entry: CenterRequest, complete: boolean) => changeAdoption(entry, complete ? 'COMPLETE' : 'CANCEL');

  async function saveAnimal(change: () => Promise<CenterAnimal>, photosOnly = false) {
    if (savingAnimal) return undefined;
    setSavingAnimal(true);
    setMessage(undefined);
    try {
      const saved = await change();
      catalogReload.current?.abort();
      setAnimals((current) => current.some((entry) => entry.id === saved.id)
        ? current.map((entry) => entry.id === saved.id ? saved : entry) : [...current, saved]);
      setIsNewShelter(false);
      setMessage({ ok: true, ro: 'Catalogul a fost actualizat.', en: 'The catalog was updated.' });
      return saved;
    } catch (error) {
      const conflict = error instanceof CenterAnimalError && error.status === 409;
      setMessage({ ok: false,
        ro: conflict ? (photosOnly ? 'Galeria s-a schimbat. Redeschide animalul și încearcă din nou.' : 'Starea animalului nu poate fi schimbată cât timp are o vizită activă.')
          : 'Modificările din catalog nu au putut fi salvate. Verifică datele și încearcă din nou.',
        en: conflict ? (photosOnly ? 'The gallery changed. Reopen the animal and try again.' : 'The animal’s status cannot change while it has an active visit.')
          : 'The catalog could not be updated. Check the values and try again.',
      });
      return undefined;
    } finally {
      setSavingAnimal(false);
    }
  }

  function changeAnimalStatus(animal: CenterAnimal, status: CenterAnimal['status']) {
    if (status !== animal.status) void saveAnimal(() => changeCatalogAnimalStatus(animal.id, status, csrfToken));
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
        {catalogFailed && (
          <div className="center-inline">
            <p className="center-error" role="status">{t('Datele centrului nu au putut fi încărcate.', 'The center details could not be loaded.')}</p>
            <button type="button" className="center-ghost-pill" onClick={onRetry}>{t('Încearcă din nou', 'Try again')}</button>
          </div>
        )}
        {message && <p className={message.ok ? 'center-success' : 'center-error'}
          role={message.ok ? 'status' : 'alert'}>{t(message.ro, message.en)}</p>}
        {adoptionLoadFailed && ['panou', 'cereri', 'calendar', 'rapoarte'].includes(slug) && <div className="center-inline">
          <p className="center-error" role="alert">{t('Cererile și vizitele nu au putut fi încărcate.', 'Adoption requests and visits could not be loaded.')}</p>
          <button type="button" className="center-ghost-pill" onClick={() => {
            setAdoptionLoadFailed(false);
            setAdoptionLoadAttempt((attempt) => attempt + 1);
          }}>{t('Încearcă din nou', 'Try again')}</button>
        </div>}
        {slug === 'panou' && (isNewShelter
          ? <CentruDateNoi {...sectionProps} />
          : <CentruDateVechi {...sectionProps} onReview={openRequest} />
        )}
        {slug === 'cereri' && (adoptions ? <CenterRequests {...sectionProps} onReview={openRequest} />
          : !adoptionLoadFailed && <p role="status">{t('Se încarcă cererile…', 'Loading requests…')}</p>)}
        {slug === 'calendar' && (visitCalendar ? (
          <CenterCalendar key={String(startEditing)} {...sectionProps} finishVisit={finishVisit} saveCalendar={saveCalendar}
            confirm={confirm} startEditing={startEditing} />
        ) : calendarLoadFailed ? (
          <div className="center-inline">
            <p className="center-error" role="alert">{t('Programul de vizite nu a putut fi încărcat.', 'Visiting hours could not be loaded.')}</p>
            <button type="button" className="center-ghost-pill" onClick={() => {
              setCalendarLoadFailed(false);
              setCalendarAttempt((attempt) => attempt + 1);
            }}>{t('Încearcă din nou', 'Try again')}</button>
          </div>
        ) : <p role="status">{t('Se încarcă programul de vizite…', 'Loading visiting hours…')}</p>)}
        {slug === 'animale' && <CenterAnimals t={t} data={data} saving={savingAnimal}
          onEdit={(id) => setParams({ edit: id })} onChangeStatus={changeAnimalStatus} />}
        {slug === 'donatii' && (
          <CenterDonations
            {...sectionProps}
            centerId={catalog.centerId}
            onUpdate={(id) => setParams({ noutate: id })}
          />
        )}
        {slug === 'rapoarte' && <CenterReports {...sectionProps} centerId={catalog.centerId} />}
        {slug === 'setari' && <>
          <div className="center-page-head">
            <div>
              <p className="center-page-kicker">{t('SETĂRI ȘI PROFIL', 'SETTINGS & PROFILE')}</p>
              <h1>{t('Profil centru și setări', 'Center profile and settings')}</h1>
              <p>{t('Datele organizației, informațiile de contact și detaliile bancare.', 'Organization details, contact information and bank details.')}</p>
            </div>
          </div>
          {!catalogFailed && (
            <CenterProfileForm key={`${startEditing}-${location.hash}`} t={t} profile={profile}
              startEditing={startEditing} onSave={saveProfile} />
          )}
        </>}
      </main>
      <footer className="center-footer">
        <span>FurEverHome · {t('Portal centru de adopție', 'Adoption center portal')}</span>
        <div className="center-inline" style={{ gap: '16px' }}>
          <Link to="/contact-centre" style={{ color: '#8b5a28', fontWeight: 700, textDecoration: 'none' }}>
            {t('Contact suport centre', 'Center support contact')}
          </Link>
          {data.profile.county && <span>{data.profile.county}</span>}
        </div>
      </footer>
      <FloatingBtn />
      {confirmation && <CenterDialog title={confirmation.title} closeLabel={t('Închide', 'Close')} onClose={() => {
        if (!confirming) setConfirmation(undefined);
      }}>
        <p>{confirmation.detail}</p>
        <div className="center-inline center-dialog-actions">
          <button type="button" autoFocus disabled={confirming} onClick={() => setConfirmation(undefined)}>{t('Înapoi', 'Back')}</button>
          <button type="button" className="center-primary" disabled={confirming} onClick={async () => {
            setConfirming(true);
            try {
              if (await confirmation.action()) setConfirmation(undefined);
            } finally {
              setConfirming(false);
            }
          }}>{t('Confirmă', 'Confirm')}</button>
        </div>
        {message && !message.ok && <p role="alert">{t(message.ro, message.en)}</p>}
      </CenterDialog>}
      {slug === 'animale' && (edit === 'nou' || animal) && <CenterDialog
        {...dialogProps}
        onClose={() => { if (!savingAnimal) close(); }}
        wide
        suspendModal={previewOpen}
        title={animal ? t('Editează animalul', 'Edit animal') : t('Adaugă animal nou', 'Add animal')}
      >
        <CenterAnimalForm
          key={`${edit}-${defaultDistance}`}
          t={t}
          animal={animal}
          saving={savingAnimal}
          defaultDistance={defaultDistance}
          centerName={centerName}
          onPreviewChange={setPreviewOpen}
          onSave={async (draft) => {
            if (await saveAnimal(() => saveCatalogAnimal(draft, Boolean(animal), csrfToken))) close();
          }}
          onReorderPhotos={animal ? async (order) => Boolean(await saveAnimal(
            () => reorderCatalogAnimalPhotos(animal.id, order, csrfToken), true,
          )) : undefined}
        />
        {message && !message.ok && <p role="alert">{t(message.ro, message.en)}</p>}
      </CenterDialog>}
      {request && (slug === 'panou' || slug === 'cereri') && <CenterDialog {...dialogProps} title={t('Chestionar de pre-adopție', 'Pre-adoption questionnaire')}>
        <p><strong>{request.applicant}</strong> · {request.animalName} · {formatDate(request.date, locale)} {request.time}</p>
        <dl className="center-answers">{request.answers.map(({ question, answer }, index) => <div key={index}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
        {request.status === 'pending' && (rejecting ? <div className="center-stack">
          <p>{t('Confirmi respingerea cererii de adopție?', 'Confirm rejection of this adoption request?')}</p>
          <div className="center-inline">
            <button type="button" disabled={savingAdoption} onClick={() => setRejecting(false)}>{t('Înapoi', 'Back')}</button>
            <button type="button" disabled={savingAdoption} className="center-primary" onClick={() => void review(request, false)}>{t('Confirmă respingerea', 'Confirm rejection')}</button>
          </div>
        </div> : <div className="center-inline">
          <button
            type="button"
            disabled={savingAdoption || !request.date || !request.time}
            className="center-primary"
            onClick={() => {
              if (window.confirm(t(
                `Ești sigur că vrei să aprobi cererea pentru ${request.animalName}? Celelalte cereri pentru acest animal vor fi anulate automat.`,
                `Are you sure you want to approve the request for ${request.animalName}? Other requests for this animal will be automatically cancelled.`
              ))) {
                void review(request, true);
              }
            }}
          >
            {t('Aprobă și confirmă vizita', 'Approve and confirm visit')}
          </button>
          <button type="button" disabled={savingAdoption} onClick={() => setRejecting(true)}>{t('Respinge cererea', 'Reject request')}</button>
        </div>)}
        {request.status === 'approved' && (
          <div className="center-inline" style={{ marginTop: '12px' }}>
            <button
              type="button"
              disabled={savingAdoption}
              className="center-primary"
              onClick={() => {
                if (window.confirm(t(
                  `Ești sigur că vrei să pui Finalizat - Adoptat pentru ${request.animalName}?`,
                  `Are you sure you want to set Completed - Adopted for ${request.animalName}?`
                ))) {
                  void changeAdoption(request, 'COMPLETE').then((ok) => { if (ok) close(); });
                }
              }}
            >
              {t('Finalizează - Adoptat', 'Finalize - Adopted')}
            </button>
            <button
              type="button"
              disabled={savingAdoption}
              onClick={() => {
                if (window.confirm(t(
                  `Ești sigur că vrei să pui Finalizat - Neadoptat pentru ${request.animalName}? Animalul va redeveni disponibil.`,
                  `Are you sure you want to set Completed - Not adopted for ${request.animalName}? The animal will become available again.`
                ))) {
                  void changeAdoption(request, 'CANCEL').then((ok) => { if (ok) close(); });
                }
              }}
            >
              {t('Finalizează - Neadoptat', 'Finalize - Not adopted')}
            </button>
          </div>
        )}
        {message && !message.ok && <p role="alert">{t(message.ro, message.en)}</p>}
      </CenterDialog>}
      {donationAnimal && (
        <CenterDialog
          {...dialogProps}
          title={t('Noutate pentru donatori', 'Donor update')}
        >
          <form
            className="center-stack"
            onSubmit={async (event) => {
              event.preventDefault();
              if (sendingUpdate) return;

              const draft = String(
                new FormData(event.currentTarget).get('update') ?? ''
              ).trim();
              const numericAnimalId = Number(
                donationAnimal.id.replace('catalog-', '')
              );

              if (!draft) return;

              if (
                !Number.isSafeInteger(numericAnimalId) ||
                numericAnimalId <= 0 ||
                !catalog.centerId
              ) {
                setMessage({
                  ok: false,
                  ro: 'Animalul sau centrul nu este valid.',
                  en: 'Invalid animal or shelter.',
                });
                return;
              }

              setSendingUpdate(true);
              try {
                const response = await fetch(
                  `${API_BASE_URL}/api/noutati-donatori`,
                  {
                    method: 'POST',
                    credentials: 'include',
                    headers: {
                      'Content-Type': 'application/json',
                      ...(csrfToken ? { [CSRF_HEADER]: csrfToken } : {}),
                    },
                    body: JSON.stringify({
                      idCentru: catalog.centerId,
                      idAnimal: numericAnimalId,
                      mesaj: draft,
                    }),
                  }
                );

                if (!response.ok) {
                  throw new Error(`HTTP ${response.status}`);
                }

                setMessage({
                  ok: true,
                  ro: 'Noutatea a fost publicată cu succes!',
                  en: 'Update published successfully!',
                });
                close();
              } catch (error) {
                console.error('Eroare noutate:', error);
                setMessage({
                  ok: false,
                  ro: 'Noutatea nu a putut fi publicată.',
                  en: 'The update could not be published.',
                });
              } finally {
                setSendingUpdate(false);
              }
            }}
          >
            <label>
              {donationAnimal.name}
              <textarea name="update" rows={6} maxLength={2000} required />
            </label>

            <button
              type="submit"
              className="center-primary"
              disabled={sendingUpdate}
            >
              {sendingUpdate
                ? t('Se trimite...', 'Sending...')
                : t('Salvează și trimite donatorilor', 'Save & send to donors')}
            </button>

            {message && !message.ok && (
              <p role="alert">{t(message.ro, message.en)}</p>
            )}
          </form>
        </CenterDialog>
      )}
    </div>
  );
}

function CenterAnimals({ t, data, saving, onEdit, onChangeStatus }: {
  t: Translate; data: CenterData; saving: boolean; onEdit: (id: string) => void;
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
    const computedPercent = goal > 0 ? Math.min(100, Math.round(Math.max(donated, publicAmount) / goal * 100)) : 0;
    const serverPercent = Number(animal.calculatedFundingPercent ?? animal.fundingPercent ?? 0);
    const fundingPercent = Math.max(0, Math.min(100, serverPercent > 0 ? serverPercent : computedPercent));

    return (
      <div className="center-animal-item" key={animal.id}>
        <AnimalCard
          animal={{
            ...animal,
            shelter: data.profile.name || t('Cont centru', 'Center account'),
            fundingPercent,
            calculatedFundingPercent: fundingPercent,
          }}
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
            disabled={saving || animal.statusLocked}
            aria-label={t(`Starea animalului ${animal.name}`, `Status of ${animal.name}`)}
            onChange={(event) => onChangeStatus(animal, event.target.value as CenterAnimal['status'])}
          >
            {animalStatuses.map(([key, ro, en]) => (
              <option key={key} value={key}>{t(ro, en)}</option>
            ))}
          </select>
          {animal.statusLocked && <small>{t('Vizită activă', 'Active visit')}</small>}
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