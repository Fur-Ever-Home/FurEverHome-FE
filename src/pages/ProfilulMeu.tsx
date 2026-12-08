import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import Footer from '../components/Footer';
import FloatingBtn from '../components/floating-btn';
import PhonePrefixSelect from '../components/PhonePrefixSelect';
import {
  adopterProfilePath,
  emptyAdopterProfile,
  fetchAdopterProfile,
  petDefaults,
  saveAdopterProfile,
  type AdopterProfile,
  type CurrentPet,
} from '../data/adopterProfile';
import { useAuthSession, type SessionUser } from '../useAuthSession';
import { useLanguage } from '../useLanguage';
import {
  isApplicable,
  sections,
  yesNo,
  type Field,
  type Localized,
  type Option,
} from './adopterProfileFields';
import './AdopterProfile.css';

const LOCAL_PROFILE_PREFIX = 'fureverhome_adopter_profile_';

const numberKeys = [
  'housingArea',
  'gardenArea',
  'maxPickupKm',
  'hoursAlone',
] as const;

const petFields: {
  key: keyof CurrentPet;
  label: Localized;
  options?: readonly Option[];
}[] = [
  { key: 'species', label: ['Specie', 'Species'] },
  { key: 'breed', label: ['Rasă sau tip', 'Breed or type'] },
  { key: 'age', label: ['Vârstă', 'Age'] },
  {
    key: 'sex',
    label: ['Sex', 'Sex'],
    options: [
      ['female', 'Femelă', 'Female'],
      ['male', 'Mascul', 'Male'],
    ],
  },
  {
    key: 'sterilized',
    label: ['Sterilizat', 'Neutered or spayed'],
    options: yesNo,
  },
  { key: 'temperament', label: ['Temperament', 'Temperament'] },
];

