import type { AdopterProfile, ProfileTextKey } from '../data/adopterProfile';

export type Localized = readonly [ro: string, en: string];
export type Option = readonly [value: string, ro: string, en: string];

export type Field = {
  key: ProfileTextKey | 'email' | 'speciesInterest';
  title: Localized;
  options?: readonly Option[];
  type?: 'number' | 'textarea' | 'checkbox';
  when?: (profile: AdopterProfile) => boolean;
  optional?: boolean;
  span?: boolean;
  autoComplete?: string;
  max?: number;
};

export const yesNo = [
  ['yes', 'Da', 'Yes'],
  ['no', 'Nu', 'No'],
] as const;

export const romaniaCountyOptions: Option[] = [
  'Alba', 'Arad', 'Argeș', 'Bacău', 'Bihor', 'Bistrița-Năsăud', 'Botoșani', 'Brașov', 'Brăila',
  'București', 'Buzău', 'Caraș-Severin', 'Călărași', 'Cluj', 'Constanța', 'Covasna',
  'Dâmbovița', 'Dolj', 'Galați', 'Giurgiu', 'Gorj', 'Harghita', 'Hunedoara', 'Ialomița', 'Iași',
  'Ilfov', 'Maramureș', 'Mehedinți', 'Mureș', 'Neamț', 'Olt', 'Prahova', 'Satu Mare',
  'Sălaj', 'Sibiu', 'Suceava', 'Teleorman', 'Timiș', 'Tulcea', 'Vaslui', 'Vâlcea', 'Vrancea',
].map((county): Option => [county, county, county]);

const counts = (min: number, max: number): Option[] =>
  Array.from({ length: max - min + 1 }, (_, index) => {
    const value = String(index + min);
    return [value, value, value];
  });

