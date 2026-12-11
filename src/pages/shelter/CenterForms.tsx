import { useState } from 'react';
import { AnimalCard } from '../../components/AnimalCard';
import PhonePrefixSelect from '../../components/PhonePrefixSelect';
import {
  animalStatuses, dateKey, readImage, timeInMinutes,
  type CenterAnimal, type CenterProfile, type CenterSchedule, type Translate,
} from './centerData';

type ImageInputProps = { t: Translate; value?: string; onChange: (value: string) => void };

function ImageInput({ t, value, onChange }: ImageInputProps) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="center-image-input">
      {value && <img src={value} alt={t('Previzualizare', 'Preview')} />}
      <label>
        {t('Logo / Poză de profil centru', 'Center logo / profile photo')}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={async (event) => {
          const input = event.currentTarget;
          const file = input.files?.[0];
          if (!file) return;
          try {
            onChange(await readImage(file));
            setFailed(false);
          } catch {
            setFailed(true);
            input.value = '';
          }
        }} />
      </label>
      {value && <button type="button" onClick={() => onChange('')}>{t('Elimină fotografia', 'Remove photo')}</button>}
      {failed && <p role="alert">{t('Alege o imagine JPG, PNG sau WebP de maximum 750 KB.', 'Choose a JPG, PNG or WebP image up to 750 KB.')}</p>}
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