function readLocalProfile(email: string): AdopterProfile | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_PROFILE_PREFIX}${email}`);
    if (!raw) return null;
    return JSON.parse(raw) as AdopterProfile;
  } catch {
    return null;
  }
}

function writeLocalProfile(email: string, profile: AdopterProfile): void {
  try {
    localStorage.setItem(
      `${LOCAL_PROFILE_PREFIX}${email}`,
      JSON.stringify(profile)
    );
  } catch {
    // ignoră erorile de storage
  }
}

function normalize(profile: AdopterProfile): AdopterProfile {
  const submitted = { ...profile };
  for (const key of numberKeys) {
    if (submitted[key]) submitted[key] = String(Number(submitted[key]));
  }
  for (const { fields } of sections) {
    for (const field of fields) {
      if (
        field.key !== 'email' &&
        field.key !== 'speciesInterest' &&
        !isApplicable(field, profile)
      ) {
        submitted[field.key] = '';
      }
    }
  }
  submitted.currentPets =
    profile.otherPets === 'yes'
      ? profile.currentPets.filter((pet) =>
          Object.values(pet).some((value) => value.trim())
        )
      : [];
  return submitted;
}

function ProfileForm({
  email,
  csrfToken,
  initial,
  retry,
}: {
  email: string;
  csrfToken: string;
  initial: AdopterProfile;
  retry?: () => void;
}) {
  const { lang } = useLanguage();
  const en = lang === 'en';
  const translate = ([ro, english]: Localized) => (en ? english : ro);

  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [activeNavId, setActiveNavId] = useState<string>(sections[0]?.id ?? '');
  const [sectionNotice, setSectionNotice] = useState<{
    sectionId: string;
    type: 'success' | 'local';
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const pendingSave = useRef<AbortController | null>(null);
  const preview = useRef<HTMLDialogElement>(null);

  useEffect(() => () => pendingSave.current?.abort(), []);

  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);

  const progressFields = sections
    .flatMap(({ fields }) => fields)
    .filter(
      (field) =>
        field.type !== 'checkbox' &&
        field.key !== 'experienceDetails' &&
        isApplicable(field, saved)
    );

  const answered = progressFields.filter(
    ({ key }) =>
      key === 'email' ||
      (key === 'speciesInterest'
        ? saved.speciesInterest.length > 0
        : saved[key].trim())
  ).length;

  const completion =
    progressFields.length > 0
      ? Math.round((answered * 100) / progressFields.length)
      : 0;

    useEffect(() => {
    try {
      localStorage.setItem(
        `fureverhome_profile_completion_${email}`,
        String(completion)
      );
      localStorage.setItem('fureverhome_profile_completion', String(completion));
      window.dispatchEvent(new Event('storage'));
    } catch {
      // ignoră erorile de storage
    }
  }, [completion, email]);  

  function isSectionComplete(sectionIndex: number): boolean {
    const section = sections[sectionIndex];
    if (!section) return false;

    const applicable = section.fields.filter(
      (field) =>
        field.type !== 'checkbox' &&
        field.key !== 'experienceDetails' &&
        isApplicable(field, saved)
    );

    if (applicable.length === 0) {
      return saved.autofill === 'yes';
    }

    return applicable.every(({ key }) =>
      key === 'email'
        ? Boolean(email)
        : key === 'speciesInterest'
          ? saved.speciesInterest.length > 0
          : Boolean(saved[key]?.trim())
    );
  }

  function update<K extends keyof AdopterProfile>(
    key: K,
    value: AdopterProfile[K]
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
    setSectionNotice(null);
  }

  function startEditingSection(sectionId: string) {
    if (saving) return;
    setDraft(saved);
    setSectionNotice(null);
    setEditingSectionId(sectionId);
    setActiveNavId(sectionId);
  }

  function cancelEditingSection() {
    if (saving) return;
    setDraft(saved);
    setEditingSectionId(null);
    setSectionNotice(null);
  }

  async function saveSection(sectionId: string) {
    if (pendingSave.current) return;
    if (!dirty) {
      setEditingSectionId(null);
      return;
    }

    const controller = new AbortController();
    const submitted = normalize(draft);
    pendingSave.current = controller;
    setSaving(true);
    setSectionNotice(null);

    try {
      await saveAdopterProfile(submitted, csrfToken, controller.signal);
      if (controller.signal.aborted) return;
      writeLocalProfile(email, submitted);
      setSaved(submitted);
      setDraft(submitted);
      setEditingSectionId(null);
      setSectionNotice({ sectionId, type: 'success' });
    } catch {
      if (!controller.signal.aborted) {
        writeLocalProfile(email, submitted);
        setSaved(submitted);
        setDraft(submitted);
        setEditingSectionId(null);
        setSectionNotice({ sectionId, type: 'local' });
      }
    } finally {
      pendingSave.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  function renderOptions(options: readonly Option[]) {
    return (
      <>
        <option value="">
          {en ? 'Select an option' : 'Selectează o opțiune'}
        </option>
        {options.map(([value, ro, english]) => (
          <option key={value} value={value}>
            {en ? english : ro}
          </option>
        ))}
      </>
    );
  }

  function renderField(field: Field, source: AdopterProfile) {
    const { key, options, type, autoComplete, max } = field;
    if (key === 'speciesInterest') {
      return (
        <fieldset className="adopter-profile-choices">
          <legend>{translate(field.title)}</legend>
          <div className="adopter-profile-choices-grid">
            {options?.map(([id, ro, english]) => (
              <label key={id} className="adopter-profile-choice-pill">
                <input
                  type="checkbox"
                  checked={source.speciesInterest.includes(id)}
                  onChange={(event) =>
                    update(
                      key,
                      event.target.checked
                        ? [...draft.speciesInterest, id]
                        : draft.speciesInterest.filter((item) => item !== id)
                    )
                  }
                />
                <span>{en ? english : ro}</span>
              </label>
            ))}
          </div>
        </fieldset>
      );
    }
    if (type === 'checkbox' && key !== 'email') {
      return (
        <label className="adopter-profile-switch">
          <input
            type="checkbox"
            checked={source[key] === 'yes'}
            onChange={(event) =>
              update(key, event.target.checked ? 'yes' : 'no')
            }
          />
          <span>{translate(field.title)}</span>
        </label>
      );
    }

    let control;
    if (key === 'email') {
      control = (
        <input
          id={key}
          type="email"
          autoComplete="email"
          value={email}
          readOnly
        />
      );
    } else if (key === 'phone') {
      control = (
        <div className="adopter-profile-phone">
          <PhonePrefixSelect
            ariaLabel={en ? 'Country calling code' : 'Prefix de țară'}
            value={source.phonePrefix}
            onChange={(value) => update('phonePrefix', value)}
          />
          <input
            id={key}
            type="tel"
            autoComplete="tel-national"
            maxLength={30}
            pattern={String.raw`[0-9 \(\).\-]*`}
            value={source[key]}
            onChange={(event) => update(key, event.target.value)}
          />
        </div>
      );
    } else if (options) {
      control = (
        <select
          id={key}
          value={source[key]}
          onChange={(event) => update(key, event.target.value)}
        >
          {renderOptions(options)}
        </select>
      );
    } else if (type === 'textarea') {
      control = (
        <textarea
          id={key}
          rows={3}
          maxLength={1500}
          value={source[key]}
          onChange={(event) => update(key, event.target.value)}
        />
      );
    } else {
      control = (
        <input
          id={key}
          type={type ?? 'text'}
          autoComplete={autoComplete}
          value={source[key]}
          maxLength={
            key === 'address' ? 320 : type === 'number' ? undefined : 100
          }
          min={type === 'number' ? 0 : undefined}
          max={max}
          step={
            key === 'housingArea' || key === 'gardenArea' ? 0.0001 : undefined
          }
          onChange={(event) => update(key, event.target.value)}
        />
      );
    }
    return (
      <>
        <div className="adopter-profile-label-row">
          <label htmlFor={key}>{translate(field.title)}</label>
          {key === 'email' && (
            <span className="adopter-profile-verified-pill">
              ✓ {en ? 'Verified account' : 'Cont verificat'}
            </span>
          )}
        </div>
        {control}
      </>
    );
  }

  function renderPets(source: AdopterProfile, isEditable: boolean) {
    return (
      <div className="adopter-profile-pets">
        <h3>{en ? 'Your current pets' : 'Animalele tale actuale'}</h3>
        {source.currentPets.map((pet, index) => (
          <fieldset className="adopter-profile-pet" key={index}>
            <legend>
              {en ? 'Pet' : 'Animal'} {index + 1}
            </legend>
            <div className="adopter-profile-fields">
              {petFields.map(({ key, label, options }) => {
                const id = `pet-${index}-${key}`;
                function setValue(value: string) {
                  update(
                    'currentPets',
                    draft.currentPets.map((item, i) =>
                      i === index ? { ...item, [key]: value } : item
                    )
                  );
                }
                return (
                  <div key={key}>
                    <label htmlFor={id}>{translate(label)}</label>
                    {options ? (
                      <select
                        id={id}
                        value={pet[key]}
                        onChange={(event) => setValue(event.target.value)}
                      >
                        {renderOptions(options)}
                      </select>
                    ) : (
                      <input
                        id={id}
                        maxLength={100}
                        value={pet[key]}
                        onChange={(event) => setValue(event.target.value)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
            {isEditable && (
              <button
                type="button"
                className="adopter-profile-remove-pet-btn"
                onClick={() =>
                  update(
                    'currentPets',
                    draft.currentPets.filter((_, i) => i !== index)
                  )
                }
              >
                ✕ {en ? 'Remove pet' : 'Elimină animalul'}
              </button>
            )}
          </fieldset>
        ))}
        {isEditable && (
          <button
            type="button"
            className="adopter-profile-add-pet-btn"
            disabled={draft.currentPets.length >= 20}
            onClick={() =>
              update('currentPets', [...draft.currentPets, { ...petDefaults }])
            }
          >
            + {en ? 'Add a pet' : 'Adaugă un animal'}
          </button>
        )}
      </div>
    );
  }

  function previewValue(field: Field) {
    if (field.key === 'email') return email;
    if (field.key === 'speciesInterest') {
      return field.options
        ?.filter(([value]) => saved.speciesInterest.includes(value))
        .map(([, ro, english]) => (en ? english : ro))
        .join(', ');
    }
    const value = saved[field.key];
    if (field.key === 'phone' && value) return `${saved.phonePrefix} ${value}`;
    const option = (field.type === 'checkbox' ? yesNo : field.options)?.find(
      ([id]) => id === value
    );
    return option ? option[en ? 2 : 1] : value;
  }

  return (
    <div className="adopter-profile-page">
      <main className="adopter-profile-main">
        <header className="adopter-profile-hero">
          <span className="adopter-profile-eyebrow">
            {en ? 'PRE-ADOPTION PROFILE' : 'PROFIL PRE-ADOPȚIE'}
          </span>
          <h1>{en ? 'My profile' : 'Profilul meu'}</h1>
          <p>
            {en
              ? 'Manage the information you can reuse when applying for adoption.'
              : 'Gestionează datele pe care le poți refolosi în cererile de pre-adopție.'}
          </p>
        </header>

        {retry && (
          <div className="adopter-profile-warning" role="status">
            <p>
              {en
                ? 'Server sync is temporarily unavailable. Your changes are saved locally in your browser.'
                : 'Sincronizarea cu serverul este momentan indisponibilă. Modificările tale se salvează local în browser.'}
            </p>
            <button
              type="button"
              onClick={retry}
              disabled={Boolean(editingSectionId) && dirty}
            >
              {en ? 'Try again' : 'Încearcă din nou'}
            </button>
          </div>
        )}

        <div className="adopter-profile-layout">
          {/* SIDEBAR STÂNGA */}
          <aside className="adopter-profile-sidebar">
            <div className="adopter-profile-progress">
              <div className="adopter-profile-progress-top">
                <span className="adopter-profile-progress-title">
                  {en ? 'Pre-Adoption Profile' : 'Profil Pre-Adopție'}
                </span>
                <strong className="adopter-profile-progress-percent">
                  {completion}%
                </strong>
              </div>

              <div
                className="adopter-profile-progress-track"
                role="progressbar"
                aria-valuenow={completion}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="adopter-profile-progress-fill"
                  style={{ width: `${completion}%` }}
                />
              </div>

              <div className="adopter-profile-progress-callout">
                <span className="adopter-profile-callout-dot" />
                <span>
                  {completion === 100
                    ? en
                      ? 'Profile ready for fast autofill'
                      : 'Profil completat pentru auto-completare'
                    : en
                      ? 'Complete for fast autofill'
                      : 'Completează pentru auto-completare rapidă'}
                </span>
              </div>

              <p className="adopter-profile-progress-note">
                {en
                  ? 'Filling this out once saves ~5 minutes on every visit request.'
                  : 'Completarea o singură dată îți economisește ~5 minute la fiecare programare de vizită.'}
              </p>
            </div>

            <div className="adopter-profile-nav-card">
              <span className="adopter-profile-nav-eyebrow">
                {en ? 'PROFILE SECTIONS' : 'SECȚIUNI PROFIL'}
              </span>
              <nav
                className="adopter-profile-sections"
                aria-label={en ? 'Profile sections' : 'Secțiunile profilului'}
              >
                {sections.map(({ id, title }, idx) => {
                  const complete = isSectionComplete(idx);
                  const isActive =
                    editingSectionId === id || activeNavId === id;

                  return (
                    <a
                      key={id}
                      href={`#${id}`}
                      onClick={() => setActiveNavId(id)}
                      className={`adopter-profile-nav-item ${isActive ? 'is-active' : ''}`}
                    >
                      <span className="adopter-profile-nav-label">
                        {idx + 1}. {translate(title)}
                      </span>
                      <span
                        className={`adopter-profile-nav-status ${complete ? 'is-complete' : ''}`}
                        aria-label={
                          complete
                            ? en
                              ? 'Completed'
                              : 'Completat'
                            : en
                              ? 'Incomplete'
                              : 'Necompletat'
                        }
                      >
                        {complete ? '✓' : ''}
                      </span>
                    </a>
                  );
                })}
              </nav>
            </div>

            <button
              type="button"
              className="adopter-profile-preview-button"
              onClick={() => preview.current?.showModal()}
            >
              <span>👁</span>
              <span>
                {en ? 'Preview autofill' : 'Previzualizează auto-completarea'}
              </span>
            </button>
          </aside>

          {/* COLOANA DREAPTA: TOATE CÂMPURILE VIZIBILE PE FIECARE SECȚIUNE */}
          <div className="adopter-profile-form">
            {sections.map(({ id, title, description, fields }, idx) => {
              const isEditingThis = editingSectionId === id;
              const isComplete = isSectionComplete(idx);
              const activeSource = isEditingThis ? draft : saved;
              const applicableFields = fields.filter((field) =>
                isApplicable(field, activeSource)
              );

              return (
                <section
                  key={id}
                  id={id}
                  className={`adopter-profile-card ${isEditingThis ? 'is-editing' : ''}`}
                  aria-labelledby={`${id}-heading`}
                >
                  {/* Header secțiune */}
                  <div className="adopter-profile-card-header">
                    <div className="adopter-profile-card-heading-group">
                      <span
                        className={`adopter-profile-step-circle ${isComplete ? 'is-complete' : ''}`}
                      >
                        {idx + 1}
                      </span>
                      <div>
                        <h2 id={`${id}-heading`}>{translate(title)}</h2>
                        <p className="adopter-profile-card-desc">
                          {translate(description)}
                        </p>
                      </div>
                    </div>

                    <div className="adopter-profile-card-controls">
                      {isComplete && !isEditingThis && (
                        <span className="adopter-profile-status-pill is-complete">
                          ✓ {en ? 'Completed' : 'Completat'}
                        </span>
                      )}

                      {!isEditingThis ? (
                        <button
                          type="button"
                          className="adopter-profile-modify-btn"
                          disabled={saving}
                          onClick={() => startEditingSection(id)}
                        >
                          <span>✎</span>
                          <span>{en ? 'Edit details' : 'Modifică datele'}</span>
                        </button>
                      ) : (
                        <div className="adopter-profile-edit-controls">
                          <button
                            type="button"
                            className="adopter-profile-cancel-btn"
                            disabled={saving}
                            onClick={cancelEditingSection}
                          >
                            {en ? 'Cancel' : 'Anulează'}
                          </button>
                          <button
                            type="button"
                            className="adopter-profile-save-btn"
                            disabled={!dirty || saving}
                            onClick={() => saveSection(id)}
                          >
                            {saving
                              ? en
                                ? 'Saving…'
                                : 'Se salvează…'
                              : en
                                ? '✓ Save changes'
                                : '✓ Salvează modificările'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Mesaj confirmare per secțiune */}
                  {sectionNotice?.sectionId === id && (
                    <div
                      role="status"
                      className="adopter-profile-section-notice is-success"
                    >
                      {sectionNotice.type === 'success'
                        ? en
                          ? '✓ Changes saved to your profile.'
                          : '✓ Modificările au fost salvate.'
                        : en
                          ? '✓ Changes saved locally in your profile.'
                          : '✓ Modificările au fost salvate local în profilul tău.'}
                    </div>
                  )}

                  {/* Toate câmpurile și dropdown-urile rămân afișate, dar sunt blocate până la „Modifică datele” */}
                  <div className="adopter-profile-card-body">
                    <fieldset
                      disabled={!isEditingThis || saving}
                      className="adopter-profile-section-fieldset"
                      style={{
                        border: 'none',
                        padding: 0,
                        margin: 0,
                        minWidth: 0,
                      }}
                    >
                      {id === 'date-personale' && (
                        <div className="adopter-profile-privacy-banner">
                          <span>🔒</span>
                          <span>
                            {en
                              ? 'Your address and phone number are shared with the shelter only when you submit an adoption request.'
                              : 'Adresa și telefonul sunt vizibile adăpostului doar când trimiți o cerere.'}
                          </span>
                        </div>
                      )}

                      <div className="adopter-profile-fields">
                        {applicableFields.map((field) => (
                          <div
                            className={
                              field.span
                                ? 'adopter-profile-field-wide'
                                : undefined
                            }
                            key={field.key}
                          >
                            {renderField(field, activeSource)}
                          </div>
                        ))}
                      </div>

                      {id === 'conditii-de-trai' &&
                        activeSource.otherPets === 'yes' &&
                        renderPets(activeSource, isEditingThis)}

                      {id === 'preferinte' && (
                        <p className="adopter-profile-privacy">
                          {en
                            ? 'Your saved profile is private to your account.'
                            : 'Profilul salvat este privat și poate fi accesat din contul tău.'}
                        </p>
                      )}
                    </fieldset>
                  </div>
                </section>
              );
            })}
          </div>
        </div>

        {/* DIALOG PREVIZUALIZARE */}
        <dialog
          ref={preview}
          className="adopter-profile-preview"
          aria-labelledby="adopter-preview-title"
        >
          <div className="adopter-profile-preview-inner">
            <h2 id="adopter-preview-title">
              {en ? 'Autofill preview' : 'Previzualizare precompletare'}
            </h2>
            {saved.autofill === 'no' ? (
              <p>
                {en
                  ? 'Autofill is turned off.'
                  : 'Precompletarea este dezactivată.'}
              </p>
            ) : (
              sections
                .filter(({ id }) => id !== 'preferinte')
                .map(({ id, title, fields }) => (
                  <section key={id} className="adopter-profile-preview-section">
                    <h3>{translate(title)}</h3>
                    <dl>
                      {fields
                        .filter((field) => isApplicable(field, saved))
                        .map((field) => {
                          const value = previewValue(field);
                          return value ? (
                            <div key={field.key}>
                              <dt>{translate(field.title)}</dt>
                              <dd>{value}</dd>
                            </div>
                          ) : null;
                        })}
                    </dl>
                    {id === 'conditii-de-trai' &&
                      saved.otherPets === 'yes' &&
                      saved.currentPets.map((pet, index) => (
                        <dl key={index}>
                          {petFields.map(({ key, label, options }) => {
                            const value =
                              options?.find(([id]) => id === pet[key])?.[
                                en ? 2 : 1
                              ] ?? pet[key];
                            return value ? (
                              <div key={key}>
                                <dt>{translate(label)}</dt>
                                <dd>{value}</dd>
                              </div>
                            ) : null;
                          })}
                        </dl>
                      ))}
                  </section>
                ))
            )}
            <button
              type="button"
              className="adopter-profile-save-btn"
              onClick={() => preview.current?.close()}
            >
              {en ? 'Close' : 'Închide'}
            </button>
          </div>
        </dialog>
      </main>
      <Footer />
      <FloatingBtn />
    </div>
  );
}

