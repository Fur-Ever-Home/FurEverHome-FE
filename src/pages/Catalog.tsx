import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import Footer from '../components/Footer';
import FloatingBtn from '../components/floating-btn';
import { AnimalCard } from '../components/AnimalCard';
import { AnimalModal } from '../components/AnimalModal';
import { useLanguage } from '../useLanguage';
import { useRequests } from '../features/requests/context/RequestsContext';
import { translations } from '../translations';
import { API_BASE_URL } from '../config';
import dogIcon from '../assets/dog-icon.svg';
import FilterSidebar, { FilterState } from '../components/FilterSidebar';
import './Catalog.css';

interface Animal {
  id: number;
  id_animal?: number;
  name: string;
  species: string;
  status: string;
  gender: string;
  age: string;
  size: string;
  shelter: string;
  shelterId?: number | null;
  vaccinated: boolean;
  dewormed: boolean;
  sterilized: boolean;
  imageUrl: string;
  breed?: string;
  sex?: string;
  temperament?: string;
  color?: string;
  location?: string;
  locationType?: string;
  images?: string[];
  microchipped?: boolean;
  petFriendly?: boolean;
  childFriendly?: boolean;
  noAllergies?: boolean;
  date?: string;
  createdAt?: string;
  isDistanceAdoption?: boolean;
  needType?: string;
  fundingPercent?: number;
  adoptionType?: string;
  description?: string;
  descriptionEn?: string;
  county?: string;
}

const initialFilterState: FilterState = {
  adoptionType: '',
  species: [],
  gender: [],
  size: [],
  ageGroup: [],
  temperament: [],
  healthState: '',
  color: [],
  county: [],
  shelter: [],
  locationType: '',
  petFriendly: false,
  childFriendly: false,
  noAllergies: false,
  microchipped: false,
  vaccinated: false,
  sterilized: false,
  dewormed: false,
};

function normalizeCategoryParam(raw: string | null): string {
  if (!raw) return '';
  const lower = raw.trim().toLowerCase();
  if (lower === 'caine' || lower === 'câine') return 'Caine';
  if (lower === 'pisica' || lower === 'pisică') return 'Pisica';
  if (lower === 'altele') return 'Altele';
  return lower;
}

