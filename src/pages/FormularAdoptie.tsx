import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent,
} from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import Footer from '../components/Footer';
import FloatingBtn from '../components/floating-btn';
import { API_BASE_URL } from '../config';
import {
  decodeAdopterProfile,
  emptyAdopterProfile,
  fetchAdopterProfile,
  readLocalProfile,
  saveAdopterProfile,
  writeLocalProfile,
  type AdopterProfile,
} from '../data/adopterProfile';
import { getPendingIntents } from '../pendingIntent';
import { useAuthSession, type SessionUser } from '../useAuthSession';
import { useLanguage } from '../useLanguage';
import { ProfileField } from './ProfileFormFields';
import { isApplicable, sections, type Localized } from './adopterProfileFields';
import './AdopterProfile.css';
import './FormularAdoptie.css';

import {
  createAdoptionRequestOnApi,
  removeVisitIntentFromStorage,
  type CreateAdoptionRequestPayload,
} from '../features/requests/services/requestsApi';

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

const conditions: {
  ro: React.ReactNode;
  en: React.ReactNode;
}[] = [
  {
    ro: (
      <>
        Înțeleg că după evaluarea formularului poate avea loc o{' '}
        <strong>vizită de pre-adopție</strong>, iar adopția se finalizează prin
        semnarea <strong>contractului de adopție</strong> (cu act de identitate,
        adoptator major).
      </>
    ),
    en: (
      <>
        I understand that after application review a{' '}
        <strong>pre-adoption visit</strong> may take place, and adoption is
        finalized by signing the <strong>adoption contract</strong> (with ID,
        adult adopter).
      </>
    ),
  },
  {
    ro: (
      <>
        Mă angajez să ofer <strong>îngrijire medicală responsabilă</strong>,
        condiții adecvate speciei și să respect cerințele de{' '}
        <strong>sterilizare/castrare</strong> (unde este aplicabil speciei),
        fără reproducere necontrolată.
      </>
    ),
    en: (
      <>
        I agree to provide <strong>responsible medical care</strong>,
        species-appropriate living conditions and respect{' '}
        <strong>spay/neuter</strong> requirements (where applicable), without
        uncontrolled breeding.
      </>
    ),
  },
  {
    ro: (
      <>
        <strong>Nu voi vinde, abandona sau înstrăina animalul</strong> fără
        notificarea și acordul prealabil al centrului.
      </>
    ),
    en: (
      <>
        <strong>I will not sell, abandon or transfer the animal</strong>{' '}
        without prior notice and consent from the shelter.
      </>
    ),
  },
  {
    ro: (
      <>
        Sunt de acord să ofer <strong>vești periodice</strong> despre integrarea
        animalului și să contactez centrul cu prioritate în cazul oricărei
        probleme.
      </>
    ),
    en: (
      <>
        I agree to provide <strong>periodic updates</strong> on the animal’s
        integration and contact the shelter first if any issue arises.
      </>
    ),
  },
];

const HOURS_ALONE_OPTIONS: { value: string; label: Localized }[] = [
  { value: '0', label: ['Deloc / sub 1 oră', 'None / under 1 hour'] },
  { value: '2', label: ['1–3 ore', '1–3 hours'] },
  { value: '5', label: ['4–6 ore', '4–6 hours'] },
  { value: '7', label: ['6–8 ore', '6–8 hours'] },
  { value: '9', label: ['Peste 8 ore', 'Over 8 hours'] },
];

const DAYS_PER_WEEK_OPTIONS = ['1', '2', '3', '4', '5', '6', '7'] as const;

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
  saveToAccount: boolean;
}

interface VisitDraft {
  profile: AdopterProfile;
  living?: LivingConditionsData;
  email: string;
  date: string;
  time: string;
  message: string;
  signatureName: string;
  signature: string;
  accepted: boolean[];
  step: number;
}

interface TimeSlotOption {
  time: string;
  available: boolean;
}

interface DaySchedule {
  dateStr: string;
  dayNumber: number;
  status: 'available' | 'full' | 'closed';
  slots: TimeSlotOption[];
}

interface DayHoursWindow {
  startMinutes: number;
  endMinutes: number;
}

const DAY_NAME_TO_WEEKDAY: Record<string, number> = {
  duminica: 0,
  duminică: 0,
  dum: 0,
  d: 0,
  sunday: 0,
  sun: 0,
  luni: 1,
  lun: 1,
  l: 1,
  monday: 1,
  mon: 1,
  marti: 2,
  marți: 2,
  mar: 2,
  ma: 2,
  tuesday: 2,
  tue: 2,
  miercuri: 3,
  mie: 3,
  mi: 3,
  wednesday: 3,
  wed: 3,
  joi: 4,
  j: 4,
  thursday: 4,
  thu: 4,
  vineri: 5,
  vin: 5,
  v: 5,
  friday: 5,
  fri: 5,
  sambata: 6,
  sâmbătă: 6,
  sam: 6,
  s: 6,
  saturday: 6,
  sat: 6,
};

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

function buildInitialLiving(profile: AdopterProfile): LivingConditionsData {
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
    saveToAccount: true,
  };
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function toIsoDate(year: number, monthZeroBased: number, day: number): string {
  return `${year}-${pad2(monthZeroBased + 1)}-${pad2(day)}`;
}