function LoadingProfile() {
  const { lang } = useLanguage();
  return (
    <main className="adopter-profile-main">
      <p role="status">
        {lang === 'en' ? 'Loading your profile…' : 'Se încarcă profilul…'}
      </p>
    </main>
  );
}

function LoadProfile({
  user,
  csrfToken,
}: {
  user: SessionUser;
  csrfToken: string;
}) {
  const [state, setState] = useState<AdopterProfile | 'loading' | 'error'>(
    'loading'
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchAdopterProfile(controller.signal).then(
      (profile) => {
        if (!controller.signal.aborted) {
          const localCached = readLocalProfile(user.email);
          setState(localCached ? { ...profile, ...localCached } : profile);
        }
      },
      () => {
        if (!controller.signal.aborted) setState('error');
      }
    );
    return () => controller.abort();
  }, [attempt, user.email]);

  if (state === 'loading') return <LoadingProfile />;

  const localFallback = readLocalProfile(user.email);
  const initialProfile =
    state === 'error'
      ? localFallback ?? emptyAdopterProfile(user)
      : state;

  return (
    <ProfileForm
      email={user.email}
      csrfToken={csrfToken}
      initial={initialProfile}
      retry={
        state === 'error'
          ? () => {
              setState('loading');
              setAttempt((previous) => previous + 1);
            }
          : undefined
      }
    />
  );
}

export default function ProfilulMeu() {
  const { user, csrfToken, isCheckingSession } = useAuthSession();
  if (isCheckingSession) return <LoadingProfile />;
  if (!user || !csrfToken)
    return (
      <Navigate to="/login" state={{ returnTo: adopterProfilePath }} replace />
    );
  if (user.role !== 'adopter') return <Navigate to="/" replace />;
  return <LoadProfile key={user.email} user={user} csrfToken={csrfToken} />;
}