function normalizeToken(value?: string): string {
  return (value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function getAnimalAgeCategory(ageRaw?: string | number): string {
  if (ageRaw === undefined || ageRaw === null) return '';
  const str = normalizeToken(String(ageRaw));
  if (!str) return '';

  if (str.includes('pui')) return 'pui';
  if (str.includes('senior')) return 'senior';

  const numMatch = str.match(/(\d+(?:[.,]\d+)?)/);
  if (!numMatch) return '';
  const num = parseFloat(numMatch[1].replace(',', '.'));
  if (Number.isNaN(num)) return '';

  const isMonths = str.includes('lun') || str.includes('month');
  const years = isMonths ? num / 12 : num;

  if (years < 1) return 'pui';
  if (years <= 3) return 'tanar';
  if (years <= 7) return 'adult';
  return 'senior';
}

export default function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const parseListParam = (...keys: string[]): string[] => {
    for (const key of keys) {
      const val = searchParams.get(key);
      if (val && val.trim()) {
        return val
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
      }
    }
    return [];
  };

  const parseBoolParam = (key: string): boolean => {
    const val = (searchParams.get(key) || '').trim().toLowerCase();
    return val === 'true' || val === '1' || val === 'da';
  };

  const rawSpeciesList = parseListParam('categorie', 'species', 'specie')
    .map((s) => normalizeCategoryParam(s))
    .filter(Boolean);
  const tipParam = searchParams.get('tip') || searchParams.get('adoptionType');
  const stateAdoptionType = (location.state as { adoptionType?: string } | null)?.adoptionType;
  const rawAdoptionType = stateAdoptionType || tipParam || '';
  const initialAdoptionType =
    rawAdoptionType === 'la_distanta' || rawAdoptionType === 'distanta'
      ? 'la_distanta'
      : rawAdoptionType === 'fizica'
        ? 'fizica'
        : '';

  const buildFiltersFromUrl = (): FilterState => ({
    ...initialFilterState,
    adoptionType: initialAdoptionType,
    species: rawSpeciesList,
    gender: parseListParam('gender', 'sex'),
    size: parseListParam('size', 'talie'),
    ageGroup: parseListParam('ageGroup', 'varsta'),
    temperament: parseListParam('temperament'),
    healthState: searchParams.get('healthState')?.trim() || '',
    color: parseListParam('color', 'culoare'),
    county: parseListParam('county', 'judet', 'oras'),
    shelter: parseListParam('shelter', 'adapost'),
    locationType: searchParams.get('locationType')?.trim() || searchParams.get('locatie')?.trim() || '',
    petFriendly: parseBoolParam('petFriendly'),
    childFriendly: parseBoolParam('childFriendly'),
    noAllergies: parseBoolParam('noAllergies'),
    microchipped: parseBoolParam('microchipped'),
    vaccinated: parseBoolParam('vaccinated'),
    sterilized: parseBoolParam('sterilized'),
    dewormed: parseBoolParam('dewormed'),
  });

  const shelterIdParam = searchParams.get('shelterId');
  const shelterId = shelterIdParam && /^[1-9]\d*$/.test(shelterIdParam) ? shelterIdParam : '';
  const navigate = useNavigate();

  const { lang } = useLanguage();
  const t = translations[lang as keyof typeof translations] || translations.ro;
  const { activeRequests } = useRequests();

  const activeRequestedAnimalIds = new Set(
    (activeRequests || [])
      .map((r) => String(r.animalId ?? '').replace(/^catalog-/, '').trim())
      .filter(Boolean)
  );
  const activeRequestedAnimalNames = new Set(
    (activeRequests || [])
      .map((r) => String(r.animalName ?? '').trim().toLowerCase())
      .filter(Boolean)
  );

  const [animals, setAnimals] = useState<Animal[]>([]);
  const [allAnimals, setAllAnimals] = useState<Animal[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAnimal, setSelectedAnimal] = useState<any | null>(null);
  const [sortOrder, setSortOrder] = useState('noi');
  const [requestVersion, setRequestVersion] = useState(0);

  const [filters, setFilters] = useState<FilterState>(() => buildFiltersFromUrl());
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  const mobileTrackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);

    const queryParams = new URLSearchParams();
    if (filters.adoptionType) queryParams.append('adoptionType', filters.adoptionType);
    if (shelterId) {
      queryParams.append('shelterId', shelterId);
    }
    if (filters.locationType) queryParams.append('locationType', filters.locationType);
    if (filters.petFriendly) queryParams.append('petFriendly', 'true');
    if (filters.childFriendly) queryParams.append('childFriendly', 'true');
    if (filters.vaccinated) queryParams.append('vaccinated', 'true');
    if (filters.sterilized) queryParams.append('sterilized', 'true');
    if (filters.dewormed) queryParams.append('dewormed', 'true');
    // Filtrarea pe județ/oraș se face client-side cu normalizeToken (ignoră diacriticele)

    const queryString = queryParams.toString();
    const url = `${API_BASE_URL}/api/animals${queryString ? `?${queryString}` : ''}`;

    fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setAnimals(Array.isArray(data) ? data : []);
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error('Eroare la preluarea animalelor:', error);
        setAnimals([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [filters, shelterId, requestVersion]);

  useEffect(() => {
    setFilters(buildFiltersFromUrl());
  }, [searchParams, initialAdoptionType]);

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/animals`)
      .then((response) => response.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setAllAnimals(data);
        }
      })
      .catch((error) => {
        console.error('Eroare la preluarea listei complete de animale:', error);
      });
  }, []);

  const selectedShelterId = Number(shelterId);
  const routeShelter = shelterId
    ? allAnimals.find((animal) => animal.shelterId === selectedShelterId)?.shelter?.trim() ||
      animals.find((animal) => animal.shelterId === selectedShelterId)?.shelter?.trim() ||
      searchParams.get('shelter')?.trim() || `#${shelterId}`
    : '';

  const clearShelterParams = () => {
    if (!searchParams.has('shelterId')) return;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('shelterId');
    nextParams.delete('shelter');
    setSearchParams(nextParams, { replace: true });
  };

  const handleFilterChange = (nextFilters: FilterState) => {
    if (
      shelterId &&
      nextFilters.shelter.length === 1 &&
      nextFilters.shelter[0] === routeShelter
    ) {
      setFilters({ ...nextFilters, shelter: filters.shelter });
      return;
    }
    clearShelterParams();
    setFilters(nextFilters);
  };

  const handleClearShelter = () => {
    clearShelterParams();
    setFilters((previous) => ({ ...previous, shelter: [] }));
  };

  const handleResetFilters = () => {
    setSearchParams({}, { replace: true });
    setFilters(initialFilterState);
  };

  const isDistanceMode = filters.adoptionType === 'la_distanta';

  const normalizeText = (value?: string) => (value || '').trim().toLowerCase();

  const extractAnimalColors = (colorString?: string): string[] => {
    if (!colorString) return [];
    return colorString
      .split(/[-,\s]+/)
      .map(normalizeToken)
      .filter(Boolean);
  };

  const animaleFiltrate = animals.filter((animal) => {
    const esteAnimalDistanta =
      Boolean(animal.isDistanceAdoption) ||
      animal.adoptionType?.toLowerCase().includes('distanta');
    const statusLower = (animal.status || '').trim().toLowerCase();
    if (statusLower.includes('adopt')) return false;

    const cleanId = String(animal.id ?? animal.id_animal ?? '').replace(/^catalog-/, '').trim();
    const cleanName = (animal.name || '').trim().toLowerCase();
    if (
      (cleanId && activeRequestedAnimalIds.has(cleanId)) ||
      (cleanName && activeRequestedAnimalNames.has(cleanName))
    ) {
      return false;
    }

    const matchesAdoptionType = isDistanceMode
      ? esteAnimalDistanta
      : !esteAnimalDistanta;

    const animalSpeciesNorm = normalizeToken(animal.species);
    const matchesSpecies =
      filters.species.length === 0 ||
      filters.species.some((sp) => {
        const spNorm = normalizeToken(sp);
        if (spNorm === 'altele') {
          return animalSpeciesNorm !== 'caine' && animalSpeciesNorm !== 'pisica';
        }
        return animalSpeciesNorm === spNorm;
      });

    const animalGenderNorm = normalizeToken(animal.gender || animal.sex);
    const matchesGender =
      filters.gender.length === 0 ||
      filters.gender.some((g) => animalGenderNorm === normalizeToken(g));

    const animalSizeNorm = normalizeToken(animal.size);
    const matchesSize =
      filters.size.length === 0 ||
      filters.size.some((sz) => animalSizeNorm === normalizeToken(sz));

    const matchesCounty =
      filters.county.length === 0 ||
      filters.county.some((c) =>
        normalizeToken(animal.county).includes(normalizeToken(c))
      );

    const matchesShelter = shelterId
      ? animal.shelterId === selectedShelterId
      : filters.shelter.length === 0 ||
        filters.shelter.some((s) =>
          normalizeToken(animal.shelter).includes(normalizeToken(s))
        );

    const matchesLocationType =
      !filters.locationType ||
      normalizeToken(animal.locationType).includes(
        normalizeToken(filters.locationType)
      );

    const matchesBooleans =
      (!filters.petFriendly || Boolean(animal.petFriendly)) &&
      (!filters.childFriendly || Boolean(animal.childFriendly)) &&
      (!filters.noAllergies || Boolean(animal.noAllergies)) &&
      (!filters.microchipped || Boolean(animal.microchipped)) &&
      (!filters.vaccinated || Boolean(animal.vaccinated)) &&
      (!filters.sterilized || Boolean(animal.sterilized)) &&
      (!filters.dewormed || Boolean(animal.dewormed));

    const matchesAge =
      filters.ageGroup.length === 0 ||
      filters.ageGroup.includes(getAnimalAgeCategory(animal.age));

    const animalTempNormalized = normalizeToken(animal.temperament);
    const matchesTemperament =
      filters.temperament.length === 0 ||
      filters.temperament.some((tKey) =>
        animalTempNormalized.includes(normalizeToken(tKey))
      );

    const animalColors = extractAnimalColors(animal.color);
    const matchesColor =
      filters.color.length === 0 ||
      filters.color.some((cKey) => animalColors.includes(normalizeToken(cKey)));

    return (
      matchesAdoptionType &&
      matchesSpecies &&
      matchesGender &&
      matchesSize &&
      matchesCounty &&
      matchesShelter &&
      matchesLocationType &&
      matchesAge &&
      matchesTemperament &&
      matchesColor &&
      matchesBooleans
    );
  });

  const sourceForOptions = allAnimals.length > 0 ? allAnimals : animals;

  const availableCounties = Array.from(
    new Set(sourceForOptions.map((a) => (a.county || '').trim()).filter(Boolean))
  );

  const availableShelters = Array.from(
    new Set([routeShelter, ...sourceForOptions.map((a) => (a.shelter || '').trim())].filter(Boolean))
  );

  const availableLocationTypes = Array.from(
    new Set(sourceForOptions.map((a) => (a.locationType || '').trim()).filter(Boolean))
  );

  const parseDateSafe = (value?: string): number => {
    if (!value) return NaN;
    const normalized = value.includes(' ') && !value.includes('T')
      ? value.replace(' ', 'T')
      : value;
    const ts = new Date(normalized).getTime();
    return Number.isNaN(ts) ? NaN : ts;
  };

  const getAnimalId = (animal: Animal): number => {
    return Number(animal.id ?? animal.id_animal ?? 0);
  };

  const animaleSortate = [...animaleFiltrate].sort((a, b) => {
    const timeA = parseDateSafe(a.createdAt || a.date);
    const timeB = parseDateSafe(b.createdAt || b.date);

    if (!Number.isNaN(timeA) && !Number.isNaN(timeB) && timeA !== timeB) {
      return sortOrder === 'noi' ? timeB - timeA : timeA - timeB;
    }

    const idA = getAnimalId(a);
    const idB = getAnimalId(b);
    return sortOrder === 'noi' ? idB - idA : idA - idB;
  });

  const handleMobileScroll = (direction: 'left' | 'right') => {
    if (mobileTrackRef.current) {
      const scrollAmount = 296;
      mobileTrackRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth',
      });
    }
  };

  const handleCardClick = (animalId: number, animalDataForModal: any) => {
    if (window.innerWidth <= 768) {
      navigate(`/animal/${animalId}${isDistanceMode ? '?tip=la_distanta' : ''}`, {
        state: { animal: animalDataForModal, isDistanceMode, from: 'catalog' },
      });
    } else {
      setSelectedAnimal(animalDataForModal);
    }
  };

  const sidebarFilters: FilterState =
    routeShelter && filters.shelter.length === 0
      ? { ...filters, shelter: [routeShelter] }
      : filters;

  return (
    <div className="catalog-page">
      <style>{`
        .custom-mobile-header {
          display: none !important;
        }

        @media (max-width: 768px) {
          .custom-mobile-header {
            display: block !important;
          }
          .catalog-mobile-filter-bar,
          .catalog-header-row {
            display: none !important;
          }
          .mobile-carousel-wrapper {
            display: flex !important;
            align-items: center !important;
            gap: 8px !important;
            position: relative !important;
          }
          .mobile-arrow-btn {
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            flex-shrink: 0 !important;
            width: 36px !important;
            height: 36px !important;
            border-radius: 50% !important;
            border: 1px solid #DFCEB8 !important;
            background: #FFFDF8 !important;
            color: #3F2C20 !important;
            font-size: 22px !important;
            font-weight: 700 !important;
            cursor: pointer !important;
            z-index: 3 !important;
          }
          .mobile-cards-track {
            display: flex !important;
            flex-direction: row !important;
            gap: 16px !important;
            overflow-x: auto !important;
            scroll-snap-type: x mandatory !important;
            width: 100% !important;
            padding: 4px 2px 12px !important;
          }
          .mobile-card-slide {
            flex: 0 0 84% !important;
            max-width: 320px !important;
            scroll-snap-align: center !important;
          }
        }

        .catalog-card-item > div, .mobile-card-slide > div {
          width: 100% !important;
          max-width: 100% !important;
          margin: 0 !important;
          box-sizing: border-box !important;
          overflow: hidden !important;
        }
        .catalog-card-item .animal-card-img, .mobile-card-slide .animal-card-img {
          width: 100% !important;
          height: 250px !important;
          max-width: none !important;
          object-fit: cover !important;
          object-position: center center !important;
          display: block !important;
          margin: 0 auto !important;
          padding: 0 !important;
          border-radius: 0 !important;
        }
        .catalog-card-item .card-health-overlay img, .mobile-card-slide .card-health-overlay img {
          width: 32px !important;
          height: 32px !important;
          max-width: 32px !important;
          max-height: 32px !important;
          object-fit: contain !important;
          border-radius: 50% !important;
          display: block !important;
        }

        .modal-info-scroll, .animal-modal-details {
          max-height: 380px !important;
          overflow-y: scroll !important;
          padding-right: 14px !important;
          scrollbar-width: thin !important;
          scrollbar-color: #C68642 #EFE6D8 !important;
        }
        .modal-info-scroll::-webkit-scrollbar, .animal-modal-details::-webkit-scrollbar {
          width: 8px !important;
          display: block !important;
        }
        .modal-info-scroll::-webkit-scrollbar-track, .animal-modal-details::-webkit-scrollbar-track {
          background: #EFE6D8 !important;
          border-radius: 8px !important;
        }
        .modal-info-scroll::-webkit-scrollbar-thumb, .animal-modal-details::-webkit-scrollbar-thumb {
          background-color: #C68642 !important;
          border-radius: 8px !important;
          border: 2px solid #EFE6D8 !important;
        }
        .modal-info-scroll::-webkit-scrollbar-thumb:hover, .animal-modal-details::-webkit-scrollbar-thumb:hover {
          background-color: #3F2C20 !important;
        }
      `}</style>

      <div className="catalog-layout-container">
        <FilterSidebar
          filters={sidebarFilters}
          onFilterChange={handleFilterChange}
          onApply={() => setRequestVersion((version) => version + 1)}
          onReset={handleResetFilters}
          totalResults={animaleSortate.length}
          isOpenMobile={isMobileFilterOpen}
          onCloseMobile={() => setIsMobileFilterOpen(false)}
          availableCounties={availableCounties}
          availableShelters={availableShelters}
          availableLocationTypes={availableLocationTypes}
        />

        <main className="catalog-main-content">
          <div className="custom-mobile-header">
            <h1 style={{ fontSize: '26px', lineHeight: '1.15', color: '#3F2C20', margin: '0 0 4px 0', fontFamily: 'serif', fontWeight: 'bold' }}>
              {isDistanceMode
                ? (lang === 'en' ? 'Support a friend' : 'Sprijină un prieten')
                : (lang === 'en' ? 'Find your future friend.' : 'Găsește-ți viitorul prieten.')}
            </h1>
            <h2 style={{ fontSize: '22px', lineHeight: '1.2', color: '#C68642', margin: '0 0 6px 0', fontFamily: 'serif', fontWeight: 'bold' }}>
              {isDistanceMode
                ? (lang === 'en' ? 'from a distance.' : 'de la distanță.')
                : (lang === 'en' ? 'Offer a warm home.' : 'Oferă-i un cămin cald.')}
            </h2>
            <p style={{ fontSize: '12px', color: '#5c4e43', margin: '0 0 14px 0' }}>
              {isDistanceMode
                ? (lang === 'en' ? 'Seniors and animals with special needs.' : 'Seniori și animale cu nevoi speciale.')
                : (lang === 'en' ? 'Every soul deserves a chance.' : 'Fiecare suflet merită o șansă.')}
            </p>

            <p style={{ fontSize: '11px', fontWeight: '700', color: '#6b5b4f', margin: '0 0 6px 0' }}>
              {lang === 'en' ? 'Adoption type' : 'Tip adopție'}
            </p>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
              <button
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, adoptionType: 'fizica' }))}
                style={{
                  padding: '6px 16px', borderRadius: '20px', cursor: 'pointer', fontSize: '12px', fontWeight: '600',
                  border: filters.adoptionType === 'fizica' ? '1px solid #3F2C20' : '1px solid #8c7b6c',
                  backgroundColor: filters.adoptionType === 'fizica' ? '#3F2C20' : 'transparent',
                  color: filters.adoptionType === 'fizica' ? '#FFFDF8' : '#3F2C20',
                }}
              >
                {lang === 'en' ? 'Physical' : 'Fizică'}
              </button>
              <button
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, adoptionType: 'la_distanta' }))}
                style={{
                  padding: '6px 16px', borderRadius: '20px', cursor: 'pointer', fontSize: '12px', fontWeight: '600',
                  border: isDistanceMode ? '1px solid #3F2C20' : '1px solid #8c7b6c',
                  backgroundColor: isDistanceMode ? '#3F2C20' : 'transparent',
                  color: isDistanceMode ? '#FFFDF8' : '#3F2C20',
                }}
              >
                {lang === 'en' ? 'Remote' : 'La distanță'}
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(true)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: '20px',
                  border: 'none', backgroundColor: '#3F2C20', color: '#FFFDF8', fontSize: '12px', fontWeight: '600', cursor: 'pointer',
                }}
              >
                {lang === 'en' ? 'Filter' : 'Filtrează'} <span>⚙️</span>
              </button>

              <select
                className="catalog-sort-select"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                style={{ fontSize: '12px' }}
              >
                <option value="noi">{lang === 'en' ? 'Newest' : 'Cele mai noi'}</option>
                <option value="vechi">{lang === 'en' ? 'Oldest' : 'Cele mai vechi'}</option>
              </select>
            </div>

            <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px', marginBottom: '12px' }}>
              {[
                { val: 'Caine', labelRo: 'Câini', labelEn: 'Dogs' },
                { val: 'Pisica', labelRo: 'Pisici', labelEn: 'Cats' },
                { val: 'Altele', labelRo: 'Alte animale', labelEn: 'Other animals' },
              ].map((cat) => {
                const isActive = filters.species.some(
                  (sp) => sp.toLowerCase() === cat.val.toLowerCase()
                );
                return (
                  <button
                    key={cat.val}
                    type="button"
                    onClick={() =>
                      setFilters((prev) => ({
                        ...prev,
                        species: isActive
                          ? prev.species.filter(
                              (sp) => sp.toLowerCase() !== cat.val.toLowerCase()
                            )
                          : [...prev.species, cat.val],
                      }))
                    }
                    style={{
                      padding: '5px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap',
                      border: isActive ? '1px solid #3F2C20' : '1px solid #8c7b6c',
                      backgroundColor: isActive ? '#3F2C20' : 'transparent',
                      color: isActive ? '#FFFDF8' : '#3F2C20',
                    }}
                  >
                    {lang === 'en' ? cat.labelEn : cat.labelRo}
                  </button>
                );
              })}
            </div>

            <p style={{ fontWeight: '700', color: '#3F2C20', fontSize: '14px', margin: '0 0 12px 0' }}>
              {isDistanceMode
                ? (lang === 'en' ? `${animaleSortate.length} friends waiting for a sponsor` : `${animaleSortate.length} prieteni așteaptă un sponsor`)
                : (lang === 'en' ? `${animaleSortate.length} friends are looking for a home` : `${animaleSortate.length} prieteni își caută o casă`)}
            </p>
          </div>

          <div className="catalog-mobile-filter-bar">
            <button
              type="button"
              className="btn-open-mobile-filters"
              onClick={() => setIsMobileFilterOpen(true)}
            >
              ⚙️ {lang === 'en' ? 'Filters' : 'Filtrează'} ({animaleSortate.length})
            </button>
          </div>

          <div className="catalog-header-row">
            <h1 className="catalog-title">
              {isDistanceMode
                ? (lang === 'en' ? `${animaleSortate.length} friends waiting for a sponsor` : `${animaleSortate.length} prieteni așteaptă un sponsor`)
                : (lang === 'en' ? `${animaleSortate.length} friends are looking for a home` : `${animaleSortate.length} prieteni își caută o casă`)}
            </h1>

            <div className="catalog-sort-wrapper">
              <label className="catalog-sort-label">
                {lang === 'en' ? 'Sort by:' : 'Sortează după:'}
              </label>
              <select
                className="catalog-sort-select"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              >
                <option value="noi">{lang === 'en' ? 'Newest' : 'Cele mai noi'}</option>
                <option value="vechi">{lang === 'en' ? 'Oldest' : 'Cele mai vechi'}</option>
              </select>
            </div>
          </div>

          {routeShelter && (
            <div className="catalog-filter-badge catalog-shelter-filter">
              <span>{t.shelter} · <strong>{routeShelter}</strong></span>
              <button type="button" onClick={handleClearShelter}>
                {lang === 'en' ? 'Clear shelter filter' : 'Șterge filtrul de adăpost'}
              </button>
            </div>
          )}

          {isDistanceMode && (
            <div className="distance-banner-card">
              <div className="distance-banner-icon">🤎</div>
              <div className="distance-banner-text">
                <h3>{t.distanceBannerTitle || 'Adopția la distanță'}</h3>
                <p>{t.distanceBannerDesc || 'Sprijină îngrijirea, tratamentul și cazarea unui animal care nu mai poate fi adoptat fizic.'}</p>
              </div>
            </div>
          )}

          <div className="catalog-cards-grid desktop-only-grid">
            {loading ? (
              <p className="catalog-message">{t.loading || 'Se încarcă animalele...'}</p>
            ) : animaleSortate.length === 0 ? (
              <p className="catalog-message">
                {lang === 'en' ? 'No animals found.' : 'Nu s-au găsit animale conform filtrelor selectate.'}
              </p>
            ) : (
              animaleSortate.map((animal) => {
                const animalDataForModal = {
                  ...animal,
                  breed: animal.breed || 'Rasă comună',
                  sex: animal.gender || animal.sex || 'Femelă',
                  age: animal.age || '1 an',
                  size: animal.size || 'Medie',
                  temperament: animal.temperament || 'Jucăuș',
                  color: animal.color || 'Portocaliu',
                  location: animal.shelter || animal.location || 'Centrul Casa lui Azor',
                  locationType: animal.locationType || 'Centru',
                  status: animal.status || 'Disponibil',
                  images: animal.images && animal.images.length > 0
                    ? animal.images
                    : [animal.imageUrl && animal.imageUrl.trim() !== '' ? animal.imageUrl : dogIcon],
                  microchipped: animal.microchipped ?? true,
                  petFriendly: animal.petFriendly ?? true,
                  childFriendly: animal.childFriendly ?? false,
                  noAllergies: animal.noAllergies ?? true,
                };

                return (
                  <div
                    key={animal.id}
                    onClick={() => handleCardClick(animal.id, animalDataForModal)}
                    className="catalog-card-item"
                  >
                    <AnimalCard
                      animal={{
                        ...animal,
                        imageUrl: animal.imageUrl && animal.imageUrl.trim() !== '' ? animal.imageUrl : dogIcon,
                        image: animal.imageUrl && animal.imageUrl.trim() !== '' ? animal.imageUrl : dogIcon,
                      } as any}
                      isDistanceMode={isDistanceMode || (animal as any).adoptionType === 'distanta'}
                    />
                  </div>
                );
              })
            )}
          </div>

          <div className="mobile-carousel-wrapper">
            <button
              type="button"
              className="mobile-arrow-btn left"
              onClick={() => handleMobileScroll('left')}
              aria-label="Anterior"
            >
              ‹
            </button>

            <div className="mobile-cards-track" ref={mobileTrackRef}>
              {animaleSortate.map((animal) => {
                const animalDataForModal = {
                  ...animal,
                  breed: animal.breed || 'Rasă comună',
                  sex: animal.gender || animal.sex || 'Femelă',
                  age: animal.age || '1 an',
                  size: animal.size || 'Medie',
                  temperament: animal.temperament || 'Jucăuș',
                  color: animal.color || 'Portocaliu',
                  location: animal.shelter || animal.location || 'Centrul Casa lui Azor',
                  locationType: animal.locationType || 'Centru',
                  status: animal.status || 'Disponibil',
                  images: animal.images && animal.images.length > 0
                    ? animal.images
                    : [animal.imageUrl && animal.imageUrl.trim() !== '' ? animal.imageUrl : dogIcon],
                  microchipped: animal.microchipped ?? true,
                  petFriendly: animal.petFriendly ?? true,
                  childFriendly: animal.childFriendly ?? false,
                  noAllergies: animal.noAllergies ?? true,
                };

                return (
                  <div
                    key={animal.id}
                    onClick={() => handleCardClick(animal.id, animalDataForModal)}
                    className="mobile-card-slide"
                  >
                    <AnimalCard
                      animal={{
                        ...animal,
                        imageUrl: animal.imageUrl && animal.imageUrl.trim() !== '' ? animal.imageUrl : dogIcon,
                        image: animal.imageUrl && animal.imageUrl.trim() !== '' ? animal.imageUrl : dogIcon,
                      } as any}
                      isDistanceMode={isDistanceMode || (animal as any).adoptionType === 'distanta'}
                    />
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              className="mobile-arrow-btn right"
              onClick={() => handleMobileScroll('right')}
              aria-label="Următor"
            >
              ›
            </button>
          </div>
        </main>
      </div>

      {selectedAnimal && (
        <AnimalModal
          animal={selectedAnimal}
          onClose={() => setSelectedAnimal(null)}
          isDistanceMode={isDistanceMode}
        />
      )}

      <Footer />
      <FloatingBtn />
    </div>
  );
}