function dateToday(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function parseTimeToMinutes(raw: string): number | null {
  const match = raw.trim().match(/^(\d{1,2})(?::(\d{2}))?$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = match[2] ? Number(match[2]) : 0;
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (hours < 0 || hours > 24 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function formatMinutesToHHMM(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

function parseShelterWeeklySchedule(
  scheduleRaw?: string | null
): Record<number, DayHoursWindow | null> {
  const defaultMap: Record<number, DayHoursWindow | null> = {
    0: null,
    1: { startMinutes: 10 * 60, endMinutes: 17 * 60 + 30 },
    2: { startMinutes: 10 * 60, endMinutes: 17 * 60 + 30 },
    3: { startMinutes: 10 * 60, endMinutes: 17 * 60 + 30 },
    4: { startMinutes: 10 * 60, endMinutes: 17 * 60 + 30 },
    5: { startMinutes: 10 * 60, endMinutes: 17 * 60 + 30 },
    6: null,
  };

  const textVal = (scheduleRaw ?? '').trim();
  if (!textVal) return defaultMap;

  const lowerFull = textVal.toLowerCase();
  if (lowerFull.includes('non-stop') || lowerFull.includes('24/7')) {
    const allOpen: Record<number, DayHoursWindow | null> = {};
    for (const wd of WEEKDAY_ORDER) {
      allOpen[wd] = { startMinutes: 9 * 60, endMinutes: 18 * 60 };
    }
    return allOpen;
  }

  const parsedMap: Record<number, DayHoursWindow | null> = {
    0: null,
    1: null,
    2: null,
    3: null,
    4: null,
    5: null,
    6: null,
  };

  let matchedAnySegment = false;
  const segments = textVal
    .split(/[;\n|]+|,(?=\s*[a-zăâîșțA-ZĂÂÎȘȚ])/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const segment of segments) {
    const segLower = segment.toLowerCase();
    const isClosedSegment =
      segLower.includes('inchis') ||
      segLower.includes('închis') ||
      segLower.includes('closed');

    const timeRangeMatch = segment.match(
      /(\d{1,2}(?::\d{2})?)\s*[-–—]\s*(\d{1,2}(?::\d{2})?)/
    );
    const startMin = timeRangeMatch ? parseTimeToMinutes(timeRangeMatch[1]) : null;
    const endMin = timeRangeMatch ? parseTimeToMinutes(timeRangeMatch[2]) : null;

    const daysPart = timeRangeMatch
      ? segment.slice(0, timeRangeMatch.index).replace(/[:\-–—\s]+$/g, '')
      : segment.replace(/[:\-–—\s]+$/g, '');

    const targetWeekdays = new Set<number>();

    const rangeMatch = daysPart
      .toLowerCase()
      .match(/([a-zăâîșț]+)\s*[-–—]\s*([a-zăâîșț]+)/);

    if (
      rangeMatch &&
      DAY_NAME_TO_WEEKDAY[rangeMatch[1]] !== undefined &&
      DAY_NAME_TO_WEEKDAY[rangeMatch[2]] !== undefined
    ) {
      const startWd = DAY_NAME_TO_WEEKDAY[rangeMatch[1]];
      const endWd = DAY_NAME_TO_WEEKDAY[rangeMatch[2]];
      const startIdx = WEEKDAY_ORDER.indexOf(
        startWd as (typeof WEEKDAY_ORDER)[number]
      );
      const endIdx = WEEKDAY_ORDER.indexOf(
        endWd as (typeof WEEKDAY_ORDER)[number]
      );
      if (startIdx !== -1 && endIdx !== -1) {
        if (startIdx <= endIdx) {
          for (let i = startIdx; i <= endIdx; i += 1) {
            targetWeekdays.add(WEEKDAY_ORDER[i]);
          }
        } else {
          for (let i = startIdx; i < WEEKDAY_ORDER.length; i += 1) {
            targetWeekdays.add(WEEKDAY_ORDER[i]);
          }
          for (let i = 0; i <= endIdx; i += 1) {
            targetWeekdays.add(WEEKDAY_ORDER[i]);
          }
        }
      }
    } else {
      const tokens = daysPart
        .toLowerCase()
        .split(/[\s,/&]+/)
        .map((tok) => tok.trim())
        .filter(Boolean);
      for (const tok of tokens) {
        if (DAY_NAME_TO_WEEKDAY[tok] !== undefined) {
          targetWeekdays.add(DAY_NAME_TO_WEEKDAY[tok]);
        }
      }
    }

    if (
      targetWeekdays.size === 0 &&
      startMin !== null &&
      endMin !== null &&
      endMin > startMin
    ) {
      [1, 2, 3, 4, 5].forEach((wd) => targetWeekdays.add(wd));
    }

    if (targetWeekdays.size > 0) {
      matchedAnySegment = true;
      for (const wd of targetWeekdays) {
        if (
          isClosedSegment ||
          startMin === null ||
          endMin === null ||
          endMin <= startMin
        ) {
          parsedMap[wd] = null;
        } else {
          parsedMap[wd] = { startMinutes: startMin, endMinutes: endMin };
        }
      }
    }
  }

  return matchedAnySegment ? parsedMap : defaultMap;
}

function generateSlotsForWindow(window: DayHoursWindow): string[] {
  const span = window.endMinutes - window.startMinutes;
  if (span < 45) return [formatMinutesToHHMM(window.startMinutes)];

  // Intervale de 1h – 1h30 în funcție de durata programului zilei
  const stepMinutes = span >= 300 ? 90 : span >= 150 ? 75 : 60;
  const lastSlotStart = window.endMinutes - 45;
  const slots: string[] = [];

  for (
    let current = window.startMinutes;
    current <= lastSlotStart;
    current += stepMinutes
  ) {
    slots.push(formatMinutesToHHMM(current));
  }

  return slots.length > 0 ? slots : [formatMinutesToHHMM(window.startMinutes)];
}

function buildScheduleFromShelterHours(
  year: number,
  monthZeroBased: number,
  weeklySchedule: Record<number, DayHoursWindow | null>,
  bookedByDate: Record<string, Set<string>>
): Record<string, DaySchedule> {
  const daysInMonth = new Date(year, monthZeroBased + 1, 0).getDate();
  const todayStr = dateToday();
  const now = new Date();
  const currentMinutesToday = now.getHours() * 60 + now.getMinutes();

  const result: Record<string, DaySchedule> = {};

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateObj = new Date(year, monthZeroBased, day, 12, 0, 0);
    const dateStr = toIsoDate(year, monthZeroBased, day);
    const weekday = dateObj.getDay();
    const hoursWindow = weeklySchedule[weekday] ?? null;

    if (dateStr < todayStr || !hoursWindow) {
      result[dateStr] = {
        dateStr,
        dayNumber: day,
        status: 'closed',
        slots: [],
      };
      continue;
    }

    const rawSlots = generateSlotsForWindow(hoursWindow);
    const bookedSet = bookedByDate[dateStr] ?? new Set<string>();

    const slots: TimeSlotOption[] = rawSlots.map((time) => {
      const slotMin = parseTimeToMinutes(time) ?? 0;
      const isPastToday =
        dateStr === todayStr && slotMin <= currentMinutesToday + 30;
      const isBooked = bookedSet.has(time);
      return {
        time,
        available: !isPastToday && !isBooked,
      };
    });

    const hasAnyAvailable = slots.some((s) => s.available);

    result[dateStr] = {
      dateStr,
      dayNumber: day,
      status: hasAnyAvailable ? 'available' : 'full',
      slots,
    };
  }

  return result;
}

function LivingConditionsStep({
  value,
  onChange,
  disabled = false,
  headerAction,
  en,
}: {
  value: LivingConditionsData;
  onChange: (next: LivingConditionsData) => void;
  disabled?: boolean;
  headerAction?: React.ReactNode;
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
      {/* Header cu bulina 4 */}
      <div className="adopter-profile-card-header">
        <div className="adopter-profile-card-heading-group">
          <span className="adopter-profile-step-circle is-complete">4</span>
          <div>
            <h2>
              {t([
                'Condițiile de trai ale animalului',
                'Animal living conditions',
              ])}
            </h2>
            <p className="adopter-profile-card-desc">
              {t([
                'Întrebări universale, aplicabile oricărei specii',
                'Universal questions applicable to any species',
              ])}
            </p>
          </div>
        </div>
        {headerAction}
      </div>

      <fieldset
        disabled={disabled}
        style={{ border: 'none', padding: 0, margin: 0, minWidth: 0 }}
      >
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
              <label htmlFor="living-pet-0" className="living-field-label">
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
                    id={`living-pet-${index}`}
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
            <label htmlFor="living-where-alone" className="living-field-label">
              {t([
                'Unde va sta animalul în lipsa ta?',
                'Where will the pet stay while you are away?',
              ])}
            </label>
            <input
              id="living-where-alone"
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
            <label htmlFor="living-where-sleep" className="living-field-label">
              {t([
                'Unde va dormi animalul pe timpul nopții?',
                'Where will the pet sleep at night?',
              ])}
            </label>
            <input
              id="living-where-sleep"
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
      </fieldset>
    </div>
  );
}

function VisitScheduler({
  shelterName,
  shelterSchedule,
  animalId,
  selectedDate,
  selectedTime,
  message,
  onSelectDateTime,
  onMessageChange,
  validationError,
  en,
}: {
  shelterName: string;
  shelterSchedule?: string | null;
  animalId: string;
  selectedDate: string;
  selectedTime: string;
  message: string;
  onSelectDateTime: (date: string, time: string) => void;
  onMessageChange: (value: string) => void;
  validationError?: string;
  en: boolean;
}) {
  const initialDateObj = useMemo(() => {
    if (selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
      return new Date(`${selectedDate}T12:00:00`);
    }
    return new Date();
  }, [selectedDate]);

  const [viewYear, setViewYear] = useState(initialDateObj.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDateObj.getMonth());
  const [remoteSchedule, setRemoteSchedule] = useState<
    Record<string, DaySchedule>
  >({});
  const [bookedByDate, setBookedByDate] = useState<Record<string, Set<string>>>(
    {}
  );

  const monthKey = `${viewYear}-${pad2(viewMonth + 1)}`;

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      fetch(
        `${API_BASE_URL}/api/animals/${encodeURIComponent(animalId)}/availability?month=${monthKey}`,
        { signal: controller.signal }
      )
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
      fetch(`${API_BASE_URL}/api/adoption-requests`, {
        credentials: 'include',
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
    ]).then(([availData, requestsData]) => {
      if (controller.signal.aborted) return;

      if (availData && typeof availData === 'object' && availData.days) {
        setRemoteSchedule(availData.days);
      } else {
        setRemoteSchedule({});
      }

      const nextBooked: Record<string, Set<string>> = {};
      if (Array.isArray(requestsData)) {
        for (const req of requestsData) {
          const st = String(req?.status ?? '').toLowerCase();
          if (
            st === 'cancelled' ||
            st === 'anulata' ||
            st === 'rejected' ||
            st === 'respinsa'
          ) {
            continue;
          }
          const d = String(req?.visitDate ?? req?.data_vizita ?? '').trim();
          const t = String(req?.visitTime ?? req?.ora_vizita ?? '')
            .trim()
            .slice(0, 5);
          if (/^\d{4}-\d{2}-\d{2}$/.test(d) && /^\d{2}:\d{2}$/.test(t)) {
            if (!nextBooked[d]) nextBooked[d] = new Set();
            nextBooked[d].add(t);
          }
        }
      }
      setBookedByDate(nextBooked);
    });

    return () => controller.abort();
  }, [animalId, monthKey]);

  const weeklySchedule = useMemo(
    () => parseShelterWeeklySchedule(shelterSchedule),
    [shelterSchedule]
  );

  const monthSchedule = useMemo(() => {
    const computed = buildScheduleFromShelterHours(
      viewYear,
      viewMonth,
      weeklySchedule,
      bookedByDate
    );
    return { ...computed, ...remoteSchedule };
  }, [viewYear, viewMonth, weeklySchedule, bookedByDate, remoteSchedule]);

  useEffect(() => {
    if (selectedDate && monthSchedule[selectedDate]?.status === 'available') {
      return;
    }
    const firstAvailable = Object.values(monthSchedule).find(
      (d) => d.status === 'available'
    );
    if (firstAvailable && !selectedDate) {
      onSelectDateTime(firstAvailable.dateStr, '');
    }
  }, [monthSchedule, selectedDate, onSelectDateTime]);

  const monthTitle = useMemo(() => {
    const label = new Intl.DateTimeFormat(en ? 'en-GB' : 'ro-RO', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(viewYear, viewMonth, 1, 12, 0, 0));
    return label.charAt(0).toUpperCase() + label.slice(1);
  }, [viewYear, viewMonth, en]);

  const selectedDaySchedule = selectedDate ? monthSchedule[selectedDate] : null;

  const formattedSelectedDay = useMemo(() => {
    if (!selectedDate) {
      return en ? 'Select a day from the calendar' : 'Selectează o zi din calendar';
    }
    const label = new Intl.DateTimeFormat(en ? 'en-GB' : 'ro-RO', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(`${selectedDate}T12:00:00`));
    return label.charAt(0).toUpperCase() + label.slice(1);
  }, [selectedDate, en]);

  const calendarCells = useMemo(() => {
    const firstWeekdaySun0 = new Date(viewYear, viewMonth, 1).getDay();
    const leadingEmpty = (firstWeekdaySun0 + 6) % 7;
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<DaySchedule | null> = [];
    for (let i = 0; i < leadingEmpty; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= totalDays; day += 1) {
      const dateStr = toIsoDate(viewYear, viewMonth, day);
      cells.push(monthSchedule[dateStr] ?? null);
    }
    return cells;
  }, [viewYear, viewMonth, monthSchedule]);

  const todayObj = new Date();
  const isAtCurrentMonth =
    viewYear === todayObj.getFullYear() && viewMonth === todayObj.getMonth();

  function goPrevMonth() {
    if (isAtCurrentMonth) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function goNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  const weekHeaders = en
    ? ['M', 'TU', 'W', 'TH', 'F', 'SA', 'SU']
    : ['L', 'MA', 'MI', 'J', 'V', 'S', 'D'];

  return (
    <div className="visit-scheduler">
      <div className="visit-scheduler-top">
        <div className="visit-scheduler-heading">
          <span className="visit-scheduler-step-badge">6</span>
          <div>
            <h2>
              {en ? 'Choose a visit date and time' : 'Alege data și ora vizitei'}
            </h2>
            <p>
              {en
                ? `Availability at ${shelterName || 'Shelter'}${shelterSchedule ? ` (${shelterSchedule})` : ''} — select an open day from the calendar`
                : `Disponibilitate la ${shelterName || 'Adăpost'}${shelterSchedule ? ` (${shelterSchedule})` : ''} — selectează o zi liberă din calendar`}
            </p>
          </div>
        </div>
      </div>

      <div className="visit-legend-bar" aria-hidden="true">
        <span className="visit-legend-item">
          <span className="visit-legend-swatch is-available">
            <i />
          </span>
          {en ? 'Available' : 'Disponibil'}
        </span>
        <span className="visit-legend-item">
          <span className="visit-legend-swatch is-full" />
          {en ? 'Full (booked at shelter)' : 'Plin (ocupat la centru)'}
        </span>
        <span className="visit-legend-item">
          <span className="visit-legend-swatch is-closed" />
          {en ? 'Unavailable / Closed' : 'Indisponibil / Închis'}
        </span>
        <span className="visit-legend-item">
          <span className="visit-legend-swatch is-selected" />
          {en ? 'Selected day' : 'Zi selectată'}
        </span>
      </div>

      <div className="visit-scheduler-grid">
        <div className="visit-calendar-card">
          <div className="visit-calendar-nav">
            <button
              type="button"
              className="visit-month-btn"
              onClick={goPrevMonth}
              disabled={isAtCurrentMonth}
              aria-label={en ? 'Previous month' : 'Luna anterioară'}
            >
              &lsaquo;
            </button>
            <strong className="visit-month-title">{monthTitle}</strong>
            <button
              type="button"
              className="visit-month-btn"
              onClick={goNextMonth}
              aria-label={en ? 'Next month' : 'Luna următoare'}
            >
              &rsaquo;
            </button>
          </div>

          <div className="visit-weekdays-row">
            {weekHeaders.map((dayLabel) => (
              <span key={dayLabel}>{dayLabel}</span>
            ))}
          </div>

          <div className="visit-days-grid">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="visit-day-empty" />;
              }

              const isSelected = selectedDate === cell.dateStr;
              const isDisabled = cell.status !== 'available';

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  disabled={isDisabled}
                  aria-pressed={isSelected}
                  onClick={() => {
                    const keepTime = cell.slots.some(
                      (s) => s.time === selectedTime && s.available
                    )
                      ? selectedTime
                      : '';
                    onSelectDateTime(cell.dateStr, keepTime);
                  }}
                  className={`visit-day-cell is-${cell.status} ${isSelected ? 'is-selected' : ''}`}
                >
                  <span className="visit-day-num">{cell.dayNumber}</span>
                  {cell.status === 'available' && (
                    <span className="visit-day-dot" />
                  )}
                  {cell.status === 'full' && (
                    <span className="visit-day-tag">PLIN</span>
                  )}
                  {cell.status === 'closed' && cell.dateStr >= dateToday() && (
                    <span className="visit-day-tag">
                      {en ? 'Closed' : 'Închis'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="visit-slots-card">
          <div className="visit-slots-header">
            <span className="visit-slots-eyebrow">
              {en ? 'TIME SLOTS' : 'INTERVALE ORARE'}
            </span>
            <h3>{formattedSelectedDay}</h3>
          </div>

          {selectedDaySchedule && selectedDaySchedule.slots.length > 0 ? (
            <div className="visit-slots-grid">
              {selectedDaySchedule.slots.map((slot) => {
                const isSlotSelected =
                  selectedDate === selectedDaySchedule.dateStr &&
                  selectedTime === slot.time;

                return (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={!slot.available}
                    aria-pressed={isSlotSelected}
                    onClick={() =>
                      onSelectDateTime(selectedDaySchedule.dateStr, slot.time)
                    }
                    className={`visit-slot-btn ${slot.available ? 'is-free' : 'is-busy'} ${isSlotSelected ? 'is-selected' : ''}`}
                  >
                    <strong className="visit-slot-time">{slot.time}</strong>
                    <span className="visit-slot-state">
                      {slot.available
                        ? en
                          ? 'Available'
                          : 'Liber'
                        : en
                          ? 'Booked'
                          : 'Ocupat'}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="visit-slots-empty">
              {en
                ? 'Select an available day from the calendar to view time slots.'
                : 'Selectează o zi disponibilă din calendar pentru a vedea intervalele orare.'}
            </p>
          )}
        </div>
      </div>

      {validationError && (
        <p className="visit-scheduler-error" role="alert">
          {validationError}
        </p>
      )}

      <div className="visit-message-block">
        <label htmlFor="visit-message">
          {en ? (
            <>
              Message or questions for the shelter team{' '}
              <span>(optional)</span>
            </>
          ) : (
            <>
              Mesaj sau întrebări pentru echipa centrului{' '}
              <span>(opțional)</span>
            </>
          )}
        </label>
        <textarea
          id="visit-message"
          rows={3}
          maxLength={1500}
          placeholder={
            en
              ? 'e.g. I would like to know more about the animal’s daily routine or if any specific supplies are needed...'
              : 'ex: Aș dori să aflu mai multe despre rutina zilnică a animalului sau dacă are nevoie de accesorii specifice...'
          }
          value={message}
          onChange={(event) => onMessageChange(event.target.value)}
        />
      </div>
    </div>
  );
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

function SignatureSection({
  signatureName,
  onSignatureNameChange,
  value,
  onChange,
  en,
}: {
  signatureName: string;
  onSignatureNameChange: (value: string) => void;
  value: string;
  onChange: (value: string) => void;
  en: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<number | null>(null);
  const drawn = useRef('');

  const todayFormatted = useMemo(() => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    return `${dd}.${mm}.${yyyy}`;
  }, []);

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
    <div className="terms-signature-box">
      <div className="terms-signature-top-grid">
        <div className="terms-sig-field">
          <label htmlFor="visit-signature-name">
            {en ? 'ADOPTER FULL NAME' : 'NUME COMPLET ADOPTATOR'}
          </label>
          <input
            required
            id="visit-signature-name"
            type="text"
            maxLength={200}
            placeholder={en ? 'e.g. Popescu Maria' : 'ex: Popescu Maria'}
            value={signatureName}
            onChange={(event) => onSignatureNameChange(event.target.value)}
          />
        </div>

        <div className="terms-sig-field">
          <label htmlFor="visit-completion-date">
            {en ? 'COMPLETION DATE' : 'DATA COMPLETĂRII'}
          </label>
          <input
            id="visit-completion-date"
            type="text"
            readOnly
            value={todayFormatted}
          />
        </div>
      </div>

      <div className="terms-canvas-block">
        <div className="terms-canvas-header">
          <span>
            {en
              ? 'Digital signature (draw with mouse or touch)'
              : 'Semnătură digitală (desenează cu mouse-ul sau touch)'}
          </span>
          <button
            type="button"
            className="terms-clear-sig-link"
            onClick={() => onChange('')}
            disabled={!value}
          >
            {en ? 'Clear signature' : 'Șterge semnătura'}
          </button>
        </div>

        <div className="terms-canvas-wrap">
          {!value && (
            <span className="terms-canvas-placeholder" aria-hidden="true">
              {en ? 'Sign here...' : 'Semnează aici...'}
            </span>
          )}
          <canvas
            ref={canvas}
            width={920}
            height={140}
            aria-label={
              en ? 'Signature drawing area' : 'Zonă pentru desenarea semnăturii'
            }
            onPointerDown={(event) => {
              if (pointer.current !== null || event.button !== 0) return;
              const context = event.currentTarget.getContext('2d');
              if (!context) return;
              pointer.current = event.pointerId;
              event.currentTarget.setPointerCapture(event.pointerId);
              context.strokeStyle = '#3a2618';
              context.lineWidth = 2.2;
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
        </div>
      </div>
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
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const en = lang === 'en';
  const t = ([ro, english]: Localized) => (en ? english : ro);
  const { state } = useLocation();
  const { csrfToken } = useAuthSession();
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
  const [living, setLiving] = useState<LivingConditionsData>(() =>
    stored?.living ??
    buildInitialLiving(
      stored?.profile ??
        (fromAccount.autofill === 'yes' ? fromAccount : emptyAdopterProfile())
    )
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
  const [slotError, setSlotError] = useState<string>('');
  const [mode, setMode] = useState<'blank' | 'account' | 'draft'>(
    stored ? 'draft' : fromAccount.autofill === 'yes' ? 'account' : 'blank'
  );
  const [editingStep, setEditingStep] = useState<Record<number, boolean>>({});
  const [saveStepToProfile, setSaveStepToProfile] = useState<
    Record<number, boolean>
  >(() => {
    const defaultChecked =
      (stored
        ? 'draft'
        : fromAccount.autofill === 'yes'
          ? 'account'
          : 'blank') === 'account';
    return {
      0: defaultChecked,
      1: defaultChecked,
      2: defaultChecked,
      3: defaultChecked,
      4: defaultChecked,
    };
  });
  const [savingSection, setSavingSection] = useState(false);
  const [stepSavedNotice, setStepSavedNotice] = useState<number | null>(null);
  const [animalInfo, setAnimalInfo] = useState<Record<string, unknown> | null>(
    null
  );
  const [sheltersList, setSheltersList] = useState<
    Array<{
      id?: number;
      name?: string;
      address?: string | null;
      city?: string | null;
      county?: string | null;
      schedule?: string | null;
    }>
  >([]);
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
          const nextProf = prefill ? account : emptyAdopterProfile();
          setProfile(nextProf);
          setLiving(buildInitialLiving(nextProf));
          setEmail(prefill ? user.email : '');
          setMode(prefill ? 'account' : 'blank');
          setSaveStepToProfile({
            0: prefill,
            1: prefill,
            2: prefill,
            3: prefill,
            4: prefill,
          });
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

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_BASE_URL}/api/shelters`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data)) {
          setSheltersList(data);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  function switchMode(next: 'blank' | 'account') {
    changedSource.current = true;
    const nextProf = next === 'account' ? fromAccount : emptyAdopterProfile();
    const isAcc = next === 'account';
    setProfile(nextProf);
    setLiving({ ...buildInitialLiving(nextProf), saveToAccount: isAcc });
    setEmail(isAcc ? user.email : '');
    setMode(next);
    setEditingStep({});
    setSaveStepToProfile({
      0: isAcc,
      1: isAcc,
      2: isAcc,
      3: isAcc,
      4: isAcc,
    });
    setStepSavedNotice(null);
    setNotice(undefined);
  }
  function update<K extends keyof AdopterProfile>(
    key: K,
    value: AdopterProfile[K]
  ) {
    changedSource.current = true;
    setProfile((current) => ({ ...current, [key]: value }));
    setStepSavedNotice(null);
    setNotice(undefined);
  }
  function updateLiving(next: LivingConditionsData) {
    changedSource.current = true;
    setLiving(next);
    setProfile((current) => ({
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
    setStepSavedNotice(null);
    setNotice(undefined);
  }

  const isCurrentStepDirty = useMemo(() => {
    if (mode !== 'account' || step > 4) return false;
    if (step === 3) {
      return (
        JSON.stringify(living) !==
        JSON.stringify(buildInitialLiving(fromAccount))
      );
    }
    const currentSection = questionnaire[step];
    if (!currentSection) return false;
    for (const field of currentSection.fields) {
      if (field.key === 'email') continue;
      if (
        JSON.stringify(profile[field.key]) !==
        JSON.stringify(fromAccount[field.key])
      ) {
        return true;
      }
    }
    if (
      currentSection.id === 'contact' &&
      profile.phonePrefix !== fromAccount.phonePrefix
    ) {
      return true;
    }
    return false;
  }, [mode, step, living, profile, fromAccount]);

  async function persistCurrentStepToProfile(
    stepIndex: number,
    closeAfter = false
  ) {
    if (stepIndex > 4) return;
    if (mode === 'account' && !editingStep[stepIndex]) return;

    if (!saveStepToProfile[stepIndex]) {
      if (closeAfter && mode === 'account') {
        setEditingStep((prev) => ({ ...prev, [stepIndex]: false }));
      }
      return;
    }

    const currentSection = questionnaire[stepIndex];
    const mergedProfile: AdopterProfile = { ...fromAccount };

    if (stepIndex === 3) {
      mergedProfile.otherPets = living.hasOtherPets;
      mergedProfile.hoursAlone = living.hoursAloneOption;
      mergedProfile.currentPets =
        living.hasOtherPets === 'yes'
          ? living.petDescriptions
              .filter((line) => line.trim() !== '')
              .map((line) => ({
                species: line.trim(),
                breed: '',
                age: '',
                sex: '',
                sterilized:
                  living.petsSterilized === 'not_applicable'
                    ? ''
                    : living.petsSterilized,
                temperament: '',
              }))
          : [];
      try {
        localStorage.setItem(
          `fureverhome_living_conditions_${user.email}`,
          JSON.stringify({
            hasOtherPets: living.hasOtherPets,
            isFirstOfSpecies: living.isFirstOfSpecies,
            petDescriptions: living.petDescriptions,
            petsSterilized: living.petsSterilized,
            hoursAloneOption: living.hoursAloneOption,
            daysAlonePerWeek: living.daysAlonePerWeek,
            whereAlone: living.whereAlone,
            outdoorAccess: living.outdoorAccess,
            whereSleep: living.whereSleep,
          })
        );
      } catch {
        // ignoră erorile de storage
      }
    } else if (currentSection) {
      for (const field of currentSection.fields) {
        if (field.key === 'email') continue;
        (mergedProfile as Record<string, unknown>)[field.key] =
          profile[field.key];
      }
      if (currentSection.id === 'contact') {
        mergedProfile.phonePrefix = profile.phonePrefix;
      }
    }

    setSavingSection(true);
    try {
      writeLocalProfile(user.email, mergedProfile);
      setFromAccount(mergedProfile);
      if (csrfToken) {
        try {
          const controller = new AbortController();
          await saveAdopterProfile(mergedProfile, csrfToken, controller.signal);
        } catch {
          // salvarea locală rămâne activă dacă sincronizarea eșuează
        }
      }
      if (closeAfter) {
        setEditingStep((prev) => ({ ...prev, [stepIndex]: false }));
        setStepSavedNotice(stepIndex);
      }
    } finally {
      setSavingSection(false);
    }
  }

  function goTo(next: number) {
    changedSource.current = true;
    setStep(next);
    setNotice(undefined);
    setStepSavedNotice(null);
    setSlotError('');
    requestAnimationFrame(() => heading.current?.focus());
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

  const matchedShelter = useMemo(() => {
    if (!sheltersList.length) return null;
    const rawShelterId = Number(
      context.shelterId ?? context.idCentru ?? context.id_centru
    );
    if (Number.isFinite(rawShelterId) && rawShelterId > 0) {
      const byId = sheltersList.find((s) => Number(s.id) === rawShelterId);
      if (byId) return byId;
    }
    const normalizedTarget = shelter
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '');
    if (!normalizedTarget) return null;
    return (
      sheltersList.find(
        (s) =>
          (s.name ?? '')
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/\p{M}/gu, '') === normalizedTarget
      ) ?? null
    );
  }, [
    sheltersList,
    context.shelterId,
    context.idCentru,
    context.id_centru,
    shelter,
  ]);

  const shelterDbLocation = useMemo(() => {
    if (!matchedShelter) return '';
    const addr = (matchedShelter.address ?? '').trim();
    const locality = [matchedShelter.city, matchedShelter.county]
      .map((v) => (v ?? '').trim())
      .filter(Boolean)
      .join(', ');
    if (
      addr &&
      locality &&
      !addr
        .toLowerCase()
        .includes(matchedShelter.city?.trim().toLowerCase() || '___')
    ) {
      return `${addr}, ${locality}`;
    }
    return addr || locality;
  }, [matchedShelter]);

  const location = text(
    context.shelterAddress,
    context.shelterLocation,
    context.address,
    shelterDbLocation,
    context.location
  );

  const shelterSchedule = text(
    matchedShelter?.schedule,
    context.shelterSchedule,
    context.schedule,
    context.program
  );

  async function save() {
    changedSource.current = true;
    try {
      const anyStepSavedToProfile = [0, 1, 2, 3, 4].some(
        (idx) =>
          saveStepToProfile[idx] &&
          (mode !== 'account' || Boolean(editingStep[idx]))
      );

      if (anyStepSavedToProfile) {
        writeLocalProfile(user.email, fromAccount);
      }

      const rawAnimalId =
        (context as { id?: string | number; idAnimal?: string | number })?.id ??
        (context as { id?: string | number; idAnimal?: string | number })
          ?.idAnimal ??
        animalId;

      const rawAnimalImage =
        (context as { imageUrl?: string; imagineUrl?: string; image?: string })
          ?.imageUrl ??
        (context as { imageUrl?: string; imagineUrl?: string; image?: string })
          ?.imagineUrl ??
        (context as { imageUrl?: string; imagineUrl?: string; image?: string })
          ?.image;

      const payload: CreateAdoptionRequestPayload = {
        animalId: rawAnimalId,
        animalName: animal,
        animalImage:
          typeof rawAnimalImage === 'string' ? rawAnimalImage : undefined,
        shelterName: shelter || 'Adăpost FurEverHome',
        shelterLocation: location || undefined,
        visitDate: visit.date || undefined,
        visitTime: visit.time || undefined,
        applicantNotes:
          typeof (visit as { message?: unknown })?.message === 'string'
            ? (visit as { message?: string }).message
            : undefined,
        applicantDetails: JSON.stringify({ profile, living }),
      };

      const apiRes = await createAdoptionRequestOnApi(payload, csrfToken);
      if (!apiRes.ok) {
        setNotice('error');
        return;
      }

      removeVisitIntentFromStorage(rawAnimalId, animal);
      sessionStorage.removeItem(storageKey);
      navigate('/cereri-adoptie');
    } catch {
      setNotice('error');
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 5 && (!visit.date || !visit.time)) {
      setSlotError(
        t([
          'Selectează o zi disponibilă și un interval orar liber înainte de a continua.',
          'Please select an available day and a free time slot before continuing.',
        ])
      );
      return;
    }
    if (step <= 4) {
      await persistCurrentStepToProfile(step);
    }
    if (step < steps.length - 1) goTo(step + 1);
    else save();
  }

  const section = questionnaire[step];
  const isAccountMode = mode === 'account';
  const isCurrentStepLocked =
    isAccountMode && step <= 4 && !editingStep[step];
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

  // Filtrează speciile de interes să arate doar Câini, Pisici și Altele
  function normalizeFieldOptions(
    field: (typeof questionnaire)[number]['fields'][number]
  ) {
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

  const renderEditSectionButton = () => {
    if (!isAccountMode || step > 4) return null;
    if (!editingStep[step]) {
      return (
        <div className="adopter-profile-card-controls">
          <button
            type="button"
            className="adopter-profile-modify-btn"
            disabled={savingSection}
            onClick={() => {
              setStepSavedNotice(null);
              setEditingStep((prev) => ({ ...prev, [step]: true }));
            }}
          >
            <span>✎</span>
            <span>{en ? 'Edit details' : 'Modifică datele'}</span>
          </button>
        </div>
      );
    }
    return (
      <div className="adopter-profile-card-controls">
        <div className="adopter-profile-edit-controls">
          <button
            type="button"
            className="adopter-profile-cancel-btn"
            disabled={savingSection}
            onClick={() => {
              setStepSavedNotice(null);
              setEditingStep((prev) => ({ ...prev, [step]: false }));
              if (step === 3) {
                setLiving(buildInitialLiving(fromAccount));
              } else if (section) {
                setProfile((current) => {
                  const reverted = { ...current };
                  for (const field of section.fields) {
                    if (field.key === 'email') continue;
                    (reverted as Record<string, unknown>)[field.key] =
                      fromAccount[field.key];
                  }
                  reverted.phonePrefix = fromAccount.phonePrefix;
                  return reverted;
                });
                if (section.id === 'contact') setEmail(user.email);
              }
            }}
          >
            {en ? 'Cancel' : 'Anulează'}
          </button>
          <button
            type="button"
            className="adopter-profile-save-btn"
            disabled={!isCurrentStepDirty || savingSection}
            onClick={() => persistCurrentStepToProfile(step, true)}
          >
            {savingSection
              ? en
                ? 'Saving…'
                : 'Se salvează…'
              : en
                ? '✓ Save changes'
                : '✓ Salvează modificările'}
          </button>
        </div>
      </div>
    );
  };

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

        <form className="preadoption-form" onSubmit={submit}>
          <section
            className="adopter-profile-card"
            aria-labelledby="preadoption-step-title"
          >
            {step === 3 ? (
              <div ref={heading} tabIndex={-1}>
                <LivingConditionsStep
                  value={living}
                  onChange={updateLiving}
                  disabled={isCurrentStepLocked || savingSection}
                  headerAction={renderEditSectionButton()}
                  en={en}
                />
                {stepSavedNotice === 3 && (
                  <div
                    role="status"
                    className="adopter-profile-section-notice is-success"
                  >
                    {en
                      ? '✓ Changes saved to your profile.'
                      : '✓ Modificările au fost salvate.'}
                  </div>
                )}
              </div>
            ) : section ? (
              <>
                <div className="adopter-profile-card-header">
                  <div className="adopter-profile-card-heading-group">
                    <span className="adopter-profile-step-circle is-complete">
                      {step + 1}
                    </span>
                    <div>
                      <h2 id="preadoption-step-title" ref={heading} tabIndex={-1}>
                        {t(section.title)}
                      </h2>
                      <p className="adopter-profile-card-desc">
                        {t(section.description)}
                      </p>
                    </div>
                  </div>
                  {renderEditSectionButton()}
                </div>

                {stepSavedNotice === step && (
                  <div
                    role="status"
                    className="adopter-profile-section-notice is-success"
                  >
                    {en
                      ? '✓ Changes saved to your profile.'
                      : '✓ Modificările au fost salvate.'}
                  </div>
                )}

                <fieldset
                  className="preadoption-fields"
                  disabled={isCurrentStepLocked || savingSection}
                >
                  <div className="adopter-profile-fields">
                    {section.fields
                      .filter((field) => isApplicable(field, profile))
                      .map((rawField) => {
                        const field = normalizeFieldOptions(rawField);
                        return (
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
                        );
                      })}
                  </div>
                </fieldset>
              </>
            ) : step === 5 ? (
              <div ref={heading} tabIndex={-1}>
                <VisitScheduler
                  shelterName={shelter}
                  shelterSchedule={shelterSchedule || null}
                  animalId={animalId}
                  selectedDate={visit.date}
                  selectedTime={visit.time}
                  message={visit.message}
                  validationError={slotError}
                  en={en}
                  onSelectDateTime={(date, time) => {
                    setSlotError('');
                    setVisit((current) => ({ ...current, date, time }));
                  }}
                  onMessageChange={(message) =>
                    setVisit((current) => ({ ...current, message }))
                  }
                />
              </div>
            ) : (
              <div className="terms-step">
                <div className="terms-step-header">
                  <div className="terms-step-heading">
                    <span className="terms-step-badge">7</span>
                    <div>
                      <h2 id="preadoption-step-title" ref={heading} tabIndex={-1}>
                        {t([
                          'Condiții generale de adopție & Semnătură',
                          'General Adoption Terms & Signature',
                        ])}
                      </h2>
                      <p>
                        {t([
                          'Confirmă angajamentele de adopție responsabilă',
                          'Confirm your responsible adoption commitments',
                        ])}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`terms-status-pill ${
                      visit.accepted.every(Boolean) && visit.signatureName.trim()
                        ? 'is-ready'
                        : ''
                    }`}
                  >
                    <span className="terms-status-dot" />
                    {visit.accepted.every(Boolean) && visit.signatureName.trim()
                      ? t(['Confirmat', 'Confirmed'])
                      : t(['De confirmat', 'To confirm'])}
                  </span>
                </div>

                <p className="terms-intro">
                  {en ? (
                    <>
                      By submitting this form you confirm that you have read the
                      general conditions of{' '}
                      <strong>{shelter || 'the Shelter / Center'}</strong>:
                    </>
                  ) : (
                    <>
                      Prin trimiterea acestui formular confirmi că ai luat la
                      cunoștință condițiile generale ale centrului{' '}
                      <strong>{shelter || 'Adăpostului'}</strong>:
                    </>
                  )}
                </p>

                <fieldset className="preadoption-fields preadoption-terms">
                  {conditions.map((condition, index) => (
                    <label
                      key={index}
                      className={`terms-condition-card ${
                        visit.accepted[index] ? 'is-checked' : ''
                      }`}
                    >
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
                      <span>{en ? condition.en : condition.ro}</span>
                    </label>
                  ))}
                </fieldset>

                <SignatureSection
                  signatureName={visit.signatureName}
                  onSignatureNameChange={(signatureName) =>
                    setVisit((current) => ({ ...current, signatureName }))
                  }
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
              </div>
            )}

            {step <= 4 && (
              <label className="living-save-account-check">
                <input
                  type="checkbox"
                  checked={Boolean(saveStepToProfile[step])}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSaveStepToProfile((prev) => ({
                      ...prev,
                      [step]: checked,
                    }));
                    if (step === 3) {
                      setLiving((prev) => ({
                        ...prev,
                        saveToAccount: checked,
                      }));
                    }
                  }}
                />
                <span>
                  {isAccountMode
                    ? t([
                        'Salvează datele și în profilul meu',
                        'Save details to my profile as well',
                      ])
                    : t([
                        'Actualizează datele din profilul meu cu aceste informații',
                        'Replace my profile details with this information',
                      ])}
                </span>
              </label>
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
              <button type="submit" className="preadoption-primary">
                {step < 6
                  ? t(['Pasul următor', 'Next step'])
                  : t(['Trimite cererea', 'Submit request'])}
              </button>
            </div>
            {notice && (
              <p
                className="preadoption-note"
                role={notice === 'error' ? 'alert' : 'status'}
              >
                {t([
                  'Cererea nu a putut fi trimisă.',
                  'Could not submit the request.',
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