export const sections: {
  id: string;
  title: Localized;
  description: Localized;
  fields: Field[];
}[] = [
  {
    id: 'contact',
    title: ['Date personale și de contact', 'Personal and contact details'],
    description: [
      'Datele folosite pentru confirmarea vizitei.',
      'Details used to confirm your visit.',
    ],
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
        key: 'cityCounty',
        title: ['Județ', 'County'],
        options: romaniaCountyOptions,
      },
      {
        key: 'ageGroup',
        title: ['Grupa de vârstă', 'Age group'],
        options: ['18–24', '25–34', '35–44', '45–54', '55–64', '65+'].map(
          (age): Option => [age, age, age]
        ),
      },
      {
        key: 'address',
        title: ['Adresă completă de domiciliu (oraș, stradă, nr.)', 'Full home address (city, street, no.)'],
        span: true,
        autoComplete: 'street-address',
      },
    ],
  },
  {
    id: 'locuinta',
    title: ['Locuința mea', 'My home'],
    description: [
      'Descrie spațiul în care va locui animalul.',
      'Describe the space where the animal will live.',
    ],
    fields: [
      {
        key: 'housing',
        title: ['Tip de locuință', 'Housing type'],
        options: [
          ['apartment', 'Apartament', 'Apartment'],
          ['house', 'Casă', 'House'],
          ['other', 'Altă locuință', 'Other'],
        ],
      },
      {
        key: 'tenure',
        title: ['Regim locuință', 'Housing arrangement'],
        options: [
          ['own', 'Proprietate personală', 'Owner'],
          [
            'rent',
            'Chirie cu acordul proprietarului',
            'Renting with landlord’s permission',
          ],
          ['family', 'Locuiesc cu familia', 'Living with family'],
        ],
      },
      {
        key: 'housingArea',
        title: ['Suprafață utilă (m²)', 'Floor area (m²)'],
        type: 'number',
        max: 999999.9999,
      },
      {
        key: 'hasGarden',
        title: ['Ai curte sau grădină?', 'Do you have a garden or yard?'],
        options: yesNo,
      },
      {
        key: 'gardenArea',
        title: ['Suprafața curții (m²)', 'Yard area (m²)'],
        type: 'number',
        max: 999999.9999,
        when: (p) => p.hasGarden === 'yes',
      },
      {
        key: 'gardenFenced',
        title: ['Curtea este complet îngrădită?', 'Is the yard fully fenced?'],
        options: yesNo,
        when: (p) => p.hasGarden === 'yes',
      },
      {
        key: 'fenceHeight',
        title: [
          'Înălțimea aproximativă a gardului și porții',
          'Approximate fence and gate height',
        ],
        when: (p) => p.hasGarden === 'yes' && p.gardenFenced === 'yes',
      },
      {
        key: 'hasFloors',
        title: [
          'Locuința sau imobilul are etaje?',
          'Does the home or building have stairs?',
        ],
        options: yesNo,
      },
      {
        key: 'hasElevator',
        title: ['Există lift?', 'Is there a lift?'],
        options: yesNo,
        when: (p) => p.hasFloors === 'yes',
      },
    ],
  },
  {
    id: 'familie',
    title: ['Gospodărie, familie și activitate', 'Household, family and work'],
    description: [
      'Include programul tău și sprijinul celor cu care locuiești.',
      'Include your routine and the support of those you live with.',
    ],
    fields: [
      {
        key: 'occupation',
        title: ['Situație profesională', 'Employment status'],
        options: [
          ['employee', 'Angajat(ă)', 'Employed'],
          ['student', 'Student(ă) / Elev(ă)', 'Student'],
          ['retired', 'Pensionar(ă)', 'Retired'],
          ['unemployed', 'Șomer(ă)', 'Unemployed'],
          ['self-employed', 'Liber-profesionist(ă)', 'Self-employed'],
          ['other', 'Altă situație', 'Other'],
        ],
      },
      {
        key: 'occupationField',
        title: ['Ocupație sau domeniu (opțional)', 'Occupation or field (optional)'],
        optional: true,
      },
      {
        key: 'workMode',
        title: ['Mod de lucru sau program zilnic', 'Work setup or routine'],
        options: [
          ['remote', 'De acasă', 'Remote'],
          ['hybrid', 'Hibrid', 'Hybrid'],
          ['onsite', 'La birou sau pe teren', 'On-site'],
          ['shifts', 'Flexibil sau în ture', 'Flexible or shifts'],
          ['other', 'Alt program', 'Other'],
        ],
      },
      {
        key: 'householdSize',
        title: [
          'Număr total de persoane în locuință',
          'Number of people in your home',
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
        when: (p) => p.children === '0',
      },
      {
        key: 'familyAgrees',
        title: [
          'Toți cei cu care locuiești sunt de acord cu adopția?',
          'Does everyone in the household agree to adoption?',
        ],
        options: yesNo,
      },
      {
        key: 'canCollect',
        title: [
          'Poți prelua animalul personal?',
          'Can you collect the animal in person?',
        ],
        options: yesNo,
      },
      {
        key: 'maxPickupKm',
        title: [
          'Distanța maximă pe care o poți parcurge (km)',
          'Maximum distance you can travel (km)',
        ],
        type: 'number',
        max: 10000,
        when: (p) => p.canCollect === 'no',
      },
    ],
  },
  {
    id: 'conditii-de-trai',
    title: [
      'Experiență și condiții de trai',
      'Experience and living arrangements',
    ],
    description: [
      'Spune-ne ce experiență ai cu animalele și cum va arăta rutina lor.',
      'Describe your experience with animals and their expected routine.',
    ],
    fields: [
      {
        key: 'speciesInterest',
        title: ['Specii de interes', 'Species of interest'],
        span: true,
        options: [
          ['dog', 'Câine', 'Dog'],
          ['cat', 'Pisică', 'Cat'],
          ['rabbit', 'Iepure', 'Rabbit'],
          ['bird', 'Pasăre', 'Bird'],
          ['rodent', 'Rozătoare', 'Rodents'],
          ['other', 'Altele', 'Other'],
        ],
      },
      {
        key: 'experienceLevel',
        title: ['Experiență cu animalele', 'Experience with animals'],
        options: [
          ['first', 'Prima adopție', 'First adoption'],
          ['past', 'Am mai avut animale', 'I have had pets before'],
          ['current', 'Am animale în prezent', 'I currently have pets'],
        ],
      },
      {
        key: 'otherPets',
        title: [
          'Ai alte animale în locuință?',
          'Do you have other pets at home?',
        ],
        options: yesNo,
      },
      {
        key: 'experienceDetails',
        title: [
          'Detalii despre experiență (opțional)',
          'Experience details (optional)',
        ],
        type: 'textarea',
        optional: true,
        span: true,
      },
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
          'În câte zile pe săptămână se întâmplă?',
          'How many days per week will this happen?',
        ],
        options: counts(0, 7),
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
      {
        key: 'placeToSleep',
        title: ['Unde va dormi animalul?', 'Where will the animal sleep?'],
      },
      {
        key: 'outdoorAccess',
        title: [
          'Va avea acces în exterior în lipsa ta?',
          'Will the animal have outdoor access while you are away?',
        ],
        options: yesNo,
      },
    ],
  },
  {
    id: 'planuri',
    title: [
      'Planuri de viitor și disponibilitate',
      'Future plans and availability',
    ],
    description: [
      'Arată cum vei asigura îngrijirea animalului pe termen lung.',
      'Explain how you can provide long-term care.',
    ],
    fields: [
      {
        key: 'changesSchedule',
        title: [
          'Ți se va schimba programul în curând?',
          'Will your routine change soon?',
        ],
        options: yesNo,
      },
      {
        key: 'intendsToMove',
        title: [
          'Intenționezi să te muți în curând?',
          'Are you planning to move soon?',
        ],
        options: yesNo,
      },
      {
        key: 'scheduleDetails',
        title: [
          'Detalii despre schimbarea programului',
          'Details about your schedule change',
        ],
        type: 'textarea',
        span: true,
        when: (p) => p.changesSchedule === 'yes',
      },
      {
        key: 'moveDetails',
        title: ['Detalii despre mutare', 'Details about the move'],
        type: 'textarea',
        span: true,
        when: (p) => p.intendsToMove === 'yes',
      },
      {
        key: 'vacationPlan',
        title: [
          'Cine va îngriji animalul în vacanțe sau deplasări?',
          'Who will look after the animal while you travel?',
        ],
        type: 'textarea',
        span: true,
      },
      {
        key: 'adoptionPlans',
        title: [
          'Cum te vei ocupa de animal după adopție?',
          'How will you care for the animal after adoption?',
        ],
        type: 'textarea',
        span: true,
      },
      {
        key: 'acceptsFollowUp',
        title: [
          'Accept vizite de pre-adopție și monitorizare post-adopție.',
          'I agree to pre-adoption visits and post-adoption follow-up.',
        ],
        type: 'checkbox',
        span: true,
      },
      {
        key: 'agreesToNotify',
        title: [
          'Voi anunța adăpostul dacă apar probleme de adaptare sau sănătate.',
          'I will tell the shelter about adjustment or health problems.',
        ],
        type: 'checkbox',
        span: true,
      },
      {
        key: 'agreesToUpdates',
        title: [
          'Pot trimite periodic actualizări despre animal.',
          'I can send the shelter periodic updates.',
        ],
        type: 'checkbox',
        span: true,
      },
    ],
  },
  {
    id: 'preferinte',
    title: ['Precompletare și confidențialitate', 'Autofill and privacy'],
    description: [
      'Alege cum vrei să fie folosite datele tale în viitoarele cereri de pre-adopție.',
      'Choose how your profile details can be used in future pre-adoption requests.',
    ],
    fields: [
      {
        key: 'autofill',
        title: [
          'Precompletează viitoarele cereri din profil.',
          'Autofill future requests from my profile.',
        ],
        type: 'checkbox',
        span: true,
      },
      {
        key: 'autoSync',
        title: [
          'Actualizează profilul cu datele pe care le modific într-o cerere.',
          'Update my profile with changes I make in a request.',
        ],
        type: 'checkbox',
        span: true,
      },
    ],
  },
];

export function isApplicable(field: Field, profile: AdopterProfile) {
  return !field.when || field.when(profile);
}