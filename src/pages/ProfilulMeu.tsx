import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import Footer from '../components/Footer';
import FloatingBtn from '../components/floating-btn';
import { petFields, ProfileField } from './ProfileFormFields';
import {
  adopterProfilePath,
  emptyAdopterProfile,
  fetchAdopterProfile,
  readLocalProfile,
  writeLocalProfile,
  saveAdopterProfile,
  type AdopterProfile,
} from '../data/adopterProfile';
import { useAuthSession, type SessionUser } from '../useAuthSession';
import { useLanguage } from '../useLanguage';
import {
  isApplicable,
  sections,
  yesNo,
  type Field,
  type Localized,
} from './adopterProfileFields';
import './AdopterProfile.css';

const numberKeys = [
  'housingArea',
  'gardenArea',
  'maxPickupKm',
  'hoursAlone',
] as const;

const OPTIONAL_FIELD_KEYS = new Set<string>([
  'occupationField',
  'experienceDetails',
]);

const HOURS_ALONE_OPTIONS: { value: string; label: Localized }[] = [
  { value: '0', label: ['Deloc / sub 1 oră', 'None / under 1 hour'] },
  { value: '2', label: ['1–3 ore', '1–3 hours'] },
  { value: '5', label: ['4–6 ore', '4–6 hours'] },
  { value: '7', label: ['6–8 ore', '6–8 hours'] },
  { value: '9', label: ['Peste 8 ore', 'Over 8 hours'] },
];

const DAYS_PER_WEEK_OPTIONS = ['0', '1', '2', '3', '4', '5', '6', '7'] as const;

interface LivingConditionsData {
  hasOtherPets: 'yes' | 'no';
  isFirstOfSpecies: 'yes' | 'no';
  petDescriptions: string[];
  petsSterilized: 'yes' | 'no' | 'not_applicable';
  hoursAloneOption: string;
  daysAlonePerWeek: string;
  whereAlone: string;
  outdoorAccess: 'yes' | 'no';
  whereSleep: string;
}

