import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent,
} from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import Footer from '../components/Footer';
import FloatingBtn from '../components/floating-btn';
import { API_BASE_URL } from '../config';
import {
  decodeAdopterProfile,
  emptyAdopterProfile,
  fetchAdopterProfile,
  readLocalProfile,
  type AdopterProfile,
} from '../data/adopterProfile';
import { getPendingIntents } from '../pendingIntent';
import { useAuthSession, type SessionUser } from '../useAuthSession';
import { useLanguage } from '../useLanguage';
import { ProfileField, ProfilePets } from './ProfileFormFields';
import { isApplicable, sections, type Localized } from './adopterProfileFields';
import './AdopterProfile.css';
import './FormularAdoptie.css';

const questionnaire = sections.filter(({ id }) => id !== 'preferinte');
const steps: Localized[] = [
  ['Contact', 'Contact'],
  ['Locuință', 'Housing'],
  ['Familie', 'Household'],
  ['Condiții de trai', 'Living arrangements'],
  ['Planuri', 'Plans'],
  ['Data vizitei', 'Visit date'],
  ['Condiții și semnătură', 'Terms and signature'],
];
const conditions: Localized[] = [
  [
    'Am înțeles că adopția se finalizează prin contract, după evaluarea cererii.',
    'I understand adoption is finalized by contract after the application is reviewed.',
  ],
  [
    'Mă angajez să ofer îngrijire și condiții de trai potrivite speciei.',
    'I agree to provide appropriate care and living conditions.',
  ],
  [
    'Nu voi abandona, vinde sau înstrăina animalul fără acordul centrului.',
    'I will not abandon, sell or transfer the animal without the shelter’s consent.',
  ],
  [
    'Voi oferi vești despre integrarea animalului și voi contacta centrul dacă apar probleme.',
    'I will provide updates and contact the shelter if problems arise.',
  ],
];

interface VisitDraft {
  profile: AdopterProfile;
  email: string;
  date: string;
  time: string;
  message: string;
  signatureName: string;
  signature: string;
  accepted: boolean[];
  step: number;
}

function readDraft(key: string): VisitDraft | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (
      !Number.isInteger(saved.step) ||
      saved.step < 0 ||
      saved.step >= steps.length ||
      !Array.isArray(saved.accepted) ||
      saved.accepted.length !== conditions.length ||
      saved.accepted.some((value: unknown) => typeof value !== 'boolean') ||
      !['email', 'date', 'time', 'message', 'signatureName', 'signature'].every(
        (name) => typeof saved[name] === 'string'
      )
    )
      return null;
    const signature = saved.signature.startsWith('data:image/png;base64,')
      ? saved.signature
      : '';
    return {
      ...saved,
      signature,
      profile: decodeAdopterProfile(saved.profile),
    };
  } catch {
    return null;
  }
}