export function CenterProfileForm({ t, profile, startEditing, onSave }: {
  t: Translate; profile: CenterProfile; startEditing: boolean; onSave: (profile: CenterProfile) => boolean;
}) {
  const [draft, setDraft] = useState(profile);
  const [editing, setEditing] = useState(startEditing);
  function toggleEdit() {
    setDraft(profile);
    setEditing(!editing);
  }
  const update = <K extends keyof CenterProfile>(key: K, value: CenterProfile[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };
  const field = (key: keyof Omit<CenterProfile, 'acceptsDonations'>, label: string, type = 'text', required = false) => (
    <label key={key}>{label}{required && ' *'}
      <input type={type} required={required} value={draft[key]} maxLength={200}
        min={type === 'number' ? 0 : undefined} step={type === 'number' ? '0.01' : undefined}
        pattern={required && type === 'text' ? '.*\\S.*' : undefined}
        onChange={(event) => update(key, event.target.value)} />
    </label>
  );
  return (
    <form className="center-stack center-profile-form" onSubmit={(event) => {
      event.preventDefault();
      if (!editing) return;
      const profile = {
        ...draft, name: draft.name.trim(), city: draft.city.trim(), address: draft.address.trim(),
        iban: draft.iban.replace(/\s/g, '').toUpperCase(),
      };
      if (onSave(profile)) {
        setDraft(profile);
        setEditing(false);
      }
    }}>
      {!editing && <button className="center-primary" type="button" onClick={toggleEdit}>{t('Editează datele centrului', 'Edit center details')}</button>}
      <fieldset disabled={!editing} className="center-panel center-fields" id="identitate">
        <legend>{t('Identitate și locație', 'Identity and location')}</legend>
        {field('name', t('Denumire centru / asociație', 'Center / association name'), 'text', true)}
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
        {field('city', t('Localitate / Oraș', 'Town / City'), 'text', true)}
        {field('address', t('Adresă sediu', 'Street address'), 'text', true)}
        {field('cui', 'CUI / CIF')}
        {editing ? <ImageInput t={t} value={draft.logo} onChange={(value) => update('logo', value)} /> :
          draft.logo && <img className="center-logo-preview" src={draft.logo} alt={t('Logo centru', 'Center logo')} />}
      </fieldset>
      <fieldset disabled={!editing} className="center-panel center-fields">
        <legend>{t('Contact și descriere', 'Contact and description')}</legend>
        {field('contact', t('Persoană de contact', 'Contact person'))}
        <div>
          <label htmlFor="center-phone">{t('Telefon', 'Phone')}</label>
          <div className="center-inline center-phone">
            <PhonePrefixSelect value={draft.prefix} onChange={(value) => update('prefix', value)}
              ariaLabel={t('Prefix țară', 'Country code')} />
            <input id="center-phone" type="tel" autoComplete="tel-national" value={draft.phone}
              maxLength={24} onChange={(event) => update('phone', event.target.value)} />
          </div>
        </div>
        {field('email', t('Email oficial', 'Official email'), 'email')}
        {field('website', 'Website / Facebook')}
        <label className="center-wide">{t('Descriere centru', 'Center description')}
          <textarea rows={4} maxLength={1500} value={draft.description}
            onChange={(event) => update('description', event.target.value)} />
        </label>
      </fieldset>
      <fieldset disabled={!editing} className="center-panel center-fields" id="cont-bancar">
        <legend>{t('Date bancare și donații', 'Bank details and donations')}</legend>
        {field('holder', t('Titular cont', 'Account holder'))}
        {field('bank', t('Bancă', 'Bank'))}
        <label>IBAN
          <input value={draft.iban} maxLength={42} autoComplete="off"
            pattern="[A-Za-z]{2}[0-9]{2}(?: ?[A-Za-z0-9]){11,30}"
            onChange={(event) => update('iban', event.target.value)} />
        </label>
        {field('contribution', t('Contribuție standard adopție (RON)', 'Standard adoption contribution (RON)'), 'number')}
        <label className="center-check center-wide">
          <input type="checkbox" checked={draft.acceptsDonations} onChange={(event) => update('acceptsDonations', event.target.checked)} />
          {t('Acceptă donații generale către centru', 'Accept general donations to the center')}
        </label>
      </fieldset>
      {editing && <div className="center-inline">
        <button className="center-primary" type="submit">{t('Salvează datele centrului', 'Save center details')}</button>
        <button type="button" onClick={toggleEdit}>{t('Anulează modificările', 'Discard changes')}</button>
      </div>}
    </form>
  );
}

export function CenterScheduleForm({ t, schedule, singleDay = false, onSave, onCancel }: {
  t: Translate; schedule: CenterSchedule; singleDay?: boolean; onSave: (schedule: CenterSchedule) => void; onCancel?: () => void;
}) {
  const [draft, setDraft] = useState(schedule);
  const [failed, setFailed] = useState(false);
  const names = t('Lu,Ma,Mi,Jo,Vi,Sâ,Du', 'Mon,Tue,Wed,Thu,Fri,Sat,Sun').split(',');
  return (
    <form className="center-fields" onSubmit={(event) => {
      event.preventDefault();
      const openMinutes = timeInMinutes(draft.end) - timeInMinutes(draft.start);
      const invalid = openMinutes < draft.duration * draft.limit || (!singleDay && !draft.weekdays.length);
      setFailed(invalid);
      if (!invalid) onSave(draft);
    }}>
      <label>{t('Deschidere', 'Opens')}
        <input required type="time" value={draft.start} onChange={(event) => setDraft({ ...draft, start: event.target.value })} />
      </label>
      <label>{t('Închidere', 'Closes')}
        <input required type="time" value={draft.end} onChange={(event) => setDraft({ ...draft, end: event.target.value })} />
      </label>
      <label>{t('Programări pe zi', 'Visits per day')}
        <input required type="number" min={1} max={100} value={draft.limit || ''}
          onChange={(event) => setDraft({ ...draft, limit: event.target.valueAsNumber || 0 })} />
      </label>
      <label>{t('Durata unei vizite (minute)', 'Visit duration (minutes)')}
        <input required type="number" min={5} max={240} step={5} value={draft.duration || ''}
          onChange={(event) => setDraft({ ...draft, duration: event.target.valueAsNumber || 0 })} />
      </label>
      {!singleDay && <fieldset className="center-wide center-inline">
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
        <button className="center-primary" type="submit">{t('Salvează programul', 'Save schedule')}</button>
        {onCancel && <button type="button" onClick={onCancel}>{t('Anulează modificările', 'Discard changes')}</button>}
      </div>
    </form>
  );
}

const speciesOptions = [
  ['Câine', 'Câine', 'Dog'], ['Pisică', 'Pisică', 'Cat'], ['Iepure', 'Iepure', 'Rabbit'],
  ['Papagal', 'Papagal', 'Parrot'], ['Dihor', 'Dihor', 'Ferret'], ['Țestoasă', 'Țestoasă', 'Turtle'],
  ['Altă specie', 'Altă specie', 'Other species'],
] as const;
const ageGroups = [['young', 'Pui', 'Young'], ['adult', 'Adult', 'Adult'], ['senior', 'Senior', 'Senior']] as const;
const sizes = [['small', 'Mică', 'Small'], ['medium', 'Medie', 'Medium'], ['large', 'Mare', 'Large']] as const;
const genders = [['male', 'Mascul', 'Male'], ['female', 'Femelă', 'Female']] as const;
const housingOptions = [['center', 'Centru', 'Center'], ['foster', 'Foster', 'Foster']] as const;

export function CenterAnimalForm({ t, animal, centerName, onSave }: {
  t: Translate; animal?: CenterAnimal; centerName: string; onSave: (animal: CenterAnimal) => void;
}) {
  const [draft, setDraft] = useState<CenterAnimal>(() => animal ?? ({
    id: crypto.randomUUID(), name: '', species: '', age: '', size: '', gender: '',
    description: '', status: 'available', vaccinated: false, dewormed: false,
    sterilized: false, imageUrl: '', distance: false, monthlyGoal: 0, addedOn: dateKey(new Date()),
  }));
  const [photos, setPhotos] = useState(() => animal?.photos ?? (animal?.imageUrl ? [animal.imageUrl] : []));
  const [photoError, setPhotoError] = useState('');
  const [loadingPhotos, setLoadingPhotos] = useState(false);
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
      <select value={draft[key] ?? ''} required={required} onChange={(event) => update(key, event.target.value)}>
        <option value="">{t('Alege', 'Select')}</option>
        {draft[key] && !options.some(([value]) => value === draft[key]) && <option>{draft[key]}</option>}
        {options.map(([value, ro, en]) => <option key={value} value={value}>{t(ro, en)}</option>)}
      </select>
    </label>
  );

  return (
    <form className="center-animal-editor" onSubmit={(event) => {
      event.preventDefault();
      onSave({
        ...draft, photos, imageUrl: photos[0] ?? '',
        name: draft.name.trim(), species: draft.species.trim(), age: String(draft.age).trim(),
        description: draft.description.trim(),
        adoptedOn: draft.status === 'adopted' ? draft.adoptedOn ?? dateKey(new Date()) : undefined,
        monthlyGoal: draft.distance ? draft.monthlyGoal : 0,
        needType: draft.distance ? draft.needType?.trim() : undefined,
      });
    }}>
      <div className="center-stack">
        <fieldset className="center-form-group center-stack">
          <legend>{t('Galerie fotografii', 'Photo gallery')}</legend>
          <label className="center-upload">
            <strong>{t('Încarcă fotografii', 'Upload photos')}</strong>
            <span>{t('Prima fotografie este coperta din catalog.', 'The first photo is the catalog cover.')}</span>
            <input type="file" multiple disabled={loadingPhotos || photos.length >= 4} accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const files = Array.from(event.currentTarget.files ?? []);
                event.currentTarget.value = '';
                void addPhotos(files);
              }} />
          </label>
          {photoError && <p role="alert">{photoError}</p>}
          {!!photos.length && <ul className="center-photo-list">
            {photos.map((photo, index) => <li key={index}>
              <img src={photo} alt={t(`Fotografia ${index + 1}`, `Photo ${index + 1}`)} />
              <div className="center-inline">
                {index === 0 ? <span>{t('Copertă', 'Cover')}</span> :
                  <button type="button" disabled={loadingPhotos} onClick={() => setPhotos((current) => [photo, ...current.filter((_, i) => i !== index)])}>{t('Alege copertă', 'Make cover')}</button>}
                <button type="button" disabled={loadingPhotos} onClick={() => setPhotos((current) => current.filter((_, i) => i !== index))}
                  aria-label={t(`Elimină fotografia ${index + 1}`, `Remove photo ${index + 1}`)}>×</button>
              </div>
            </li>)}
          </ul>}
        </fieldset>
        <fieldset className="center-form-group center-fields">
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
        <fieldset className="center-form-group center-fields">
          <legend>{t('Tip adopție, statut și găzduire', 'Adoption type, status and housing')}</legend>
          {select('status', t('Stare', 'Status'), animalStatuses, true)}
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
        <fieldset className="center-form-group center-fields">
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
          <label className="center-wide">{t('Descriere', 'Description')} *
            <textarea required rows={4} maxLength={1500} value={draft.description} onChange={(event) => {
              event.target.setCustomValidity(event.target.value.trim() ? '' : t('Completează descrierea.', 'Enter a description.'));
              update('description', event.target.value);
            }} />
          </label>
        </fieldset>
        <button className="center-primary" type="submit" disabled={loadingPhotos}>{t('Salvează animalul', 'Save animal')}</button>
      </div>
      <aside className="center-animal-preview">
        <h3>{t('Previzualizare card catalog', 'Catalog card preview')}</h3>
        <div inert>
          <AnimalCard animal={{ ...draft, name: draft.name || t('Nume animal', 'Animal name'),
            imageUrl: photos[0], shelter: centerName }} isDistanceMode={draft.distance} showFavorite={false} />
        </div>
      </aside>
    </form>
  );
}
