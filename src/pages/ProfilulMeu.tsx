import { useEffect, useRef, useState, type FormEvent } from 'react';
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
  const [notice, setNotice] = useState<'success' | 'error'>();
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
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
  const completion = Math.round((answered * 100) / progressFields.length);

  function update<K extends keyof AdopterProfile>(
    key: K,
    value: AdopterProfile[K]
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
    setNotice(undefined);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || retry || pendingSave.current || !dirty) return;
    const controller = new AbortController();
    const submitted = normalize(draft);
    pendingSave.current = controller;
    setSaving(true);
    setNotice(undefined);
    try {
      await saveAdopterProfile(submitted, csrfToken, controller.signal);
      if (controller.signal.aborted) return;
      setSaved(submitted);
      setDraft((current) => (current === draft ? submitted : current));
      setEditing(false);
      setNotice('success');
    } catch {
      if (!controller.signal.aborted) setNotice('error');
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

  function renderField(field: Field) {
    const { key, options, type, autoComplete, max } = field;
    if (key === 'speciesInterest') {
      return (
        <fieldset className="adopter-profile-choices">
          <legend>{translate(field.title)}</legend>
          {options?.map(([id, ro, english]) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={draft.speciesInterest.includes(id)}
                onChange={(event) =>
                  update(
                    key,
                    event.target.checked
                      ? [...draft.speciesInterest, id]
                      : draft.speciesInterest.filter((item) => item !== id)
                  )
                }
              />
              {en ? english : ro}
            </label>
          ))}
        </fieldset>
      );
    }
    if (type === 'checkbox' && key !== 'email') {
      return (
        <label className="adopter-profile-switch">
          <input
            type="checkbox"
            checked={draft[key] === 'yes'}
            onChange={(event) =>
              update(key, event.target.checked ? 'yes' : 'no')
            }
          />
          {translate(field.title)}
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
            value={draft.phonePrefix}
            onChange={(value) => update('phonePrefix', value)}
          />
          <input
            id={key}
            type="tel"
            autoComplete="tel-national"
            maxLength={30}
            pattern={String.raw`[0-9 \(\).\-]*`}
            value={draft[key]}
            onChange={(event) => update(key, event.target.value)}
          />
        </div>
      );
    } else if (options) {
      control = (
        <select
          id={key}
          value={draft[key]}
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
          value={draft[key]}
          onChange={(event) => update(key, event.target.value)}
        />
      );
    } else {
      control = (
        <input
          id={key}
          type={type ?? 'text'}
          autoComplete={autoComplete}
          value={draft[key]}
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
        <label htmlFor={key}>{translate(field.title)}</label>
        {control}
      </>
    );
  }

  function renderPets() {
    return (
      <div className="adopter-profile-pets">
        <h3>{en ? 'Your current pets' : 'Animalele tale actuale'}</h3>
        {draft.currentPets.map((pet, index) => (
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
            <button
              type="button"
              onClick={() =>
                update(
                  'currentPets',
                  draft.currentPets.filter((_, i) => i !== index)
                )
              }
            >
              {en ? 'Remove pet' : 'Elimină animalul'}
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          disabled={draft.currentPets.length >= 20}
          onClick={() =>
            update('currentPets', [...draft.currentPets, { ...petDefaults }])
          }
        >
          {en ? 'Add a pet' : 'Adaugă un animal'}
        </button>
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
          <h1>{en ? 'My profile' : 'Profilul meu'}</h1>
          <p>
            {en
              ? 'Manage the information you can reuse when applying for adoption.'
              : 'Gestionează datele pe care le poți refolosi în cererile de pre-adopție.'}
          </p>
          {!editing && (
            <div className="adopter-profile-actions adopter-profile-edit-action">
              <button
                type="button"
                className="adopter-profile-edit-button"
                onClick={() => {
                  setNotice(undefined);
                  setEditing(true);
                }}
              >
                {en ? 'Edit profile' : 'Editează profilul'}
              </button>
            </div>
          )}
        </header>
        {retry && (
          <div className="adopter-profile-warning" role="status">
            <p>
              {en
                ? 'You can fill in the fields. Saving to the server is temporarily unavailable.'
                : 'Poți completa câmpurile. Salvarea pe server este momentan indisponibilă.'}
            </p>
            <button type="button" onClick={retry} disabled={editing && dirty}>
              {en ? 'Try again' : 'Încearcă din nou'}
            </button>
          </div>
        )}
        <div className="adopter-profile-layout">
          <aside className="adopter-profile-sidebar">
            <div className="adopter-profile-progress">
              <label htmlFor="profile-completion">
                {en ? 'Profile completion' : 'Profil completat'}{' '}
                <strong>{completion}%</strong>
              </label>
              <progress id="profile-completion" max={100} value={completion} />
            </div>
            <nav
              className="adopter-profile-sections"
              aria-label={en ? 'Profile sections' : 'Secțiunile profilului'}
            >
              {sections.map(({ id, title }) => (
                <a key={id} href={`#${id}`}>
                  {translate(title)}
                </a>
              ))}
            </nav>
            <button
              type="button"
              className="adopter-profile-preview-button"
              disabled={Boolean(retry)}
              onClick={() => preview.current?.showModal()}
            >
              {en ? 'Preview autofill' : 'Previzualizează precompletarea'}
            </button>
          </aside>

          <form
            onSubmit={submit}
            className="adopter-profile-form"
            aria-busy={saving}
          >
            <fieldset
              disabled={!editing || saving}
              className="adopter-profile-editable"
              aria-label={en ? 'Edit profile' : 'Editează profilul'}
            >
              {sections.map(({ id, title, description, fields }) => (
                <section
                  key={id}
                  id={id}
                  className="adopter-profile-card"
                  aria-labelledby={`${id}-heading`}
                >
                  <h2 id={`${id}-heading`}>{translate(title)}</h2>
                  <p>{translate(description)}</p>
                  <div className="adopter-profile-fields">
                    {fields
                      .filter((field) => isApplicable(field, draft))
                      .map((field) => (
                        <div
                          className={
                            field.span
                              ? 'adopter-profile-field-wide'
                              : undefined
                          }
                          key={field.key}
                        >
                          {renderField(field)}
                        </div>
                      ))}
                  </div>
                  {id === 'conditii-de-trai' &&
                    draft.otherPets === 'yes' &&
                    renderPets()}
                  {id === 'preferinte' && (
                    <p className="adopter-profile-privacy">
                      {en
                        ? 'Your saved profile is private to your account.'
                        : 'Profilul salvat este privat și poate fi accesat din contul tău.'}
                    </p>
                  )}
                </section>
              ))}
            </fieldset>
            <div className="adopter-profile-actions">
              {editing && (
                <>
                  <button
                    type="submit"
                    disabled={!dirty || saving || Boolean(retry)}
                  >
                    {saving
                      ? en
                        ? 'Saving…'
                        : 'Se salvează…'
                      : en
                        ? 'Save changes'
                        : 'Salvează modificările'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setDraft(saved);
                      setEditing(false);
                      setNotice(undefined);
                    }}
                  >
                    {en ? 'Discard changes' : 'Renunță la modificări'}
                  </button>
                </>
              )}
              <p role={notice === 'error' ? 'alert' : 'status'}>
                {notice === 'success' &&
                  (en ? 'Profile saved.' : 'Profilul a fost salvat.')}
                {notice === 'error' &&
                  (en
                    ? 'Could not save your profile. Check your session and try again.'
                    : 'Profilul nu a putut fi salvat. Verifică sesiunea și încearcă din nou.')}
              </p>
            </div>
          </form>
        </div>
        <dialog
          ref={preview}
          className="adopter-profile-preview"
          aria-labelledby="adopter-preview-title"
        >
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
                <section key={id}>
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
          <button type="button" onClick={() => preview.current?.close()}>
            {en ? 'Close' : 'Închide'}
          </button>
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
        if (!controller.signal.aborted) setState(profile);
      },
      () => {
        if (!controller.signal.aborted) setState('error');
      }
    );
    return () => controller.abort();
  }, [attempt]);

  if (state === 'loading') return <LoadingProfile />;
  return (
    <ProfileForm
      email={user.email}
      csrfToken={csrfToken}
      initial={state === 'error' ? emptyAdopterProfile(user) : state}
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