function readLocalLiving(
  email: string,
  profile: AdopterProfile
): LivingConditionsData {
  try {
    const raw = localStorage.getItem(`fureverhome_living_conditions_${email}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        hasOtherPets:
          parsed.hasOtherPets === 'yes' || profile.otherPets === 'yes'
            ? 'yes'
            : 'no',
        isFirstOfSpecies: parsed.isFirstOfSpecies === 'no' ? 'no' : 'yes',
        petDescriptions:
          Array.isArray(parsed.petDescriptions) &&
          parsed.petDescriptions.length > 0
            ? parsed.petDescriptions
            : [''],
        petsSterilized:
          parsed.petsSterilized === 'no' ||
          parsed.petsSterilized === 'not_applicable'
            ? parsed.petsSterilized
            : 'yes',
        hoursAloneOption:
          typeof parsed.hoursAloneOption === 'string' &&
          parsed.hoursAloneOption !== ''
            ? parsed.hoursAloneOption
            : profile.hoursAlone || '',
        daysAlonePerWeek:
          typeof parsed.daysAlonePerWeek === 'string'
            ? parsed.daysAlonePerWeek
            : '',
        whereAlone:
          typeof parsed.whereAlone === 'string' ? parsed.whereAlone : '',
        outdoorAccess: parsed.outdoorAccess === 'yes' ? 'yes' : 'no',
        whereSleep:
          typeof parsed.whereSleep === 'string' ? parsed.whereSleep : '',
      };
    }
  } catch {
    // ignoră erorile de storage
  }

  const existingDescriptions =
    Array.isArray(profile.currentPets) && profile.currentPets.length > 0
      ? profile.currentPets.map((pet) =>
          [pet.species, pet.breed, pet.age, pet.temperament]
            .filter((v) => typeof v === 'string' && v.trim())
            .join(', ')
        )
      : [''];

  return {
    hasOtherPets: profile.otherPets === 'yes' ? 'yes' : 'no',
    isFirstOfSpecies: 'yes',
    petDescriptions:
      existingDescriptions.length > 0 ? existingDescriptions : [''],
    petsSterilized: 'yes',
    hoursAloneOption: profile.hoursAlone || '',
    daysAlonePerWeek: '',
    whereAlone: '',
    outdoorAccess: 'no',
    whereSleep: '',
  };
}

function writeLocalLiving(email: string, data: LivingConditionsData): void {
  try {
    localStorage.setItem(
      `fureverhome_living_conditions_${email}`,
      JSON.stringify(data)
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

function LivingConditionsInteractive({
  value,
  onChange,
  disabled,
  en,
}: {
  value: LivingConditionsData;
  onChange: (next: LivingConditionsData) => void;
  disabled: boolean;
  en: boolean;
}) {
  const t = ([ro, english]: Localized) => (en ? english : ro);

  function updatePetLine(index: number, textValue: string) {
    if (disabled) return;
    const updated = value.petDescriptions.map((item, i) =>
      i === index ? textValue : item
    );
    onChange({ ...value, petDescriptions: updated });
  }

  function addPetLine() {
    if (disabled || value.petDescriptions.length >= 15) return;
    onChange({
      ...value,
      petDescriptions: [...value.petDescriptions, ''],
    });
  }

  function removePetLine(index: number) {
    if (disabled) return;
    const next = value.petDescriptions.filter((_, i) => i !== index);
    onChange({
      ...value,
      petDescriptions: next.length > 0 ? next : [''],
    });
  }

  return (
    <div className="living-step">
      {/* Rândul 1: 2 comutatoare Da / Nu */}
      <div className="living-top-toggles">
        <div className="living-toggle-group">
          <span className="living-field-label">
            {t([
              'Mai ai și alte animale de companie?',
              'Do you have any other pets?',
            ])}
          </span>
          <div className="living-segmented" role="group">
            <button
              type="button"
              disabled={disabled}
              aria-pressed={value.hasOtherPets === 'yes'}
              className={value.hasOtherPets === 'yes' ? 'is-active' : ''}
              onClick={() => onChange({ ...value, hasOtherPets: 'yes' })}
            >
              {t(['Da', 'Yes'])}
            </button>
            <button
              type="button"
              disabled={disabled}
              aria-pressed={value.hasOtherPets === 'no'}
              className={value.hasOtherPets === 'no' ? 'is-active' : ''}
              onClick={() => onChange({ ...value, hasOtherPets: 'no' })}
            >
              {t(['Nu', 'No'])}
            </button>
          </div>
        </div>

        <div className="living-toggle-group">
          <span className="living-field-label">
            {t([
              'Este primul tău animal din această specie?',
              'Is this your first pet of this species?',
            ])}
          </span>
          <div className="living-segmented" role="group">
            <button
              type="button"
              disabled={disabled}
              aria-pressed={value.isFirstOfSpecies === 'yes'}
              className={value.isFirstOfSpecies === 'yes' ? 'is-active' : ''}
              onClick={() => onChange({ ...value, isFirstOfSpecies: 'yes' })}
            >
              {t(['Da', 'Yes'])}
            </button>
            <button
              type="button"
              disabled={disabled}
              aria-pressed={value.isFirstOfSpecies === 'no'}
              className={value.isFirstOfSpecies === 'no' ? 'is-active' : ''}
              onClick={() => onChange({ ...value, isFirstOfSpecies: 'no' })}
            >
              {t(['Nu', 'No'])}
            </button>
          </div>
        </div>
      </div>

      {/* Caseta condițională când userul alege „Da” la alte animale */}
      {value.hasOtherPets === 'yes' && (
        <div className="living-subcard living-pets-box">
          <div className="living-pets-box-top">
            <label htmlFor="profile-living-pet-0" className="living-field-label">
              {t([
                'Specifică detaliile fiecărui animal (specie, rasă, vârstă, sex, temperament):',
                'Specify details for each pet (species, breed, age, sex, temperament):',
              ])}
            </label>
            {!disabled && (
              <button
                type="button"
                className="living-add-pet-link"
                onClick={addPetLine}
              >
                + {t(['Adaugă încă un animal', 'Add another pet'])}
              </button>
            )}
          </div>

          <div className="living-pet-inputs-stack">
            {value.petDescriptions.map((desc, index) => (
              <div key={index} className="living-pet-input-row">
                <input
                  id={`profile-living-pet-${index}`}
                  type="text"
                  disabled={disabled}
                  maxLength={240}
                  value={desc}
                  placeholder={t([
                    'ex: Pisică, Europeană, 3 ani, Femelă, liniștită',
                    'e.g. Cat, European Shorthair, 3 years, Female, calm',
                  ])}
                  onChange={(e) => updatePetLine(index, e.target.value)}
                />
                {!disabled && value.petDescriptions.length > 1 && (
                  <button
                    type="button"
                    className="living-remove-pet-btn"
                    onClick={() => removePetLine(index)}
                    aria-label={t(['Elimină rândul', 'Remove row'])}
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="living-sterilized-row">
            <span className="living-field-label">
              {t([
                'Sunt sterilizate / castrate?',
                'Are they neutered / spayed?',
              ])}
            </span>
            <div className="living-segmented" role="group">
              <button
                type="button"
                disabled={disabled}
                aria-pressed={value.petsSterilized === 'yes'}
                className={value.petsSterilized === 'yes' ? 'is-active' : ''}
                onClick={() => onChange({ ...value, petsSterilized: 'yes' })}
              >
                {t(['Da', 'Yes'])}
              </button>
              <button
                type="button"
                disabled={disabled}
                aria-pressed={value.petsSterilized === 'no'}
                className={value.petsSterilized === 'no' ? 'is-active' : ''}
                onClick={() => onChange({ ...value, petsSterilized: 'no' })}
              >
                {t(['Nu', 'No'])}
              </button>
              <button
                type="button"
                disabled={disabled}
                aria-pressed={value.petsSterilized === 'not_applicable'}
                className={
                  value.petsSterilized === 'not_applicable' ? 'is-active' : ''
                }
                onClick={() =>
                  onChange({ ...value, petsSterilized: 'not_applicable' })
                }
              >
                {t([
                  'Nu este cazul pentru specie',
                  'Not applicable for species',
                ])}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cardul „Timpul petrecut singur acasă” */}
      <div className="living-subcard living-alone-card">
        <div className="living-alone-title-row">
          <span className="living-clock-icon" aria-hidden="true">
            ⏱
          </span>
          <h3>
            {t([
              'Timpul petrecut singur acasă',
              'Time spent alone at home',
            ])}
          </h3>
        </div>

        <div className="living-alone-block">
          <span className="living-field-label">
            {t([
              'A. Câte ore pe zi va rămâne animalul singur acasă?',
              'A. How many hours per day will the pet stay alone at home?',
            ])}
          </span>
          <div className="living-pills-row">
            {HOURS_ALONE_OPTIONS.map((opt) => {
              const selected = value.hoursAloneOption === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={disabled}
                  aria-pressed={selected}
                  className={`living-choice-pill ${selected ? 'is-selected' : ''}`}
                  onClick={() =>
                    onChange({ ...value, hoursAloneOption: opt.value })
                  }
                >
                  {t(opt.label)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="living-alone-block">
          <span className="living-field-label">
            {t([
              'B. În câte zile pe săptămână va rămâne singur pentru acest interval?',
              'B. How many days per week will it stay alone for this interval?',
            ])}
          </span>
          <div className="living-days-row">
            {DAYS_PER_WEEK_OPTIONS.map((dayCount) => {
              const selected = value.daysAlonePerWeek === dayCount;
              return (
                <button
                  key={dayCount}
                  type="button"
                  disabled={disabled}
                  aria-pressed={selected}
                  className={`living-day-pill ${selected ? 'is-selected' : ''}`}
                  onClick={() =>
                    onChange({ ...value, daysAlonePerWeek: dayCount })
                  }
                >
                  {dayCount}
                </button>
              );
            })}
            <span className="living-days-suffix">
              {t(['zile / săptămână', 'days / week'])}
            </span>
          </div>
          <p className="living-helper-text">
            {t([
              'ex: 5 zile/săptămână dacă lucrezi la birou de luni până vineri.',
              'e.g. 5 days/week if you work at the office Monday through Friday.',
            ])}
          </p>
        </div>
      </div>

      {/* Întrebările de sub card */}
      <div className="living-bottom-fields">
        <div className="living-text-field">
          <label
            htmlFor="profile-living-where-alone"
            className="living-field-label"
          >
            {t([
              'Unde va sta animalul în lipsa ta?',
              'Where will the pet stay while you are away?',
            ])}
          </label>
          <input
            id="profile-living-where-alone"
            type="text"
            disabled={disabled}
            maxLength={300}
            value={value.whereAlone}
            placeholder={t([
              'ex: Acces liber în locuință / într-o cameră dedicată / în țarc sau spațiu securizat adaptat speciei',
              'e.g. Free indoor access / dedicated room / secure species-appropriate enclosure',
            ])}
            onChange={(e) =>
              onChange({ ...value, whereAlone: e.target.value })
            }
          />
        </div>

        <div className="living-toggle-group">
          <span className="living-field-label">
            {t([
              'Va avea acces în exterior (curte / balcon securizat / volieră) în lipsa ta?',
              'Will it have outdoor access (yard / secured balcony / aviary) while you are away?',
            ])}
          </span>
          <div className="living-segmented" role="group">
            <button
              type="button"
              disabled={disabled}
              aria-pressed={value.outdoorAccess === 'yes'}
              className={value.outdoorAccess === 'yes' ? 'is-active' : ''}
              onClick={() => onChange({ ...value, outdoorAccess: 'yes' })}
            >
              {t(['Da', 'Yes'])}
            </button>
            <button
              type="button"
              disabled={disabled}
              aria-pressed={value.outdoorAccess === 'no'}
              className={value.outdoorAccess === 'no' ? 'is-active' : ''}
              onClick={() => onChange({ ...value, outdoorAccess: 'no' })}
            >
              {t(['Nu', 'No'])}
            </button>
          </div>
        </div>

        <div className="living-text-field">
          <label
            htmlFor="profile-living-where-sleep"
            className="living-field-label"
          >
            {t([
              'Unde va dormi animalul pe timpul nopții?',
              'Where will the pet sleep at night?',
            ])}
          </label>
          <input
            id="profile-living-where-sleep"
            type="text"
            disabled={disabled}
            maxLength={300}
            value={value.whereSleep}
            placeholder={t([
              'ex: În culcușul propriu, în camera de zi sau în spațiul amenajat speciei',
              'e.g. In its own bed, in the living room, or in a species-adapted area',
            ])}
            onChange={(e) =>
              onChange({ ...value, whereSleep: e.target.value })
            }
          />
        </div>
      </div>
    </div>
  );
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
  const [savedLiving, setSavedLiving] = useState<LivingConditionsData>(() =>
    readLocalLiving(email, initial)
  );
  const [draftLiving, setDraftLiving] = useState<LivingConditionsData>(() =>
    readLocalLiving(email, initial)
  );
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

  const dirty =
    JSON.stringify(saved) !== JSON.stringify(draft) ||
    JSON.stringify(savedLiving) !== JSON.stringify(draftLiving);

  const standardFields = sections
    .filter(({ id }) => id !== 'conditii-de-trai')
    .flatMap(({ fields }) => fields)
    .filter(
      (field) =>
        field.type !== 'checkbox' &&
        !OPTIONAL_FIELD_KEYS.has(field.key) &&
        isApplicable(field, saved)
    );

  const standardAnswered = standardFields.filter(({ key }) =>
    key === 'email'
      ? Boolean(email)
      : key === 'speciesInterest'
        ? saved.speciesInterest.length > 0
        : Boolean(saved[key]?.trim())
  ).length;

  const livingTotal = 3;
  const livingAnswered = [
    savedLiving.hoursAloneOption,
    savedLiving.whereAlone.trim(),
    savedLiving.whereSleep.trim(),
  ].filter(Boolean).length;

  const totalRequired = standardFields.length + livingTotal;
  const totalAnswered = standardAnswered + livingAnswered;

  const completion =
    totalRequired > 0 ? Math.round((totalAnswered * 100) / totalRequired) : 0;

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

    if (section.id === 'conditii-de-trai') {
      return Boolean(
        savedLiving.hoursAloneOption &&
          savedLiving.whereAlone.trim() &&
          savedLiving.whereSleep.trim()
      );
    }

    const applicable = section.fields.filter(
      (field) =>
        field.type !== 'checkbox' &&
        !OPTIONAL_FIELD_KEYS.has(field.key) &&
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

  function updateLiving(next: LivingConditionsData) {
    setDraftLiving(next);
    setDraft((current) => ({
      ...current,
      otherPets: next.hasOtherPets,
      hoursAlone: next.hoursAloneOption,
      currentPets:
        next.hasOtherPets === 'yes'
          ? next.petDescriptions
              .filter((line) => line.trim() !== '')
              .map((line) => ({
                species: line.trim(),
                breed: '',
                age: '',
                sex: '',
                sterilized:
                  next.petsSterilized === 'not_applicable'
                    ? ''
                    : next.petsSterilized,
                temperament: '',
              }))
          : [],
    }));
    setSectionNotice(null);
  }

  function startEditingSection(sectionId: string) {
    if (saving) return;
    setDraft(saved);
    setDraftLiving(savedLiving);
    setSectionNotice(null);
    setEditingSectionId(sectionId);
    setActiveNavId(sectionId);
  }

  function cancelEditingSection() {
    if (saving) return;
    setDraft(saved);
    setDraftLiving(savedLiving);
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
      writeLocalLiving(email, draftLiving);
      setSaved(submitted);
      setDraft(submitted);
      setSavedLiving(draftLiving);
      setEditingSectionId(null);
      setSectionNotice({ sectionId, type: 'success' });
    } catch {
      if (!controller.signal.aborted) {
        writeLocalProfile(email, submitted);
        writeLocalLiving(email, draftLiving);
        setSaved(submitted);
        setDraft(submitted);
        setSavedLiving(draftLiving);
        setEditingSectionId(null);
        setSectionNotice({ sectionId, type: 'local' });
      }
    } finally {
      pendingSave.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  // Filtrează speciile de interes să arate doar Câini, Pisici și Altele
  function normalizeFieldOptions(field: Field): Field {
    if (field.key !== 'speciesInterest' || !field.options) return field;
    const filtered = field.options.filter(([val]) =>
      [
        'dog',
        'dogs',
        'caine',
        'caini',
        'cat',
        'cats',
        'pisica',
        'pisici',
        'other',
        'altele',
      ].includes(val.toLowerCase())
    );
    return {
      ...field,
      options:
        filtered.length > 0
          ? filtered
          : ([
              ['dog', 'Câini', 'Dogs'],
              ['cat', 'Pisici', 'Cats'],
              ['other', 'Altele', 'Other'],
            ] as const),
    };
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

          {/* COLOANA DREAPTA: TOATE SECȚIUNILE */}
          <div className="adopter-profile-form">
            {sections.map(({ id, title, description, fields }, idx) => {
              const isEditingThis = editingSectionId === id;
              const isComplete = isSectionComplete(idx);
              const activeSource = isEditingThis ? draft : saved;
              const activeLiving = isEditingThis ? draftLiving : savedLiving;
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
                        <h2 id={`${id}-heading`}>
                          {id === 'conditii-de-trai'
                            ? translate([
                                'Condițiile de trai ale animalului',
                                'Animal living conditions',
                              ])
                            : translate(title)}
                        </h2>
                        <p className="adopter-profile-card-desc">
                          {id === 'conditii-de-trai'
                            ? translate([
                                'Întrebări universale, aplicabile oricărei specii',
                                'Universal questions applicable to any species',
                              ])
                            : translate(description)}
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

                  {/* Corp secțiune */}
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

                      {id === 'conditii-de-trai' ? (
                        <LivingConditionsInteractive
                          value={activeLiving}
                          onChange={updateLiving}
                          disabled={!isEditingThis || saving}
                          en={en}
                        />
                      ) : (
                        <div className="adopter-profile-fields">
                          {applicableFields.map((rawField) => {
                            const field = normalizeFieldOptions(rawField);
                            return (
                              <div
                                className={
                                  field.span
                                    ? 'adopter-profile-field-wide'
                                    : undefined
                                }
                                key={field.key}
                              >
                                <ProfileField
                                  field={field}
                                  source={activeSource}
                                  update={update}
                                  en={en}
                                  email={email}
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}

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
    state === 'error' ? (localFallback ?? emptyAdopterProfile(user)) : state;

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