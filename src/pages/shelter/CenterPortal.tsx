import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimalCard } from '../../components/AnimalCard';
import FloatingBtn from '../../components/floating-btn';
import logo from '../../assets/logo.png';
import { API_BASE_URL } from '../../config';
import { CSRF_HEADER, useAuthSession, type SessionUser } from '../../useAuthSession';
import { useLanguage } from '../../useLanguage';
import { CenterDashboard, CenterRequests, CenterCalendar, CenterDonations, CenterReports } from './CenterActivity';
import { CenterAnimalForm, CenterProfileForm } from './CenterForms';
import {
  animalStatuses, centerPath, centerSections, centerStorageKey, dateKey, formatDate, readCenter,
  type CenterAnimal, type CenterData, type CenterRequest, type Translate,
} from './centerData';
import './CenterPortal.css';

export default function CenterPortal() {
  const { user, isCheckingSession } = useAuthSession();
  const { lang } = useLanguage();
  if (isCheckingSession && !user) return <p className="center-loading" role="status">{lang === 'ro' ? 'Se verifică sesiunea…' : 'Checking your session…'}</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'shelter') return <Navigate to="/panoul-meu" replace />;
  return <CenterWorkspace key={user.email} user={user} />;
}

function CenterDialog({ title, closeLabel, onClose, children }: {
  title: string; closeLabel: string; onClose: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog ref={ref} className="center-dialog" aria-labelledby="center-dialog-title" onCancel={(event) => {
    event.preventDefault();
    onClose();
  }}>
    <div className="center-inline center-between">
      <h2 id="center-dialog-title">{title}</h2>
      <button type="button" aria-label={closeLabel} onClick={onClose}>×</button>
    </div>
    {children}
  </dialog>;
}

function CenterWorkspace({ user }: { user: SessionUser }) {
  const { lang, changeLanguage } = useLanguage();
  const t: Translate = (ro, en) => lang === 'ro' ? ro : en;
  const locale = lang === 'ro' ? 'ro-RO' : 'en-GB';
  const [data, setData] = useState(() => readCenter(user));
  const [message, setMessage] = useState<{ ok: boolean; ro: string; en: string }>();
  const [loggingOut, setLoggingOut] = useState(false);
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { csrfToken, refreshSession } = useAuthSession();
  const slug = location.pathname.slice(centerPath.length).replace(/^\/|\/$/g, '') || 'panou';
  const route = centerSections.find(([key]) => key === slug);
  const centerName = data.profile.name || user.shelterName || t('Cont centru', 'Center account');
  const accountMenu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const hash = location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView();
    if (accountMenu.current) accountMenu.current.open = false;
  }, [location.pathname, location.hash]);

  const update = (next: CenterData) => {
    try {
      const latest = readCenter(user);
      if (JSON.stringify(latest) !== JSON.stringify(data)) {
        setData(latest);
        setMessage({ ok: false, ro: 'Datele au fost actualizate în altă filă. Verifică schimbările și încearcă din nou.', en: 'Data changed in another tab. Review the changes and try again.' });
        return false;
      }
      localStorage.setItem(centerStorageKey(user.email), JSON.stringify(next));
      setData(next);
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

  const close = () => setParams({}, { replace: true });
  const edit = params.get('edit');
  const animal = slug === 'animale' ? data.animals.find((entry) => entry.id === edit) : undefined;
  const request = data.requests.find((entry) => entry.id === params.get('cerere'));
  const donationAnimal = slug === 'donatii' ? data.animals.find((entry) => entry.id === params.get('noutate')) : undefined;

  function review(entry: CenterRequest, approved: boolean) {
    const visitDay = new Date(`${entry.date}T12:00:00`);
    const { schedule } = data;
    const hasConfirmedSlot = data.requests.some((other) => other.visitStatus === 'confirmed' &&
      other.date === entry.date && other.time === entry.time);
    const count = data.requests.filter((other) => other.visitStatus === 'confirmed' && other.date === entry.date).length;
    const outOfSchedule = schedule.limit > 0 && (
      !schedule.weekdays.includes(visitDay.getDay()) || entry.time < schedule.start ||
      entry.time >= schedule.end || count >= schedule.limit
    );
    const adopted = data.animals.some((entryAnimal) => entryAnimal.id === entry.animalId && entryAnimal.status === 'adopted');
    if (approved && (!entry.date || !entry.time || entry.date < dateKey(new Date()) ||
      data.blockedDays.includes(entry.date) || hasConfirmedSlot || outOfSchedule || adopted)) {
      setMessage({ ok: false, ro: 'Intervalul sau animalul nu mai este disponibil.', en: 'The time slot or animal is no longer available.' });
      return;
    }
    const next: CenterData = {
      ...data,
      requests: data.requests.map((item) => item.id === entry.id
        ? { ...item, status: approved ? 'approved' : 'rejected', visitStatus: approved ? 'confirmed' : undefined } : item),
      animals: data.animals.map((entryAnimal) => approved && entryAnimal.id === entry.animalId
        ? { ...entryAnimal, status: 'reserved' } : entryAnimal),
    };
    if (update(next)) close();
  }

  if (!route) return <Navigate to={centerPath} replace />;
  const sectionProps = { t, data, locale };
  const dialogProps = { closeLabel: t('Închide', 'Close'), onClose: close };
  const openRequest = (id: string) => setParams({ cerere: id });
  return (
    <div className="center-shell">
      <header className="center-header">
        <div className="center-header-inner">
          <div className="center-inline center-brand-group">
            <Link to={centerPath} className="center-brand logo-container">
              <img src={logo} alt="" /><span className="logo-text"><span className="logo-dark">FUREVER</span><span className="logo-gold">HOME</span></span>
            </Link>
            <details className="center-account" ref={accountMenu}>
              <summary className="btn-user-pill">{data.profile.logo && <img src={data.profile.logo} alt="" />}{centerName}</summary>
              <div className="user-dropdown-menu">
                <Link to={centerPath + '/setari'} onClick={() => { if (accountMenu.current) accountMenu.current.open = false; }}>
                  {t('Setările centrului', 'Center settings')}
                </Link>
                <button type="button" disabled={loggingOut} onClick={logout}>{t('Deconectare', 'Sign out')}</button>
              </div>
            </details>
          </div>
          <nav aria-label={t('Navigare centru', 'Center navigation')}>
            {centerSections.slice(0, -1).map(([key, ro, en]) =>
              <NavLink className="nav-item" key={key} end to={key === 'panou' ? centerPath : `${centerPath}/${key}`}>{t(ro, en)}</NavLink>
            )}
          </nav>
          <div className="center-language lang-toggle" role="group" aria-label={t('Limba site-ului', 'Site language')}>
            <button type="button" aria-label="Română" className={lang === 'ro' ? 'lang-btn active' : 'lang-btn'} aria-pressed={lang === 'ro'} onClick={() => changeLanguage('ro')}>RO</button>
            <button type="button" aria-label="English" className={lang === 'en' ? 'lang-btn active' : 'lang-btn'} aria-pressed={lang === 'en'} onClick={() => changeLanguage('en')}>EN</button>
          </div>
        </div>
      </header>
      <main className="center-content center-stack">
        <div className="center-notice">
          {t('Spațiu de lucru local. Schimbările se salvează în acest browser până la conectarea API-ului centrului.',
            'Local workspace. Changes are saved in this browser until the center API is connected.')}
        </div>
        {message && <p className={message.ok ? 'center-success' : 'center-error'}
          role={message.ok ? 'status' : 'alert'}>{t(message.ro, message.en)}</p>}
        {slug === 'panou' && <CenterDashboard {...sectionProps} onReview={openRequest} />}
        {slug === 'cereri' && <CenterRequests {...sectionProps} onReview={openRequest} />}
        {slug === 'calendar' && <CenterCalendar {...sectionProps} update={update} />}
        {slug === 'animale' && <CenterAnimals t={t} data={data} onEdit={(id) => setParams({ edit: id })} />}
        {slug === 'donatii' && <CenterDonations {...sectionProps} onUpdate={(id) => setParams({ noutate: id })} />}
        {slug === 'rapoarte' && <CenterReports {...sectionProps} />}
        {slug === 'setari' && <>
          <div><h1>{t('Profil centru și setări', 'Center profile and settings')}</h1>
            <p>{t('Datele organizației, informațiile de contact și detaliile bancare.', 'Organization details, contact information and bank details.')}</p></div>
          <CenterProfileForm t={t} profile={data.profile} onSave={(profile) => update({ ...data, profile })} />
        </>}
      </main>
      <footer className="center-footer"><span>FurEverHome · {t('Portal centru de adopție', 'Adoption center portal')}</span>
        {data.profile.county && <span>{data.profile.county}</span>}
      </footer>
      <FloatingBtn />
      {slug === 'animale' && (edit === 'nou' || animal) && <CenterDialog
        {...dialogProps} title={animal ? t('Editează animalul', 'Edit animal') : t('Adaugă animal', 'Add animal')}>
        <CenterAnimalForm key={edit} t={t} animal={animal} onSave={(saved) => {
          const animals = animal ? data.animals.map((item) => item.id === saved.id ? saved : item) : [...data.animals, saved];
          if (update({ ...data, animals })) close();
        }} />
        {message && !message.ok && <p role="alert">{t(message.ro, message.en)}</p>}
      </CenterDialog>}
      {request && (slug === 'panou' || slug === 'cereri') && <CenterDialog {...dialogProps} title={t('Chestionar de pre-adopție', 'Pre-adoption questionnaire')}>
        <p><strong>{request.applicant}</strong> · {request.animalName} · {formatDate(request.date, locale)} {request.time}</p>
        <dl className="center-answers">{request.answers.map(({ question, answer }, index) => <div key={index}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
        {request.status === 'pending' && <div className="center-inline">
          <button type="button" className="center-primary" onClick={() => review(request, true)}>{t('Aprobă și confirmă vizita', 'Approve and confirm visit')}</button>
          <button type="button" onClick={() => review(request, false)}>{t('Respinge cererea', 'Reject request')}</button>
        </div>}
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

function CenterAnimals({ t, data, onEdit }: { t: Translate; data: CenterData; onEdit: (id: string) => void }) {
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [query, setQuery] = useState('');
  const animals = data.animals.filter((animal) =>
    (!status || animal.status === status) &&
    (!type || animal.distance === (type === 'distance')) &&
    `${animal.name} ${animal.species}`.toLowerCase().includes(query.trim().toLowerCase())
  );
  function renderAnimal(animal: CenterAnimal) {
    const goal = animal.monthlyGoal;
    const date = dateKey(new Date()).slice(0, 7);
    const donated = data.donations.filter((entry) => entry.animalId === animal.id && entry.date.startsWith(date))
      .reduce((sum, entry) => sum + entry.amount, 0);
    const fundingPercent = goal > 0 ? Math.min(100, Math.round(donated / goal * 100)) : 0;
    return <AnimalCard key={animal.id} animal={{ ...animal, shelter: data.profile.name, fundingPercent }}
      isDistanceMode={animal.distance} showFavorite={false} detailsLabel={t('Editează', 'Edit')}
      onViewDetails={() => onEdit(animal.id)} />;
  }
  return <>
    <div className="center-inline center-between">
      <div><h1>{t('Administrare animale', 'Manage animals')}</h1>
        <p>{data.animals.length} · {t('Animale înregistrate', 'Animals on file')}{data.profile.county && ` · ${data.profile.county}`}</p></div>
      <button type="button" className="center-primary" onClick={() => onEdit('nou')}>+ {t('Adaugă animal', 'Add animal')}</button>
    </div>
    <div className="center-inline">
      {([['', 'Toate', 'All'], ...animalStatuses] as const).map(([key, ro, en]) =>
        <button type="button" key={key} aria-pressed={status === key} onClick={() => setStatus(key)}>{t(ro, en)}</button>
      )}
      <select value={type} onChange={(event) => setType(event.target.value)} aria-label={t('Tip adopție', 'Adoption type')}>
        <option value="">{t('Toate tipurile', 'All types')}</option>
        <option value="physical">{t('Adopție fizică', 'In-person adoption')}</option>
        <option value="distance">{t('Adopție la distanță', 'Distance adoption')}</option>
      </select>
      <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
        placeholder={t('Caută nume sau specie', 'Search by name or species')} aria-label={t('Caută nume sau specie', 'Search by name or species')} />
    </div>
    {animals.length ? <div className="center-animals">{animals.map(renderAnimal)}</div> : <p className="center-panel center-empty">
      {t('Nu există animale pentru această selecție.', 'There are no animals for this selection.')}
    </p>}
  </>;
}