function dateToday() {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function Signature({
  value,
  onChange,
  en,
}: {
  value: string;
  onChange: (value: string) => void;
  en: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<number | null>(null);
  const drawn = useRef('');
  useEffect(() => {
    const surface = canvas.current;
    const context = surface?.getContext('2d');
    if (!context || !surface || value === drawn.current) return;
    if (!value) {
      context.clearRect(0, 0, surface.width, surface.height);
      drawn.current = '';
      return;
    }
    const image = new Image();
    image.onload = () => {
      context.clearRect(0, 0, surface.width, surface.height);
      context.drawImage(image, 0, 0);
      drawn.current = value;
    };
    image.src = value;
    return () => {
      image.onload = null;
    };
  }, [value]);

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const surface = event.currentTarget;
    const box = surface.getBoundingClientRect();
    return [
      ((event.clientX - box.left) * surface.width) / box.width,
      ((event.clientY - box.top) * surface.height) / box.height,
    ] as const;
  }
  function finish(event: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    drawn.current = event.currentTarget.toDataURL();
    onChange(drawn.current);
  }
  return (
    <div className="preadoption-signature">
      <span>
        {en
          ? 'Draw your signature (optional)'
          : 'Desenează semnătura (opțional)'}
      </span>
      <canvas
        ref={canvas}
        width={480}
        height={132}
        aria-label={
          en ? 'Signature drawing area' : 'Zonă pentru desenarea semnăturii'
        }
        onPointerDown={(event) => {
          if (pointer.current !== null || event.button !== 0) return;
          const context = event.currentTarget.getContext('2d');
          if (!context) return;
          pointer.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          context.strokeStyle = '#3f2c20';
          context.lineWidth = 2;
          context.lineCap = 'round';
          context.beginPath();
          context.moveTo(...point(event));
        }}
        onPointerMove={(event) => {
          if (pointer.current !== event.pointerId) return;
          const context = event.currentTarget.getContext('2d');
          const coordinate = point(event);
          context?.lineTo(...coordinate);
          context?.stroke();
          context?.beginPath();
          context?.moveTo(...coordinate);
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
      />
      <button
        type="button"
        className="preadoption-secondary"
        onClick={() => onChange('')}
        disabled={!value}
      >
        {en ? 'Clear signature' : 'Șterge semnătura'}
      </button>
    </div>
  );
}

function text(...values: unknown[]): string {
  return (
    values
      .find(
        (value): value is string =>
          typeof value === 'string' && Boolean(value.trim())
      )
      ?.trim() ?? ''
  );
}

function VisitForm({
  user,
  animalId,
}: {
  user: SessionUser;
  animalId: string;
}) {
  const { lang } = useLanguage();
  const en = lang === 'en';
  const t = ([ro, english]: Localized) => (en ? english : ro);
  const { state } = useLocation();
  const storageKey = `fureverhome_visit_draft:${encodeURIComponent(user.email)}:${encodeURIComponent(animalId)}`;
  const [stored] = useState(() => readDraft(storageKey));
  const [fromAccount, setFromAccount] = useState(() =>
    decodeAdopterProfile({
      ...emptyAdopterProfile(user),
      ...readLocalProfile(user.email),
    })
  );
  const changedSource = useRef(Boolean(stored));
  const [profile, setProfile] = useState(
    stored?.profile ??
      (fromAccount.autofill === 'yes' ? fromAccount : emptyAdopterProfile())
  );
  const [email, setEmail] = useState(
    stored?.email ?? (fromAccount.autofill === 'yes' ? user.email : '')
  );
  const [visit, setVisit] = useState(() => ({
    date: stored?.date ?? '',
    time: stored?.time ?? '',
    message: stored?.message ?? '',
    signatureName: stored?.signatureName ?? '',
    signature: stored?.signature ?? '',
    accepted: stored?.accepted ?? conditions.map(() => false),
  }));
  const [step, setStep] = useState(stored?.step ?? 0);
  const [notice, setNotice] = useState<'saved' | 'error'>();
  const [mode, setMode] = useState<'blank' | 'account' | 'draft'>(
    stored ? 'draft' : fromAccount.autofill === 'yes' ? 'account' : 'blank'
  );
  const [animalInfo, setAnimalInfo] = useState<Record<string, unknown> | null>(
    null
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const stepNavigation = useRef<HTMLElement>(null);

  useEffect(() => {
    const navigation = stepNavigation.current;
    const activeStep = navigation?.querySelector('[aria-current="step"]');
    if (!navigation || !activeStep) return;

    const bounds = navigation.getBoundingClientRect();
    const active = activeStep.getBoundingClientRect();
    if (active.left < bounds.left)
      navigation.scrollLeft += active.left - bounds.left - 12;
    else if (active.right > bounds.right)
      navigation.scrollLeft += active.right - bounds.right + 12;
  }, [step]);

  useEffect(() => {
    const controller = new AbortController();
    const local = readLocalProfile(user.email);
    fetchAdopterProfile(controller.signal)
      .catch(() => null)
      .then((remote) => {
        if (controller.signal.aborted) return;
        const account = decodeAdopterProfile({
          ...emptyAdopterProfile(user),
          ...remote,
          ...local,
        });
        setFromAccount(account);
        if (!changedSource.current) {
          const prefill = account.autofill === 'yes';
          setProfile(prefill ? account : emptyAdopterProfile());
          setEmail(prefill ? user.email : '');
          setMode(prefill ? 'account' : 'blank');
        }
      });
    return () => controller.abort();
  }, [user]);

  useEffect(() => {
    if (!/^\d+$/.test(animalId)) return;
    const controller = new AbortController();
    fetch(`${API_BASE_URL}/api/animals/${encodeURIComponent(animalId)}`, {
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((animal) => {
        if (!controller.signal.aborted && animal) setAnimalInfo(animal);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [animalId]);

  function switchMode(next: 'blank' | 'account') {
    changedSource.current = true;
    setProfile(next === 'account' ? fromAccount : emptyAdopterProfile());
    setEmail(next === 'account' ? user.email : '');
    setMode(next);
    setNotice(undefined);
  }
  function update<K extends keyof AdopterProfile>(
    key: K,
    value: AdopterProfile[K]
  ) {
    changedSource.current = true;
    setProfile((current) => ({ ...current, [key]: value }));
    setNotice(undefined);
  }
  function goTo(next: number) {
    changedSource.current = true;
    setStep(next);
    setNotice(undefined);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function save() {
    changedSource.current = true;
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({ ...visit, step, profile, email } satisfies VisitDraft)
      );
      setNotice('saved');
    } catch {
      setNotice('error');
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < steps.length - 1) goTo(step + 1);
    else save();
  }

  const context = { ...state?.animal, ...animalInfo };
  const pending = getPendingIntents().find(
    (intent) => intent.type === 'visit' && String(intent.animalId) === animalId
  );
  const animal =
    text(context.name, context.nume, pending?.animalName) ||
    t(['Animalul ales', 'Selected animal']);
  const shelter = text(
    context.shelter,
    context.shelterName,
    context.numeCentru,
    pending?.shelterName
  );
  const location = text(
    context.shelterAddress,
    context.shelterLocation,
    context.address,
    context.location
  );
  const section = questionnaire[step];
  const requiredContact = new Set([
    'firstName',
    'lastName',
    'phone',
    'email',
    'address',
  ]);
  const chosenAt =
    visit.date && visit.time
      ? `${new Intl.DateTimeFormat(en ? 'en-GB' : 'ro-RO', { dateStyle: 'medium' }).format(new Date(visit.date + 'T12:00:00'))}, ${visit.time}`
      : '';
  const fallback = t(['—', '—']);

  return (
    <div className="adopter-profile-page preadoption-page">
      <main className="adopter-profile-main preadoption-main">
        <header className="preadoption-header">
          <h1>{t(['Formular de pre-adopție', 'Pre-adoption form'])}</h1>
          <p>
            {t([
              'Completează detaliile necesare pentru a programa o vizită.',
              'Enter the details needed to arrange a visit.',
            ])}
          </p>
          <p className="preadoption-animal">
            {animal}
            {shelter ? ` · ${shelter}` : ''}
          </p>
        </header>
        <nav
          ref={stepNavigation}
          className="preadoption-steps"
          aria-label={t(['Pașii formularului', 'Form steps'])}
        >
          <ol>
            {steps.map((label, index) => (
              <li key={label[0]}>
                <button
                  type="button"
                  aria-current={index === step ? 'step' : undefined}
                  onClick={() => goTo(index)}
                >
                  <span>{index + 1}</span> {t(label)}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        {step === 0 && (
          <div
            className="preadoption-modes"
            aria-label={t(['Sursa datelor', 'Data source'])}
          >
            <button
              type="button"
              aria-pressed={mode === 'blank'}
              onClick={() => switchMode('blank')}
            >
              {t(['Formular gol', 'Blank form'])}
            </button>
            <button
              type="button"
              aria-pressed={mode === 'account'}
              onClick={() => switchMode('account')}
            >
              {t(['Folosește datele din cont', 'Use account details'])}
            </button>
          </div>
        )}
        <form className="preadoption-form" onSubmit={submit}>
          <section
            className="adopter-profile-card"
            aria-labelledby="preadoption-step-title"
          >
            <h2 id="preadoption-step-title" ref={heading} tabIndex={-1}>
              {section
                ? t(section.title)
                : step === 5
                  ? t([
                      'Alege data și ora vizitei',
                      'Choose a visit date and time',
                    ])
                  : t([
                      'Condiții de adopție și semnătură',
                      'Adoption terms and signature',
                    ])}
            </h2>
            {section ? (
              <>
                <p>{t(section.description)}</p>
                <fieldset className="preadoption-fields">
                  <div className="adopter-profile-fields">
                    {section.fields
                      .filter((field) => isApplicable(field, profile))
                      .map((field) => (
                        <div
                          key={field.key}
                          className={
                            field.span
                              ? 'adopter-profile-field-wide'
                              : undefined
                          }
                        >
                          <ProfileField
                            field={field}
                            source={profile}
                            en={en}
                            email={email}
                            onEmailChange={(value) => {
                              changedSource.current = true;
                              setEmail(value);
                            }}
                            required={
                              section.id === 'contact' &&
                              requiredContact.has(field.key)
                            }
                            update={update}
                          />
                        </div>
                      ))}
                  </div>
                  {section.id === 'conditii-de-trai' &&
                    profile.otherPets === 'yes' && (
                      <ProfilePets
                        source={profile}
                        update={update}
                        en={en}
                        isEditable
                      />
                    )}
                </fieldset>
              </>
            ) : step === 5 ? (
              <>
                <p>
                  {t([
                    'Alege data și ora preferate. Disponibilitatea este confirmată de centru.',
                    'Choose your preferred date and time. The shelter confirms availability.',
                  ])}
                </p>
                <div className="adopter-profile-fields">
                  <div>
                    <label htmlFor="visit-date">
                      {t(['Data preferată', 'Preferred date'])}
                    </label>
                    <input
                      required
                      id="visit-date"
                      type="date"
                      min={dateToday()}
                      value={visit.date}
                      onChange={(event) =>
                        setVisit({ ...visit, date: event.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label htmlFor="visit-time">
                      {t(['Ora preferată', 'Preferred time'])}
                    </label>
                    <input
                      required
                      id="visit-time"
                      type="time"
                      value={visit.time}
                      onChange={(event) =>
                        setVisit({ ...visit, time: event.target.value })
                      }
                    />
                  </div>
                  <div className="adopter-profile-field-wide">
                    <label htmlFor="visit-message">
                      {t([
                        'Mesaj pentru centru (opțional)',
                        'Message for the shelter (optional)',
                      ])}
                    </label>
                    <textarea
                      id="visit-message"
                      rows={3}
                      maxLength={1500}
                      value={visit.message}
                      onChange={(event) =>
                        setVisit({ ...visit, message: event.target.value })
                      }
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <fieldset className="preadoption-fields preadoption-terms">
                  <legend>
                    {t([
                      'Condiții generale de adopție',
                      'General adoption conditions',
                    ])}
                  </legend>
                  {conditions.map((condition, index) => (
                    <label key={condition[0]}>
                      <input
                        type="checkbox"
                        required
                        checked={visit.accepted[index]}
                        onChange={(event) =>
                          setVisit({
                            ...visit,
                            accepted: visit.accepted.map((value, i) =>
                              i === index ? event.target.checked : value
                            ),
                          })
                        }
                      />
                      {t(condition)}
                    </label>
                  ))}
                </fieldset>
                <div className="adopter-profile-fields">
                  <div>
                    <label htmlFor="visit-signature-name">
                      {t([
                        'Numele complet pentru semnătură',
                        'Full name for signature',
                      ])}
                    </label>
                    <input
                      required
                      id="visit-signature-name"
                      maxLength={200}
                      value={visit.signatureName}
                      onChange={(event) =>
                        setVisit({
                          ...visit,
                          signatureName: event.target.value,
                        })
                      }
                    />
                  </div>
                </div>
                <Signature
                  value={visit.signature}
                  en={en}
                  onChange={(signature) =>
                    setVisit((current) => ({ ...current, signature }))
                  }
                />
                <aside className="preadoption-summary">
                  <h3>{t(['Rezumatul vizitei', 'Visit summary'])}</h3>
                  <dl>
                    <div>
                      <dt>{t(['Animal', 'Animal'])}</dt>
                      <dd>{animal}</dd>
                    </div>
                    <div>
                      <dt>{t(['Data și ora', 'Date and time'])}</dt>
                      <dd>{chosenAt || fallback}</dd>
                    </div>
                    <div>
                      <dt>{t(['Centru', 'Shelter'])}</dt>
                      <dd>{shelter || fallback}</dd>
                    </div>
                    <div>
                      <dt>{t(['Locația centrului', 'Shelter location'])}</dt>
                      <dd>{location || fallback}</dd>
                    </div>
                  </dl>
                </aside>
                <p className="preadoption-note">
                  {t([
                    'Poți salva formularul ca ciornă în această filă. Trimiterea cererii și confirmarea vizitei sunt momentan indisponibile.',
                    'You can save the form as a draft in this tab. Sending the application and confirming a visit are currently unavailable.',
                  ])}
                </p>
              </>
            )}
            <div className="preadoption-actions">
              {step > 0 && (
                <button
                  className="preadoption-secondary"
                  type="button"
                  onClick={() => goTo(step - 1)}
                >
                  {t(['Înapoi', 'Back'])}
                </button>
              )}
              {step < 6 && (
                <button
                  className="preadoption-secondary"
                  type="button"
                  onClick={save}
                >
                  {t(['Salvează ciorna', 'Save draft'])}
                </button>
              )}
              <button type="submit" className="preadoption-primary">
                {step < 6
                  ? t(['Pasul următor', 'Next step'])
                  : t(['Salvează ca ciornă', 'Save as draft'])}
              </button>
            </div>
            {notice && (
              <p
                className="preadoption-note"
                role={notice === 'error' ? 'alert' : 'status'}
              >
                {notice === 'saved'
                  ? t([
                      'Ciorna a fost salvată în această filă.',
                      'Draft saved in this tab.',
                    ])
                  : t([
                      'Ciorna nu a putut fi salvată în această filă.',
                      'Could not save the draft in this tab.',
                    ])}
              </p>
            )}
          </section>
        </form>
      </main>
      <Footer />
      <FloatingBtn />
    </div>
  );
}

export default function FormularAdoptie() {
  const { user, isCheckingSession } = useAuthSession();
  const { id } = useParams();
  if (isCheckingSession)
    return (
      <main className="adopter-profile-main" role="status">
        …
      </main>
    );
  if (!id) return <Link to="/catalog">Animale disponibile</Link>;
  if (!user)
    return (
      <Navigate
        to="/login"
        state={{ returnTo: `/formular-adoptie/${encodeURIComponent(id)}` }}
        replace
      />
    );
  if (user.role !== 'adopter') return <Navigate to="/" replace />;
  return <VisitForm key={`${user.email}:${id}`} user={user} animalId={id} />;
}
