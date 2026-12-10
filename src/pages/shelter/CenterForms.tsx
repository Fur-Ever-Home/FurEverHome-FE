import { useState } from 'react';
import PhonePrefixSelect from '../../components/PhonePrefixSelect';
import {
  animalStatuses, dateKey, readImage,
  type CenterAnimal, type CenterProfile, type CenterSchedule, type Translate,
} from './centerData';

type ImageInputProps = { t: Translate; value?: string; onChange: (value: string) => void };

function ImageInput({ t, value, onChange }: ImageInputProps) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="center-image-input">
      {value && <img src={value} alt={t('Previzualizare', 'Preview')} />}
      <label>
        {t('Alege o fotografie', 'Choose a photo')}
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

export function CenterProfileForm({ t, profile, onSave }: {
  t: Translate; profile: CenterProfile; onSave: (profile: CenterProfile) => void;
}) {
  const [draft, setDraft] = useState(profile);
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
    <form className="center-stack" onSubmit={(event) => {
      event.preventDefault();
      onSave({
        ...draft, name: draft.name.trim(), city: draft.city.trim(), address: draft.address.trim(),
        iban: draft.iban.replace(/\s/g, '').toUpperCase(),
      });
    }}>
      <fieldset className="center-panel center-fields" id="identitate">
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
        <ImageInput t={t} value={draft.logo} onChange={(value) => update('logo', value)} />
      </fieldset>
      <fieldset className="center-panel center-fields">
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
      <fieldset className="center-panel center-fields" id="cont-bancar">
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
      <button className="center-primary" type="submit">{t('Salvează datele centrului', 'Save center details')}</button>
    </form>
  );
}

export function CenterScheduleForm({ t, schedule, onSave }: {
  t: Translate; schedule: CenterSchedule; onSave: (schedule: CenterSchedule) => void;
}) {
  const [draft, setDraft] = useState(schedule);
  const [failed, setFailed] = useState(false);
  const names = t('Lu,Ma,Mi,Jo,Vi,Sâ,Du', 'Mon,Tue,Wed,Thu,Fri,Sat,Sun').split(',');
  return (
    <form className="center-fields" onSubmit={(event) => {
      event.preventDefault();
      const invalid = draft.start >= draft.end || !draft.weekdays.length;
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
      <fieldset className="center-wide center-inline">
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
      </fieldset>
      {failed && <p className="center-wide" role="alert">{t('Alege cel puțin o zi și un interval orar valid.', 'Choose at least one day and a valid time range.')}</p>}
      <button className="center-primary" type="submit">{t('Salvează programul', 'Save schedule')}</button>
    </form>
  );
}

export function CenterAnimalForm({ t, animal, onSave }: {
  t: Translate; animal?: CenterAnimal; onSave: (animal: CenterAnimal) => void;
}) {
  const [draft, setDraft] = useState<CenterAnimal>(() => animal ?? ({
    id: crypto.randomUUID(), name: '', species: '', age: '', size: '', gender: '',
    description: '', status: 'available', vaccinated: false, dewormed: false,
    sterilized: false, imageUrl: '', distance: false, monthlyGoal: 0, addedOn: dateKey(new Date()),
  }));
  const notes = [
    ['vaccinated', t('Vaccinat', 'Vaccinated')], ['dewormed', t('Deparazitat', 'Dewormed')],
    ['sterilized', t('Sterilizat', 'Sterilized')], ['distance', t('Adopție la distanță', 'Distance adoption')],
  ] as const;
  const texts = [['name', t('Nume', 'Name')], ['species', t('Specie', 'Species')], ['age', t('Vârstă', 'Age')]] as const;
  const sizeOptions = [['small', 'Mică', 'Small'], ['medium', 'Medie', 'Medium'], ['large', 'Mare', 'Large']] as const;
  const genderOptions = [['male', 'Mascul', 'Male'], ['female', 'Femelă', 'Female']] as const;
  const optionFields = [
    ['size', t('Talie', 'Size'), sizeOptions],
    ['gender', t('Sex', 'Sex'), genderOptions],
    ['status', t('Stare', 'Status'), animalStatuses],
  ] as const;

  return (
    <form className="center-fields" onSubmit={(event) => {
      event.preventDefault();
      onSave({
        ...draft,
        name: draft.name.trim(), species: draft.species.trim(), age: String(draft.age).trim(),
        description: draft.description.trim(),
        adoptedOn: draft.status === 'adopted' ? draft.adoptedOn ?? dateKey(new Date()) : undefined,
      });
    }}>
      {texts.map(([key, label]) => <label key={key}>{label} *
        <input required pattern=".*\S.*" maxLength={80} value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} />
      </label>)}
      {optionFields.map(([key, label, options]) => <label key={key}>{label} *
        <select required value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}>
          <option value="">{t('Alege', 'Select')}</option>
          {options.map(([value, ro, en]) => <option key={value} value={value}>{t(ro, en)}</option>)}
        </select>
      </label>)}
      <label className="center-wide">{t('Descriere', 'Description')} *
        <textarea required rows={4} maxLength={1500} value={draft.description}
          onChange={(event) => {
            event.target.setCustomValidity(event.target.value.trim() ? '' : t('Completează descrierea.', 'Enter a description.'));
            setDraft({ ...draft, description: event.target.value });
          }} />
      </label>
      <ImageInput t={t} value={draft.imageUrl} onChange={(value) => setDraft((current) => ({ ...current, imageUrl: value }))} />
      <div className="center-stack">
        {notes.map(([key, name]) => <label className="center-check" key={key}>
          <input type="checkbox" checked={Boolean(draft[key])} onChange={(event) => setDraft({ ...draft, [key]: event.target.checked })} />
          {name}
        </label>)}
      </div>
      {draft.distance && <>
        <label>{t('Nevoie principală', 'Primary need')}
          <input maxLength={120} value={draft.needType ?? ''} onChange={(event) => setDraft({ ...draft, needType: event.target.value })} />
        </label>
        <label>{t('Obiectiv lunar (RON)', 'Monthly goal (RON)')}
          <input type="number" min={1} max={1000000} step="0.01" required value={draft.monthlyGoal || ''}
            onChange={(event) => setDraft({ ...draft, monthlyGoal: event.target.valueAsNumber || 0 })} />
        </label>
      </>}
      <button className="center-primary" type="submit">{t('Salvează animalul', 'Save animal')}</button>
    </form>
  );
}
