export const panoulMeuTranslations = {
  ro: {
    // Card maro de sus (hero / bun venit)
    eyebrow: 'PANOUL MEU',
    welcomeBack: 'Bine ai revenit',
    subtitle: (city?: string) =>
      city
        ? `Iată ce se întâmplă cu cererile și animalele tale din ${city}.`
        : 'Iată ce se întâmplă cu cererile și animalele tale.',

    // Cele 3 chenare albe din cardul maro
    activeAdoptionRequestSingular: 'Cerere de adopție activă',
    activeAdoptionRequestsPlural: 'Cereri de adopție active',
    favoriteAnimalsLabel: 'Animale favorite',
    profileCompletedLabel: 'Profil completat',

    // Secțiunea „Cererile mele”
    myRequestsTitle: 'Cererile mele',
    viewAllRequests: 'Vezi toate cererile →',
    statusPending: 'În analiză',
    statusApproved: 'Aprobat',
    statusRejected: 'Respinsă',
    stepSubmitted: 'Trimis',
    stepInReview: 'În analiză',
    stepVisit: 'Aprobat',

    // Secțiunea „Recomandări pentru tine”
    recommendationsTitle: (city?: string) =>
      city ? `Recomandări pentru tine în ${city}` : 'Recomandări pentru tine',
    recommendationsSubtitle: (city?: string) =>
      city
        ? `Alese pe baza istoricului tău în ${city}`
        : 'Alese pe baza preferințelor și istoricului tău',
    prevRecommendationsAria: 'Recomandările anterioare',
    nextRecommendationsAria: 'Următoarele recomandări',

    // Carduri animale și etichete comune
    statusAvailable: 'Disponibil',
    statusReserved: 'Rezervat',
    viewDetailsAndApply: 'Vezi detalii & Aplică',
    genderMale: 'Mascul',
    genderFemale: 'Femelă',
    speciesDog: 'câine',
    speciesCat: 'pisică',
    sizeSmall: 'talie mică',
    sizeMedium: 'talie medie',
    sizeLarge: 'talie mare',
    yearSingular: 'an',
    yearsPlural: 'ani',
    monthSingular: 'lună',
    monthsPlural: 'luni',
  },
  en: {
    // Card maro de sus (hero / bun venit)
    eyebrow: 'MY DASHBOARD',
    welcomeBack: 'Welcome back',
    subtitle: (city?: string) =>
      city
        ? `Here is what is happening with your requests and animals in ${city}.`
        : 'Here is what is happening with your requests and animals.',

    // Cele 3 chenare albe din cardul maro
    activeAdoptionRequestSingular: 'Active adoption request',
    activeAdoptionRequestsPlural: 'Active adoption requests',
    favoriteAnimalsLabel: 'Favorite animals',
    profileCompletedLabel: 'Profile completed',

    // Secțiunea „Cererile mele”
    myRequestsTitle: 'My requests',
    viewAllRequests: 'View all requests →',
    statusPending: 'In review',
    statusApproved: 'Approved',
    statusRejected: 'Rejected',
    stepSubmitted: 'Submitted',
    stepInReview: 'In review',
    stepVisit: 'Approved',

    // Secțiunea „Recomandări pentru tine”
    recommendationsTitle: (city?: string) =>
      city ? `Recommendations for you in ${city}` : 'Recommendations for you',
    recommendationsSubtitle: (city?: string) =>
      city
        ? `Picked based on your history in ${city}`
        : 'Picked based on your preferences and history',
    prevRecommendationsAria: 'Previous recommendations',
    nextRecommendationsAria: 'Next recommendations',

    // Carduri animale și etichete comune
    statusAvailable: 'Available',
    statusReserved: 'Reserved',
    viewDetailsAndApply: 'View details & Apply',
    genderMale: 'Male',
    genderFemale: 'Female',
    speciesDog: 'dog',
    speciesCat: 'cat',
    sizeSmall: 'small size',
    sizeMedium: 'medium size',
    sizeLarge: 'large size',
    yearSingular: 'year',
    yearsPlural: 'years',
    monthSingular: 'month',
    monthsPlural: 'months',
  },
};