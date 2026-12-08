import PhonePrefixSelect from '../components/PhonePrefixSelect';
import {
  petDefaults,
  type AdopterProfile,
  type CurrentPet,
} from '../data/adopterProfile';
import {
  sanitizeEmail,
  sanitizePersonName,
  sanitizePhone,
  stripEmojis,
} from '../utils/inputSanitizers';
import {
  yesNo,
  type Field,
  type Localized,
  type Option,
} from './adopterProfileFields';

export const petFields: {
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

type UpdateProfile = <K extends keyof AdopterProfile>(
  key: K,
  value: AdopterProfile[K]
) => void;

const PERSON_NAME_KEYS = new Set<string>([
  'firstName',
  'lastName',
  'city',
  'county',
]);

function sanitizeFieldInput(key: string, rawValue: string): string {
  if (PERSON_NAME_KEYS.has(key)) {
    return sanitizePersonName(rawValue);
  }
  return stripEmojis(rawValue);
}

function renderOptions(options: readonly Option[], en: boolean) {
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

export function ProfileField({
  field,
  source,
  email,
  en,
  update,
  onEmailChange,
  required,
}: {
  field: Field;
  source: AdopterProfile;
  email: string;
  en: boolean;
  update: UpdateProfile;
  onEmailChange?: (email: string) => void;
  required?: boolean;
}) {
  const translate = ([ro, english]: Localized) => (en ? english : ro);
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
                      ? [...source.speciesInterest, id]
                      : source.speciesInterest.filter((item) => item !== id)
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
          onChange={(event) => update(key, event.target.checked ? 'yes' : 'no')}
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
        readOnly={!onEmailChange}
        required={required}
        onChange={(event) => onEmailChange?.(sanitizeEmail(event.target.value))}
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
          required={required}
          onChange={(event) => update(key, sanitizePhone(event.target.value))}
        />
      </div>
    );
  } else if (options) {
    control = (
      <select
        id={key}
        value={source[key]}
        required={required}
        onChange={(event) => update(key, event.target.value)}
      >
        {renderOptions(options, en)}
      </select>
    );
  } else if (type === 'textarea') {
    control = (
      <textarea
        id={key}
        rows={3}
        maxLength={1500}
        value={source[key]}
        required={required}
        onChange={(event) => update(key, stripEmojis(event.target.value))}
      />
    );
  } else {
    control = (
      <input
        id={key}
        type={type ?? 'text'}
        autoComplete={autoComplete}
        value={source[key]}
        required={required}
        maxLength={
          key === 'address' ? 320 : type === 'number' ? undefined : 100
        }
        min={type === 'number' ? 0 : undefined}
        max={max}
        step={
          key === 'housingArea' || key === 'gardenArea' ? 0.0001 : undefined
        }
        onChange={(event) =>
          update(
            key,
            type === 'number'
              ? event.target.value
              : sanitizeFieldInput(key, event.target.value)
          )
        }
      />
    );
  }
  return (
    <>
      <div className="adopter-profile-label-row">
        <label htmlFor={key}>{translate(field.title)}</label>
        {key === 'email' && !onEmailChange && (
          <span className="adopter-profile-verified-pill">
            ✓ {en ? 'Verified account' : 'Cont verificat'}
          </span>
        )}
      </div>
      {control}
    </>
  );
}

export function ProfilePets({
  source,
  isEditable,
  en,
  update,
}: {
  source: AdopterProfile;
  isEditable: boolean;
  en: boolean;
  update: UpdateProfile;
}) {
  const translate = ([ro, english]: Localized) => (en ? english : ro);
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
                const sanitized = options
                  ? value
                  : key === 'species'
                    ? sanitizePersonName(value)
                    : stripEmojis(value);
                update(
                  'currentPets',
                  source.currentPets.map((item, i) =>
                    i === index ? { ...item, [key]: sanitized } : item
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
                      {renderOptions(options, en)}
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
                  source.currentPets.filter((_, i) => i !== index)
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
          disabled={source.currentPets.length >= 20}
          onClick={() =>
            update('currentPets', [...source.currentPets, { ...petDefaults }])
          }
        >
          + {en ? 'Add a pet' : 'Adaugă un animal'}
        </button>
      )}
    </div>
  );
}