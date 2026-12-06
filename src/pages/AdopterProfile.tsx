import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import PhonePrefixSelect from '../components/PhonePrefixSelect';
import {
  adopterProfilePath,
  fetchAdopterProfile,
  saveAdopterProfile,
  type AdopterProfile,
} from '../data/adopterProfile';
import { useAuthSession } from '../useAuthSession';
import { useLanguage } from '../useLanguage';
import './AdopterProfile.css';

type Localized = readonly [ro: string, en: string];
type Option = readonly [value: string, ro: string, en: string];
type Field = {
  key: keyof AdopterProfile | 'email';
  title: Localized;
  options?: readonly Option[];
  type?: 'number' | 'textarea';
  span?: boolean;
  autoComplete?: string;
  max?: number;
};

function isApplicable(field: Field, profile: AdopterProfile) {
  return field.key !== 'childrenVisit' || profile.children === '0';
}

const yesNo = [
  ['yes', 'Da', 'Yes'],
  ['no', 'Nu', 'No'],
] as const;

const counts = (min: number, max: number): Option[] =>
  Array.from({ length: max - min + 1 }, (_, index) => {
    const value = String(index + min);
    return [value, value, value];
  });

const sections: { id: string; title: Localized; fields: Field[] }[] = [
  {
    id: 'contact',
    title: ['Date de contact', 'Contact details'],
    fields: [
      {
        key: 'firstName',
        title: ['Prenume', 'First name'],
        autoComplete: 'given-name',
      },
      {
        key: 'lastName',
        title: ['Nume de familie', 'Last name'],
        autoComplete: 'family-name',
      },
      { key: 'email', title: ['Adresă de e-mail', 'Email address'] },
      { key: 'phone', title: ['Telefon mobil', 'Mobile phone'] },
      {
        key: 'address',
        title: ['Adresă completă de domiciliu', 'Full home address'],
        span: true,
        autoComplete: 'street-address',
      },
    ],
  },
  {
    id: 'locuinta',
    title: ['Locuința ta', 'Your home'],
    fields: [
      {
        key: 'housing',
        title: ['Tip de locuință', 'Housing type'],
        options: [
          ['apartment', 'Apartament', 'Apartment'],
          ['house', 'Casă', 'House'],
          ['other', 'Alt tip de locuință', 'Other'],
        ],
      },
      {
        key: 'housingArea',
        title: ['Suprafață utilă (m²)', 'Floor area (m²)'],
        max: 999999.9999,
        type: 'number',
      },
      {
        key: 'outdoorAccess',
        title: [
          'Ai curte sau acces la un spațiu exterior?',
          'Do you have access to outdoor space?',
        ],
        options: yesNo,
      },
    ],
  },
  {
    id: 'familie',
    title: ['Tu și familia ta', 'You and your household'],
    fields: [
      {
        key: 'ageGroup',
        title: ['Grupa de vârstă', 'Age group'],
        options: ['18–24', '25–34', '35–44', '45–54', '55–64', '65+'].map(
          (age): Option => [age, age, age]
        ),
      },
      {
        key: 'occupation',
        title: ['Ocupație', 'Occupation'],
        options: [
          ['employee', 'Angajat(ă)', 'Employed'],
          ['student', 'Student(ă)', 'Student'],
          ['retired', 'Pensionar(ă)', 'Retired'],
          ['unemployed', 'Șomer(ă)', 'Unemployed'],
          ['self-employed', 'Liber-profesionist(ă)', 'Self-employed'],
          ['other', 'Altă ocupație', 'Other'],
        ],
      },
      {
        key: 'householdSize',
        title: [
          'Câte persoane locuiesc în casă?',
          'How many people live in your home?',
        ],
        options: [...counts(1, 5), ['6+', 'Mai mult de 5', 'More than 5']],
      },
      {
        key: 'children',
        title: ['Număr de copii în locuință', 'Children in your household'],
        options: [...counts(0, 5), ['6+', 'Mai mult de 5', 'More than 5']],
      },
      {
        key: 'childrenVisit',
        title: [
          'Vin copii în vizită ocazional?',
          'Do children visit occasionally?',
        ],
        options: yesNo,
      },
      {
        key: 'familyAgrees',
        title: [
          'Toți membrii familiei sunt de acord cu adopția?',
          'Does everyone in the household agree to the adoption?',
        ],
        options: yesNo,
      },
      {
        key: 'canCollect',
        title: [
          'Poți ridica animalul de la centru sau de la familia foster?',
          'Can you collect the animal from the shelter or foster family?',
        ],
        options: yesNo,
      },
    ],
  },
  {
    id: 'conditii-de-trai',
    title: [
      'Condițiile de trai ale animalului',
      'Living arrangements for the animal',
    ],
    fields: [
      {
        key: 'hoursAlone',
        title: [
          'Câte ore pe zi va rămâne singur?',
          'How many hours per day will the animal be alone?',
        ],
        type: 'number',
        max: 24,
      },
      {
        key: 'daysAlone',
        title: [
          'În câte zile pe săptămână va rămâne singur pentru acest interval?',
          'On how many days per week will the animal be alone for that long?',
        ],
        options: counts(0, 7),
      },
      {
        key: 'otherPets',
        title: [
          'Mai ai alte animale în locuință?',
          'Do you have other pets at home?',
        ],
        options: yesNo,
      },
      {
        key: 'placeWhenAlone',
        title: [
          'Unde va sta animalul în lipsa ta?',
          'Where will the animal stay while you are away?',
        ],
        type: 'textarea',
        span: true,
      },
    ],
  },
  {
    id: 'planuri',
    title: ['Planuri după adopție', 'Plans after adoption'],
    fields: [
      {
        key: 'adoptionPlans',
        title: [
          'Cum te vei ocupa de animal după adopție?',
          'How do you plan to care for the animal after adoption?',
        ],
        type: 'textarea',
        span: true,
      },
    ],
  },
];

