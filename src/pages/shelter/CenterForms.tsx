import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimalCard } from '../../components/AnimalCard';
import AnimalModal from '../../components/AnimalModal';
import PhonePrefixSelect from '../../components/PhonePrefixSelect';
import { CenterSettingsError, type CenterSettingsUpdate } from './centerCatalog';
import {
  animalStatuses, dateKey, readImage, timeInMinutes,
  type CenterAnimal, type CenterProfile, type CenterSchedule, type Translate,
} from './centerData';

type ImageInputProps = { t: Translate; value: string; onChange: (file: File | null) => Promise<boolean> };

function ImageInput({ t, value, onChange }: ImageInputProps) {
  const [confirmRemove, setConfirmRemove] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="center-image-input center-wide">
      <span className="center-field-label">{t('Logo / Poză de profil centru', 'Center logo / profile photo')}</span>
      <div className="center-logo-box">
        {value ? (
          <img className="center-logo-preview" src={value} alt={t('Previzualizare logo centru', 'Center logo preview')} />
        ) : (
          <div className="center-logo-placeholder">
            <span>{t('Fără fotografie încărcată', 'No photo uploaded')}</span>
          </div>
        )}

        <div className="center-logo-actions">
          <input
            ref={inputRef}
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp"
            onChange={async (event) => {
              const input = event.currentTarget;
              const file = input.files?.[0];
              input.value = '';
              if (!file) return;
              if (await onChange(file)) setConfirmRemove(false);
            }}
          />
          <button
            type="button"
            className="center-upload-btn"
            onClick={() => inputRef.current?.click()}
          >
            {value ? t('Schimbă fotografia', 'Change photo') : `+ ${t('Alege fotografie', 'Choose photo')}`}
          </button>

          {value && !confirmRemove && (
            <button
              type="button"
              className="center-warm-link"
              onClick={() => setConfirmRemove(true)}
            >
              {t('Elimină fotografia', 'Remove photo')}
            </button>
          )}
        </div>
      </div>

      {confirmRemove && value && (
        <div className="center-inline-confirm" role="alert">
          <span>{t('Ești sigur că vrei să elimini fotografia centrului?', 'Are you sure you want to remove the center photo?')}</span>
          <div className="center-inline">
            <button
              type="button"
              className="center-danger-pill"
              onClick={async () => {
                if (await onChange(null)) setConfirmRemove(false);
              }}
            >
              {t('Confirmă eliminarea', 'Confirm removal')}
            </button>
            <button
              type="button"
              className="center-ghost-pill"
              onClick={() => setConfirmRemove(false)}
            >
              {t('Păstrează', 'Keep')}
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

const counties = [
  'Alba', 'Arad', 'Argeș', 'Bacău', 'Bihor', 'Bistrița-Năsăud', 'Botoșani', 'Brașov', 'Brăila',
  'București', 'Buzău', 'Caraș-Severin', 'Călărași', 'Cluj', 'Constanța', 'Covasna',
  'Dâmbovița', 'Dolj', 'Galați', 'Giurgiu', 'Gorj', 'Harghita', 'Hunedoara', 'Ialomița', 'Iași',
  'Ilfov', 'Maramureș', 'Mehedinți', 'Mureș', 'Neamț', 'Olt', 'Prahova', 'Satu Mare',
  'Sălaj', 'Sibiu', 'Suceava', 'Teleorman', 'Timiș', 'Tulcea', 'Vaslui', 'Vâlcea', 'Vrancea',
];

type ProfileSectionKey = 'identity' | 'contact' | 'bank';
type SettingsSection = CenterSettingsUpdate['section'];

function sectionUpdate(section: ProfileSectionKey, draft: CenterProfile): CenterSettingsUpdate {
  switch (section) {
    case 'identity':
      return { section, values: {
        name: draft.name.trim(), organization: draft.organization, county: draft.county,
        city: draft.city.trim(), address: draft.address.trim(), cui: draft.cui.trim(),
      } };
    case 'contact':
      return { section, values: {
        contact: draft.contact.trim(),
        prefix: draft.prefix,
        phone: draft.phone.trim(),
        email: draft.email.trim(),
        website: draft.website.trim(),
        facebook: draft.facebook.trim(),
        instagram: draft.instagram.trim(),
        description: draft.description.trim(),
        descriptionEn: draft.descriptionEn.trim(),
      } };
    case 'bank':
      return { section, values: {
        holder: draft.holder.trim(), bank: draft.bank.trim(), iban: draft.iban.replace(/\s/g, '').toUpperCase(),
        contribution: draft.contribution || null, acceptsDonations: draft.acceptsDonations,
      } };
  }
}

export function CenterProfileForm({ t, profile, startEditing, onSave }: {
  t: Translate; profile: CenterProfile; startEditing: boolean; onSave: (update: CenterSettingsUpdate) => Promise<CenterProfile>;
}) {
  const [edits, setEdits] = useState<CenterProfile | null>(null);
  const draft = edits ?? profile;
  const [saving, setSaving] = useState<SettingsSection | null>(null);
  const [feedback, setFeedback] = useState<{ section: SettingsSection; ok: boolean; text: string }>();
  const [editingSection, setEditingSection] = useState<ProfileSectionKey | null>(() => {
    if (!startEditing) return null;
    const hash = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '';
    if (hash === 'cont-bancar') return 'bank';
    if (hash === 'contact') return 'contact';
    return 'identity';
  });

  function startSectionEdit(section: ProfileSectionKey) {
    setEdits(null);
    setFeedback(undefined);
    setEditingSection(section);
  }

  function cancelSectionEdit() {
    setEdits(null);
    setFeedback(undefined);
    setEditingSection(null);
  }

  const update = <K extends keyof CenterProfile>(key: K, value: CenterProfile[K]) => {
    setEdits((current) => ({ ...(current ?? profile), [key]: value }));
  };

  function reportFailure(section: SettingsSection, error: unknown) {
    let text = t('Salvarea a eșuat. Încearcă din nou.', 'Saving failed. Try again.');
    if (error instanceof CenterSettingsError) {
      if (error.status === 401 || error.status === 403) {
        text = t('Sesiunea nu mai este validă. Reconectează-te și încearcă din nou.', 'Your session is no longer valid. Sign in and try again.');
      } else if (error.status === 409 && section === 'identity') {
        text = t('Acest CUI este deja folosit de un alt cont.', 'This tax ID is already in use by another account.');
      } else if (error.status === 400) {
        text = section === 'photo' ? invalidPhotoMessage : t('Verifică datele introduse și încearcă din nou.', 'Check the values and try again.');
      }
    }
    setFeedback({ section, ok: false, text });
  }

  async function handleSectionSubmit(event: React.FormEvent, section: ProfileSectionKey) {
    event.preventDefault();
    if (editingSection !== section || saving) return;
    setSaving(section);
    setFeedback(undefined);
    try {
      await onSave(sectionUpdate(section, draft));
      setEdits(null);
      setEditingSection(null);
      setFeedback({ section, ok: true, text: t('Modificările au fost salvate.', 'Your changes were saved.') });
    } catch (error) {
      reportFailure(section, error);
    } finally {
      setSaving(null);
    }
  }

  const invalidPhotoMessage = t('Alege o imagine JPG, PNG sau WebP de maximum 750 KB.', 'Choose a JPG, PNG or WebP image up to 750 KB.');

  async function savePhoto(file: File | null) {
    if (saving) return false;
    setSaving('photo');
    setFeedback(undefined);
    try {
      let logo: string;
      try {
        logo = file ? await readImage(file) : '';
      } catch {
        setFeedback({ section: 'photo', ok: false, text: invalidPhotoMessage });
        return false;
      }
      await onSave({ section: 'photo', values: { logo } });
      setFeedback({ section: 'photo', ok: true, text: file
        ? t('Fotografia a fost salvată.', 'The photo was saved.')
        : t('Fotografia a fost eliminată.', 'The photo was removed.') });
      return true;
    } catch (error) {
      reportFailure('photo', error);
      return false;
    } finally {
      setSaving(null);
    }
  }

  const status = (section: SettingsSection) => feedback?.section === section && (
    <p className={feedback.ok ? 'center-success' : 'center-error'} role={feedback.ok ? 'status' : 'alert'}>{feedback.text}</p>
  );

  const field = (key: keyof Omit<CenterProfile, 'acceptsDonations'>, label: string, type = 'text', required = false, maxLength = 200) => (
    <label key={key}>{label}{required && ' *'}
      <input
        type={type}
        required={required}
        value={draft[key]}
        maxLength={maxLength}
        min={type === 'number' ? 0 : undefined}
        max={type === 'number' ? 99999999.99 : undefined}
        step={type === 'number' ? '0.01' : undefined}
        pattern={required && type === 'text' ? '.*\\S.*' : undefined}
        onChange={(event) => update(key, event.target.value)}
      />
    </label>
  );

  return (
    <div className="center-stack center-profile-form">
      <form className="center-panel center-profile-card" id="identitate" onSubmit={(e) => handleSectionSubmit(e, 'identity')}>
        <div className="center-inline center-between center-profile-card-head">
          <h2>{t('Identitate și locație', 'Identity and location')}</h2>
          {editingSection !== 'identity' && (
            <button type="button" className="center-schedule-edit-btn" disabled={Boolean(saving)} onClick={() => startSectionEdit('identity')}>
              {t('Editează', 'Edit')}
            </button>
          )}
        </div>

        <fieldset disabled={editingSection !== 'identity' || Boolean(saving)} className="center-fields center-profile-fieldset">
          {field('name', t('Denumire centru / asociație', 'Center / association name'), 'text', true, 150)}
          <label>{t('Tip organizație', 'Organization type')}
            <select value={draft.organization} onChange={(event) => update('organization', event.target.value)}>
              <option value="">{t('Alege tipul', 'Select a type')}</option>
              <option value="ngo">{t('Asociație sau fundație', 'Association or foundation')}</option>
              <option value="public">{t('Adăpost public', 'Public shelter')}</option>
              <option value="private">{t('Adăpost privat', 'Private shelter')}</option>
            </select>
          </label>
          <label>{t('Județ', 'County')} *
            <select required value={draft.county} onChange={(event) => update('county', event.target.value)}>
              <option value="">{t('Alege județul', 'Select a county')}</option>
              {counties.map((county) => <option key={county}>{county}</option>)}
            </select>
          </label>
          {field('city', t('Localitate / Oraș', 'Town / City'), 'text', true, 100)}
          {field('address', t('Adresă sediu', 'Street address'), 'text', true, 255)}
          {field('cui', 'CUI / CIF', 'text', false, 33)}

          {editingSection === 'identity' ? (
            <ImageInput t={t} value={profile.logo} onChange={savePhoto} />
          ) : (
            <div className="center-image-input center-wide">
              <span className="center-field-label">{t('Logo / Poză de profil centru', 'Center logo / profile photo')}</span>
              {profile.logo ? (
                <img className="center-logo-preview" src={profile.logo} alt={t('Logo centru', 'Center logo')} />
              ) : (
                <p className="center-muted-text">{t('Nicio fotografie setată.', 'No photo set.')}</p>
              )}
            </div>
          )}
        </fieldset>
        {status('photo')}
        {status('identity')}

        {editingSection === 'identity' && (
          <div className="center-inline center-profile-card-actions">
            <button className="center-primary" type="submit" disabled={Boolean(saving)}>{t('Salvează', 'Save')}</button>
            <button type="button" disabled={Boolean(saving)} onClick={cancelSectionEdit}>{t('Anulează', 'Cancel')}</button>
          </div>
        )}
      </form>

      <form className="center-panel center-profile-card" id="contact" onSubmit={(e) => handleSectionSubmit(e, 'contact')}>
        <div className="center-inline center-between center-profile-card-head">
          <h2>{t('Contact și descriere', 'Contact and description')}</h2>
          {editingSection !== 'contact' && (
            <button type="button" className="center-schedule-edit-btn" disabled={Boolean(saving)} onClick={() => startSectionEdit('contact')}>
              {t('Editează', 'Edit')}
            </button>
          )}
        </div>

        <fieldset disabled={editingSection !== 'contact' || Boolean(saving)} className="center-fields center-profile-fieldset">
          {field('contact', t('Persoană de contact', 'Contact person'), 'text', false, 150)}
          <div>
            <label htmlFor="center-phone">{t('Telefon', 'Phone')}</label>
            <div className="center-inline center-phone">
              <PhonePrefixSelect
                value={draft.prefix}
                onChange={(value) => update('prefix', value)}
                ariaLabel={t('Prefix țară', 'Country code')}
              />
              <input
                id="center-phone"
                type="tel"
                autoComplete="tel-national"
                value={draft.phone}
                maxLength={20}
                onChange={(event) => update('phone', event.target.value)}
              />
            </div>
          </div>
          {field('email', t('Email oficial', 'Official email'), 'email', true, 120)}

          <label>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
              {t('Website oficial', 'Official website')}
            </span>
            <input
              type="text"
              maxLength={255}
              placeholder="https://..."
              value={draft.website}
              onChange={(event) => update('website', event.target.value)}
            />
          </label>

          <label>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c5.05-.5 9-4.76 9-9.95z" />
              </svg>
              Facebook
            </span>
            <input
              type="text"
              maxLength={255}
              placeholder="https://www.facebook.com/..."
              value={draft.facebook}
              onChange={(event) => update('facebook', event.target.value)}
            />
          </label>

          <label>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
              </svg>
              Instagram
            </span>
            <input
              type="text"
              maxLength={255}
              placeholder="https://www.instagram.com/..."
              value={draft.instagram}
              onChange={(event) => update('instagram', event.target.value)}
            />
          </label>

          <label className="center-wide">
            {t('Descriere centru (Română)', 'Center description (Romanian)')}
            <textarea
              rows={4}
              maxLength={1500}
              value={draft.description}
              onChange={(event) => update('description', event.target.value)}
            />
          </label>

          <label className="center-wide">
            {t('Descriere centru (Engleză)', 'Center description (English)')}
            <textarea
              rows={4}
              maxLength={1500}
              placeholder={t('Adaugă traducerea în engleză a descrierii centrului...', 'Add the English translation of the center description...')}
              value={draft.descriptionEn}
              onChange={(event) => update('descriptionEn', event.target.value)}
            />
          </label>
        </fieldset>
        {status('contact')}

        {editingSection === 'contact' && (
          <div className="center-inline center-profile-card-actions">
            <button className="center-primary" type="submit" disabled={Boolean(saving)}>{t('Salvează', 'Save')}</button>
            <button type="button" disabled={Boolean(saving)} onClick={cancelSectionEdit}>{t('Anulează', 'Cancel')}</button>
          </div>
        )}
      </form>

      <form className="center-panel center-profile-card" id="cont-bancar" onSubmit={(e) => handleSectionSubmit(e, 'bank')}>
        <div className="center-inline center-between center-profile-card-head">
          <h2>{t('Date bancare și donații', 'Bank details and donations')}</h2>
          {editingSection !== 'bank' && (
            <button type="button" className="center-schedule-edit-btn" disabled={Boolean(saving)} onClick={() => startSectionEdit('bank')}>
              {t('Editează', 'Edit')}
            </button>
          )}
        </div>

        <fieldset disabled={editingSection !== 'bank' || Boolean(saving)} className="center-fields center-profile-fieldset">
          {field('holder', t('Titular cont', 'Account holder'))}
          {field('bank', t('Bancă', 'Bank'), 'text', false, 150)}
          <label>IBAN
            <input
              value={draft.iban}
              maxLength={42}
              autoComplete="off"
              pattern="[A-Za-z]{2}[0-9]{2}(?: ?[A-Za-z0-9]){11,30}"
              onChange={(event) => update('iban', event.target.value)}
            />
          </label>
          {field('contribution', t('Contribuție standard adopție (RON)', 'Standard adoption contribution (RON)'), 'number')}
          <label className="center-check center-wide">
            <input
              type="checkbox"
              checked={draft.acceptsDonations}
              onChange={(event) => update('acceptsDonations', event.target.checked)}
            />
            {t('Acceptă donații generale către centru', 'Accept general donations to the center')}
          </label>
        </fieldset>
        {status('bank')}

        {editingSection === 'bank' && (
          <div className="center-inline center-profile-card-actions">
            <button className="center-primary" type="submit" disabled={Boolean(saving)}>{t('Salvează', 'Save')}</button>
            <button type="button" disabled={Boolean(saving)} onClick={cancelSectionEdit}>{t('Anulează', 'Cancel')}</button>
          </div>
        )}
      </form>
    </div>
  );
}

export function CenterScheduleForm({ t, schedule, singleDay = false, saving = false, onSave, onCancel }: {
  t: Translate; schedule: CenterSchedule; singleDay?: boolean; saving?: boolean;
  onSave: (schedule: CenterSchedule) => void | Promise<void>; onCancel?: () => void;
}) {
  const [draft, setDraft] = useState(schedule);
  const [failed, setFailed] = useState(false);
  const names = t('Lu,Ma,Mi,Jo,Vi,Sâ,Du', 'Mon,Tue,Wed,Thu,Fri,Sat,Sun').split(',');
  return (
    <form className="center-fields" onSubmit={(event) => {
      event.preventDefault();
      if (saving) return;
      const openMinutes = timeInMinutes(draft.end) - timeInMinutes(draft.start);
      const invalid = openMinutes < draft.duration * draft.limit || (!singleDay && !draft.weekdays.length);
      setFailed(invalid);
      if (!invalid) void onSave(draft);
    }}>
      <label>{t('Deschidere', 'Opens')}
        <input required type="time" disabled={saving} value={draft.start} onChange={(event) => setDraft({ ...draft, start: event.target.value })} />
      </label>
      <label>{t('Închidere', 'Closes')}
        <input required type="time" disabled={saving} value={draft.end} onChange={(event) => setDraft({ ...draft, end: event.target.value })} />
      </label>
      <label>{t('Programări pe zi', 'Visits per day')}
        <input required type="number" disabled={saving} min={1} max={100} value={draft.limit || ''}
          onChange={(event) => setDraft({ ...draft, limit: event.target.valueAsNumber || 0 })} />
      </label>
      <label>{t('Durata unei vizite', 'Visit duration')}
        <select
          disabled={saving}
          value={draft.duration === 90 ? 90 : 60}
          onChange={(event) => setDraft({ ...draft, duration: Number(event.target.value) })}
        >
          <option value={60}>{t('1 oră (60 min.)', '1 hour (60 min.)')}</option>
          <option value={90}>{t('1 oră și jumătate (90 min.)', '1.5 hours (90 min.)')}</option>
        </select>
      </label>
      {!singleDay && <fieldset className="center-wide center-inline" disabled={saving}>
        <legend>{t('Zile de vizită', 'Visiting days')}</legend>
        {names.map((name, index) => {
          const day = (index + 1) % 7;
          const selected = draft.weekdays.includes(day);
          return <label className="center-check" key={day}>
            <input type="checkbox" checked={selected} onChange={() => setDraft({
              ...draft, weekdays: selected ? draft.weekdays.filter((value) => value !== day) : [...draft.weekdays, day],
            })} />{name}
          </label>;
        })}
      </fieldset>}
      {failed && <p className="center-wide" role="alert">{t('Verifică zilele și asigură-te că toate vizitele încap în intervalul ales.', 'Check the days and make sure all visits fit within the selected time range.')}</p>}
      <div className="center-inline center-wide">
        <button className="center-primary" type="submit" disabled={saving}>{t('Salvează programul', 'Save schedule')}</button>
        {onCancel && <button type="button" disabled={saving} onClick={onCancel}>{t('Anulează modificările', 'Discard changes')}</button>}
      </div>
    </form>
  );
}

const speciesOptions = [
  ['Câine', 'Câine', 'Dog'], ['Pisică', 'Pisică', 'Cat'], ['Iepure', 'Iepure', 'Rabbit'],
  ['Papagal', 'Papagal', 'Parrot'], ['Dihor', 'Dihor', 'Ferret'], ['Țestoasă', 'Țestoasă', 'Turtle'],
  ['Altă specie', 'Altă specie', 'Other species'],
] as const;
const ageGroups = [['pui', 'Pui', 'Baby'], ['tanar', 'Tânăr', 'Young'], ['adult', 'Adult', 'Adult'], ['senior', 'Senior', 'Senior']] as const;
const sizes = [['Mica', 'Mică', 'Small'], ['Medie', 'Medie', 'Medium'], ['Mare', 'Mare', 'Large']] as const;
const genders = [['Mascul', 'Mascul', 'Male'], ['Femela', 'Femelă', 'Female']] as const;
const housingOptions = [['center', 'Centru', 'Center'], ['foster', 'Foster', 'Foster']] as const;

export function CenterAnimalForm({ t, animal, centerName, defaultDistance = false, saving, onSave, onReorderPhotos, onPreviewChange }: {
  t: Translate;
  animal?: CenterAnimal;
  centerName: string;
  defaultDistance?: boolean;
  saving: boolean;
  onSave: (animal: CenterAnimal) => Promise<void>;
  onReorderPhotos?: (photos: string[]) => Promise<boolean>;
  onPreviewChange?: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [draft, setDraft] = useState<CenterAnimal>(() => animal ?? ({
    id: crypto.randomUUID(), name: '', species: '', age: '', size: '', gender: '',
    description: '', descriptionEn: '', status: 'available', vaccinated: false, dewormed: false,
    sterilized: false, imageUrl: '', distance: defaultDistance, monthlyGoal: 0, addedOn: dateKey(new Date()),
  }));
  const [photos, setPhotos] = useState(() => animal?.photos ?? (animal?.imageUrl ? [animal.imageUrl] : []));
  const [savedPhotos, setSavedPhotos] = useState(photos);
  const [photoError, setPhotoError] = useState('');
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [confirmDeletePhoto, setConfirmDeletePhoto] = useState<number | null>(null);
  const [confirmSave, setConfirmSave] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function togglePreview(open: boolean) {
    setPreviewModalOpen(open);
    onPreviewChange?.(open);
  }

  const update = <K extends keyof CenterAnimal>(key: K, value: CenterAnimal[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  async function addPhotos(files: File[]) {
    setPhotoError('');
    if (!files.length) return;
    if (files.length + photos.length > 4) {
      setPhotoError(t('Poți adăuga cel mult 4 fotografii.', 'You can add up to 4 photos.'));
      return;
    }
    setLoadingPhotos(true);
    try {
      const images = await Promise.all(files.map(readImage));
      setPhotos((current) => [...current, ...images]);
    } catch {
      setPhotoError(t('Alege imagini JPG, PNG sau WebP de maximum 750 KB fiecare.', 'Choose JPG, PNG or WebP images up to 750 KB each.'));
    } finally {
      setLoadingPhotos(false);
    }
  }

  async function movePhoto(from: number, to: number) {
    if (saving || loadingPhotos || from === to) return;
    const next = [...photos];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setPhotos(next);
    setConfirmDeletePhoto(null);
    const unchangedFiles = JSON.stringify([...photos].sort()) === JSON.stringify([...savedPhotos].sort());
    if (onReorderPhotos && next.length <= 4 && unchangedFiles) {
      if (await onReorderPhotos(next)) setSavedPhotos(next);
      else setPhotos(photos);
    }
  }

  function handleDropPhoto(targetIndex: number) {
    if (dragIndex !== null) void movePhoto(dragIndex, targetIndex);
    setDragIndex(null);
    setDragOverIndex(null);
  }

  function commitSave() {
    void onSave({
      ...draft,
      photos,
      imageUrl: photos[0] ?? '',
      name: draft.name.trim(),
      species: draft.species.trim(),
      age: String(draft.age).trim(),
      description: draft.description.trim(),
      descriptionEn: (draft.descriptionEn ?? '').trim(),
      adoptedOn: draft.status === 'adopted' ? draft.adoptedOn ?? dateKey(new Date()) : undefined,
      monthlyGoal: draft.distance ? draft.monthlyGoal : 0,
      needType: draft.distance ? draft.needType?.trim() : undefined,
    });
  }

  type TextKey = 'name' | 'age' | 'breed' | 'color' | 'temperament' | 'needType' | 'allergiesAndConditions';
  const field = (key: TextKey, label: string, required = false, wide = false) => (
    <label className={wide ? 'center-wide' : undefined}>{label}{required && ' *'}
      <input value={draft[key] ?? ''} required={required} pattern={required ? '.*\\S.*' : undefined}
        maxLength={120} onChange={(event) => update(key, event.target.value)} />
    </label>
  );
  type OptionKey = 'species' | 'ageGroup' | 'gender' | 'size' | 'status' | 'housing';
  const select = (key: OptionKey, label: string, options: readonly (readonly [string, string, string])[], required = false) => (
    <label>{label}{required && ' *'}
      <select value={draft[key] ?? ''} required={required} disabled={key === 'status' && animal?.statusLocked}
        onChange={(event) => update(key, event.target.value)}>
        <option value="">{t('Alege', 'Select')}</option>
        {draft[key] && !options.some(([value]) => value === draft[key]) && <option>{draft[key]}</option>}
        {options.map(([value, ro, en]) => <option key={value} value={value}>{t(ro, en)}</option>)}
      </select>
    </label>
  );

  const previewAnimal: CenterAnimal = {
    ...draft,
    name: draft.name.trim() || t('Nume animal', 'Animal name'),
    imageUrl: photos[0] ?? '',
    photos,
    shelter: centerName,
  };

  return (
    <>
      <form className="center-animal-editor" onSubmit={(event) => {
        event.preventDefault();
        if (saving || loadingPhotos) return;
        if (photos.length > 4) {
          setPhotoError(t('Poți salva cel mult 4 fotografii.', 'You can save up to 4 photos.'));
          return;
        }
        setConfirmSave(true);
      }}>
        <div className="center-stack">
          <fieldset className="center-form-group center-stack" disabled={saving}>
            <legend>{t('Galerie fotografii', 'Photo gallery')}</legend>
            <div className="center-upload">
              <strong>{t('Încarcă fotografii', 'Upload photos')}</strong>
              <span>{t('Prima fotografie este coperta din catalog. Trage pozele pentru a le schimba ordinea (max. 4).', 'The first photo is the catalog cover. Drag photos to reorder them (max. 4).')}</span>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                hidden
                disabled={loadingPhotos || photos.length >= 4}
                accept="image/jpeg,image/png,image/webp"
                onClick={(event) => event.stopPropagation()}
                onChange={(event) => {
                  delete document.body.dataset.pickingFiles;
                  const files = Array.from(event.currentTarget.files ?? []);
                  event.currentTarget.value = '';
                  void addPhotos(files);
                }}
              />
              <button
                type="button"
                className="center-upload-btn"
                disabled={loadingPhotos || photos.length >= 4}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  document.body.dataset.pickingFiles = '1';
                  const clearFlag = () => {
                    window.setTimeout(() => {
                      delete document.body.dataset.pickingFiles;
                    }, 300);
                  };
                  window.addEventListener('focus', clearFlag, { once: true });
                  fileInputRef.current?.click();
                }}
              >
                {loadingPhotos
                  ? t('Se încarcă...', 'Uploading...')
                  : photos.length >= 4
                    ? t('Limită atinsă (4/4)', 'Limit reached (4/4)')
                    : `+ ${t('Alege fotografii', 'Choose photos')}`}
              </button>
            </div>
            {photoError && <p role="alert">{photoError}</p>}

            {confirmDeletePhoto !== null && photos[confirmDeletePhoto] && (
              <div className="center-inline-confirm" role="alert">
                <span>
                  {t(
                    `Ești sigur că vrei să ștergi fotografia #${confirmDeletePhoto + 1}?`,
                    `Are you sure you want to delete photo #${confirmDeletePhoto + 1}?`
                  )}
                </span>
                <div className="center-inline">
                  <button
                    type="button"
                    className="center-danger-pill"
                    onClick={() => {
                      setPhotos((current) => current.filter((_, i) => i !== confirmDeletePhoto));
                      setConfirmDeletePhoto(null);
                    }}
                  >
                    {t('Șterge poza', 'Delete photo')}
                  </button>
                  <button
                    type="button"
                    className="center-ghost-pill"
                    onClick={() => setConfirmDeletePhoto(null)}
                  >
                    {t('Păstrează', 'Keep')}
                  </button>
                </div>
              </div>
            )}

            {!!photos.length && (
              <ul className="center-photo-list">
                {photos.map((photo, index) => (
                  <li
                    key={`${index}-${photo.slice(0, 24)}`}
                    draggable={!saving && !loadingPhotos}
                    className={
                      dragOverIndex === index
                        ? 'center-photo-item drag-over'
                        : dragIndex === index
                          ? 'center-photo-item dragging'
                          : 'center-photo-item'
                    }
                    onDragStart={() => setDragIndex(index)}
                    onDragOver={(event) => {
                      event.preventDefault();
                      if (dragOverIndex !== index) setDragOverIndex(index);
                    }}
                    onDragLeave={() => {
                      if (dragOverIndex === index) setDragOverIndex(null);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      handleDropPhoto(index);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                  >
                    <div className="center-photo-thumb-wrap">
                      <img src={photo} alt={t(`Fotografia ${index + 1}`, `Photo ${index + 1}`)} />
                      <span className="center-photo-drag-hint" title={t('Trage pentru reordonare', 'Drag to reorder')}>⋮⋮</span>
                    </div>
                    <div className="center-inline center-photo-actions">
                      {index === 0 ? (
                        <span className="center-cover-badge">{t('Copertă', 'Cover')}</span>
                      ) : (
                        <button
                          type="button"
                          disabled={loadingPhotos}
                          onClick={() => void movePhoto(index, 0)}
                        >
                          {t('Alege copertă', 'Make cover')}
                        </button>
                      )}
                      <button
                        type="button"
                        className="center-photo-del-btn"
                        disabled={loadingPhotos}
                        onClick={() => setConfirmDeletePhoto(index)}
                        aria-label={t(`Elimină fotografia ${index + 1}`, `Remove photo ${index + 1}`)}
                      >
                        ×
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>

          <fieldset className="center-form-group center-fields" disabled={saving}>
            <legend>{t('Date de bază', 'Basic information')}</legend>
            {field('name', t('Nume', 'Name'), true)}
            {select('species', t('Specie', 'Species'), speciesOptions, true)}
            {field('breed', t('Rasă', 'Breed'))}
            {field('age', t('Vârstă', 'Age'), true)}
            {select('ageGroup', t('Categorie vârstă', 'Age group'), ageGroups)}
            {select('gender', t('Sex', 'Sex'), genders, true)}
            {select('size', t('Talie', 'Size'), sizes, true)}
            {field('color', t('Culoare', 'Color'))}
            {field('temperament', t('Temperament', 'Temperament'), false, true)}
          </fieldset>

          <fieldset className="center-form-group center-fields" disabled={saving}>
            <legend>{t('Tip adopție, statut și găzduire', 'Adoption type, status and housing')}</legend>
            {select('status', t('Stare', 'Status'), animalStatuses, true)}
            {animal?.statusLocked && <p className="center-muted-text">{t('Starea nu poate fi schimbată cât timp există o vizită activă.', 'The status cannot change while the animal has an active visit.')}</p>}
            {select('housing', t('Găzduire', 'Housing'), housingOptions)}
            <label>{t('Tip adopție', 'Adoption type')}
              <select value={draft.distance ? 'distance' : 'physical'} onChange={(event) => update('distance', event.target.value === 'distance')}>
                <option value="physical">{t('Adopție fizică', 'In-person adoption')}</option>
                <option value="distance">{t('Adopție la distanță', 'Distance adoption')}</option>
              </select>
            </label>
            {draft.distance && <>
              {field('needType', t('Nevoie principală', 'Primary need'))}
              <label>{t('Obiectiv lunar (RON)', 'Monthly goal (RON)')}
                <input type="number" min={1} max={1000000} step="0.01" required value={draft.monthlyGoal || ''}
                  onChange={(event) => update('monthlyGoal', event.target.valueAsNumber || 0)} />
              </label>
            </>}
          </fieldset>

          <fieldset className="center-form-group center-fields" disabled={saving}>
            <legend>{t('Sănătate și descriere', 'Health and description')}</legend>
            {([['vaccinated', 'Vaccinat', 'Vaccinated'], ['dewormed', 'Deparazitat', 'Dewormed'],
              ['sterilized', 'Sterilizat', 'Sterilized'], ['microchipped', 'Microcipat', 'Microchipped'],
              ['petFriendly', 'Prietenos cu alte animale', 'Pet friendly'], ['childFriendly', 'Prietenos cu copiii', 'Child friendly'],
              ['apartmentFriendly', 'Potrivit pentru apartament', 'Suitable for an apartment'],
              ['houseFriendly', 'Potrivit pentru casă', 'Suitable for a house']] as const).map(([key, ro, en]) => (
              <label className="center-check" key={key}>
                <input type="checkbox" checked={Boolean(draft[key])} onChange={(event) => update(key, event.target.checked)} />
                {t(ro, en)}
              </label>
            ))}
            {field('allergiesAndConditions', t('Alergii și afecțiuni', 'Allergies and conditions'), false, true)}

            <label className="center-wide">
              {t('Descriere (Română)', 'Description (Romanian)')} *
              <textarea
                required
                rows={4}
                maxLength={1500}
                value={draft.description}
                onChange={(event) => {
                  event.target.setCustomValidity(event.target.value.trim() ? '' : t('Completează descrierea în română.', 'Enter the Romanian description.'));
                  update('description', event.target.value);
                }}
              />
            </label>

            <label className="center-wide">
              {t('Descriere (Engleză)', 'Description (English)')}
              <textarea
                rows={4}
                maxLength={1500}
                placeholder={t('Adaugă traducerea în engleză a descrierii...', 'Add the English translation of the description...')}
                value={draft.descriptionEn ?? ''}
                onChange={(event) => update('descriptionEn', event.target.value)}
              />
            </label>
          </fieldset>

          {confirmSave ? (
            <div className="center-save-confirm" role="alert">
              <p>
                <strong>{t('Ești sigur că vrei să salvezi modificările?', 'Are you sure you want to save these changes?')}</strong>
                <span>
                  {t(
                    `Datele pentru ${previewAnimal.name} vor fi actualizate în catalog.`,
                    `The details for ${previewAnimal.name} will be updated in the catalog.`
                  )}
                </span>
              </p>
              <div className="center-inline">
                <button type="button" className="center-primary" disabled={saving || loadingPhotos || photos.length > 4} onClick={commitSave}>
                  {t('Confirmă salvarea', 'Confirm save')}
                </button>
                <button type="button" disabled={saving} onClick={() => setConfirmSave(false)}>
                  {t('Renunță', 'Cancel')}
                </button>
              </div>
            </div>
          ) : (
            <button className="center-primary" type="submit" disabled={saving || loadingPhotos}>
              {t('Salvează animalul', 'Save animal')}
            </button>
          )}
        </div>

        <aside className="center-animal-preview">
          <h3>{t('Previzualizare card catalog', 'Catalog card preview')}</h3>
          <div className="center-preview-card-wrap">
            <AnimalCard
              animal={previewAnimal as any}
              isDistanceMode={draft.distance}
              showFavorite={false}
              detailsLabel={t('Vezi detalii', 'View details')}
              onViewDetails={() => {
                if (window.innerWidth <= 768) {
                  const cleanId = String(previewAnimal.id).replace(/^catalog-/, '');
                  const editTarget = animal ? animal.id : 'nou';
                  const exactReturnUrl = `/panou-centru/animale?edit=${encodeURIComponent(editTarget)}${defaultDistance ? '&distanta=da' : ''}`;
                  navigate(`/animal/${encodeURIComponent(cleanId)}`, {
                    state: {
                      animal: {
                        ...previewAnimal,
                        id: cleanId,
                        sex: previewAnimal.gender || 'Femelă',
                        location: centerName,
                        locationType: previewAnimal.housing === 'foster' ? 'Foster' : 'Centru',
                      },
                      isDistanceMode: draft.distance,
                      from: 'centru-edit',
                      returnTo: exactReturnUrl,
                      isCenterView: true,
                      hideScheduleVisit: true,
                    },
                  });
                } else {
                  togglePreview(true);
                }
              }}
            />
          </div>
        </aside>
      </form>

      {previewModalOpen && (
        <AnimalModal
          animal={previewAnimal as any}
          source="centru"
          isCenterView
          hideScheduleVisit
          isDistanceMode={draft.distance}
          onClose={() => togglePreview(false)}
        />
      )}
    </>
  );
}