function ProfileForm({
  email,
  csrfToken,
  initialProfile,
}: {
  email: string;
  csrfToken: string;
  initialProfile: AdopterProfile;
}) {
  const { lang } = useLanguage();
  const en = lang === 'en';
  const translate = ([ro, english]: Localized) => (en ? english : ro);

  const [saved, setSaved] = useState(initialProfile);
  const [draft, setDraft] = useState(saved);
  const [notice, setNotice] = useState<'success' | 'error'>();
  const [saving, setSaving] = useState(false);
  const pendingSave = useRef<AbortController | null>(null);
  useEffect(() => () => pendingSave.current?.abort(), []);
  const dirty = Object.keys(saved).some((key) => {
    const field = key as keyof AdopterProfile;
    return saved[field] !== draft[field];
  });
  const applicableFields = sections
    .flatMap(({ fields }) => fields)
    .filter((field) => isApplicable(field, saved));
  const answered = applicableFields.filter(
    ({ key }) => key === 'email' || Boolean(saved[key].trim())
  ).length;
  const completion = Math.round((answered / applicableFields.length) * 100);

  function update(key: keyof AdopterProfile, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
    setNotice(undefined);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingSave.current || !dirty) return;
    const controller = new AbortController();
    const submitted = {
      ...draft,
      housingArea: draft.housingArea ? String(Number(draft.housingArea)) : '',
      hoursAlone: draft.hoursAlone ? String(Number(draft.hoursAlone)) : '',
      childrenVisit: draft.children === '0' ? draft.childrenVisit : '',
    };
    pendingSave.current = controller;
    setSaving(true);
    setNotice(undefined);
    try {
      await saveAdopterProfile(submitted, csrfToken, controller.signal);
      if (controller.signal.aborted) return;
      setSaved(submitted);
      setDraft((current) => (current === draft ? submitted : current));
      setNotice('success');
    } catch {
      if (!controller.signal.aborted) setNotice('error');
    } finally {
      pendingSave.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  function renderField(field: Field) {
    const { key, options, type, autoComplete, max } = field;
    if (key === 'email') {
      return (
        <input
          id={key}
          type="email"
          autoComplete="email"
          value={email}
          readOnly
        />
      );
    }
    const value = draft[key];
    if (key === 'phone') {
      return (
        <div className="adopter-profile-phone">
          <PhonePrefixSelect
            ariaLabel={en ? 'Country calling code' : 'Prefix de țară'}
            value={draft.phonePrefix}
            onChange={(prefix) => update('phonePrefix', prefix)}
          />
          <input
            id={key}
            type="tel"
            autoComplete="tel-national"
            maxLength={30}
            pattern={String.raw`[0-9 \(\).\-]*`}
            value={value}
            onChange={(event) => update(key, event.target.value)}
          />
        </div>
      );
    }
    if (options) {
      return (
        <select
          id={key}
          value={value}
          onChange={(event) => update(key, event.target.value)}
        >
          <option value="">
            {en ? 'Select an option' : 'Selectează o opțiune'}
          </option>
          {options.map(([id, ro, english]) => (
            <option key={id} value={id}>
              {en ? english : ro}
            </option>
          ))}
        </select>
      );
    }
    if (type === 'textarea') {
      return (
        <textarea
          id={key}
          rows={3}
          maxLength={1500}
          value={value}
          onChange={(event) => update(key, event.target.value)}
        />
      );
    }
    return (
      <input
        id={key}
        type={type ?? 'text'}
        autoComplete={autoComplete}
        min={type === 'number' ? 0 : undefined}
        max={max}
        step={key === 'housingArea' ? 0.0001 : undefined}
        maxLength={
          key === 'address' ? 320 : type === 'number' ? undefined : 100
        }
        value={value}
        onChange={(event) => update(key, event.target.value)}
      />
    );
  }

  return (
    <div className="adopter-profile-page">
      <Header />
      <main className="adopter-profile-main">
        <header className="adopter-profile-hero">
          <div>
            <h1>{en ? 'My profile' : 'Profilul meu'}</h1>
            <p>
              {en
                ? 'Save the details you can reuse when applying for adoption.'
                : 'Salvează datele pe care le vei putea refolosi la completarea unei cereri de adopție.'}
            </p>
          </div>
          <div className="adopter-profile-progress">
            <label htmlFor="profile-completion">
              {en ? 'Profile completion' : 'Profil completat'}{' '}
              <strong>{completion}%</strong>
            </label>
            <progress id="profile-completion" max={100} value={completion} />
          </div>
        </header>

        <div className="adopter-profile-layout">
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

          <form onSubmit={submit} className="adopter-profile-form">
            {sections.map(({ id, title, fields }) => (
              <section
                key={id}
                id={id}
                className="adopter-profile-card"
                aria-labelledby={`${id}-heading`}
              >
                <h2 id={`${id}-heading`}>{translate(title)}</h2>
                <div className="adopter-profile-fields">
                  {fields
                    .filter((field) => isApplicable(field, draft))
                    .map((field) => (
                      <div
                        className={
                          field.span ? 'adopter-profile-field-wide' : undefined
                        }
                        key={field.key}
                      >
                        <label htmlFor={field.key}>
                          {translate(field.title)}
                        </label>
                        {renderField(field)}
                      </div>
                    ))}
                </div>
              </section>
            ))}
            <div className="adopter-profile-actions">
              <button type="submit" disabled={!dirty || saving}>
                {en ? 'Save changes' : 'Salvează modificările'}
              </button>
              <button
                type="button"
                disabled={!dirty || saving}
                onClick={() => {
                  setDraft(saved);
                  setNotice(undefined);
                }}
              >
                {en ? 'Discard changes' : 'Renunță la modificări'}
              </button>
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
      </main>
      <Footer />
    </div>
  );
}

function ProfileStatus({
  loading,
  retry,
}: {
  loading?: boolean;
  retry?: () => void;
}) {
  const { lang } = useLanguage();
  const en = lang === 'en';
  return (
    <div className="adopter-profile-page">
      <Header />
      <main className="adopter-profile-main">
        <h1>{en ? 'My profile' : 'Profilul meu'}</h1>
        {loading ? (
          <p role="status">
            {en ? 'Loading your profile…' : 'Se încarcă profilul…'}
          </p>
        ) : (
          <div className="adopter-profile-actions">
            <p role="alert">
              {en
                ? 'Your profile could not be loaded.'
                : 'Profilul nu a putut fi încărcat.'}
            </p>
            <button type="button" onClick={retry}>
              {en ? 'Try again' : 'Încearcă din nou'}
            </button>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

function LoadProfile({
  email,
  csrfToken,
}: {
  email: string;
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

  if (state === 'loading') return <ProfileStatus loading />;
  if (state === 'error') {
    return (
      <ProfileStatus
        retry={() => {
          setState('loading');
          setAttempt((previous) => previous + 1);
        }}
      />
    );
  }
  return (
    <ProfileForm email={email} csrfToken={csrfToken} initialProfile={state} />
  );
}

export default function MyAdopterProfile() {
  const { user, csrfToken, isCheckingSession } = useAuthSession();
  if (isCheckingSession) return <ProfileStatus loading />;
  if (!user || !csrfToken) {
    return (
      <Navigate to="/login" state={{ returnTo: adopterProfilePath }} replace />
    );
  }
  if (user.role !== 'adopter') return <Navigate to="/" replace />;
  return (
    <LoadProfile key={user.email} email={user.email} csrfToken={csrfToken} />
  );
}
