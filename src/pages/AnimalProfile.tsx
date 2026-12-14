import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../useLanguage';
import { useAuthSession } from '../useAuthSession';
import { translations, translateTemperament, translateColor } from '../translations';
import { API_BASE_URL } from '../config';
import { addPendingIntent } from '../pendingIntent';
import FavoriteBtn from '../features/favorites';
import AuthRequiredModal from '../components/AuthRequiredModal';

export default function AnimalProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { lang } = useLanguage();
  const t = translations[lang as keyof typeof translations] || translations.ro;
  const { user } = useAuthSession();
  const isLoggedIn = Boolean(user);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMessage, setAuthMessage] = useState('');
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const stateAnimal = location.state?.animal;
  const [fetchedAnimal, setFetchedAnimal] = useState<any | null>(null);
  const [loading, setLoading] = useState(!stateAnimal);

  const fromPage = location.state?.from;
  const returnToPath: string | undefined = location.state?.returnTo;
  const isFromRequest = Boolean(location.state?.fromRequest || fromPage === 'cereri' || fromPage === 'cereri-adoptie' || fromPage === 'requests');
  const isCenterView = Boolean(
    location.state?.isCenterView ||
      fromPage === 'centru' ||
      fromPage === 'panou-centru' ||
      (returnToPath && returnToPath.startsWith('/panou-centru')) ||
      user?.role === 'shelter'
  );
  const hideScheduleVisit = Boolean(location.state?.hideScheduleVisit || isFromRequest || isCenterView);

  const getBackLabel = () => {
    const isEn = lang === 'en';
    if (returnToPath) {
      if (returnToPath.includes('edit=')) return isEn ? 'Back to editing' : 'Înapoi la editare';
      if (returnToPath.startsWith('/panou-centru/cereri')) return isEn ? 'Back to Requests' : 'Înapoi la Cereri';
      if (returnToPath.startsWith('/panou-centru/donatii')) return isEn ? 'Back to Donations' : 'Înapoi la Donații';
      if (returnToPath.startsWith('/panou-centru/animale')) return isEn ? 'Back to Animals' : 'Înapoi la Animale';
      if (returnToPath.startsWith('/panou-centru')) return isEn ? 'Back to Center' : 'Înapoi la Centru';
    }
    switch (fromPage) {
      case 'home':
        return isEn ? 'Back to Home' : 'Înapoi Acasă';
      case 'panou':
      case 'panoul-meu':
      case 'dashboard':
        return isEn ? 'Back to Dashboard' : 'Înapoi la Panoul meu';
      case 'cereri':
      case 'cereri-adoptie':
      case 'requests':
        return isEn ? 'Back to Requests' : 'Înapoi la Cereri';
      case 'favorite':
      case 'favorites':
        return isEn ? 'Back to Favorites' : 'Înapoi la Favorite';
      case 'adoptii-distanta':
        return isEn ? 'Back to Donations' : 'Înapoi la Donații';
      case 'adaposturi':
      case 'shelters':
        return isEn ? 'Back to Shelters' : 'Înapoi la Adăposturi';
      case 'centru':
      case 'panou-centru':
      case 'shelter':
        return isEn ? 'Back to Center' : 'Înapoi la Centru';
      case 'catalog':
      default:
        return isCenterView
          ? (isEn ? 'Back to Center' : 'Înapoi la Centru')
          : (isEn ? 'Back to animals' : 'Înapoi la animale');
    }
  };

  useEffect(() => {
    setCurrentImageIndex(0);
    const targetId = stateAnimal?.id || stateAnimal?.id_animal || id;
    if (!targetId) {
      setLoading(false);
      return;
    }

    if (!stateAnimal) setLoading(true);

    fetch(`${API_BASE_URL}/api/animals/${targetId}`)
      .then((res) => {
        if (!res.ok) throw new Error('Eroare la încărcarea detaliilor');
        return res.json();
      })
      .then((data) => {
        setFetchedAnimal((prev: any) => ({ ...(prev || {}), ...data }));
      })
      .catch((err) => {
        console.error('Eroare fetch profil animal:', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id, stateAnimal]);

  const rawAnimal = {
    ...(stateAnimal || {}),
    ...(fetchedAnimal || {}),
  };

  const isDistanceMode = Boolean(
    location.state?.isDistanceMode ||
      searchParams.get('tip') === 'la_distanta' ||
      rawAnimal?.isDistanceAdoption ||
      rawAnimal?.adoptionType === 'la_distanta' ||
      rawAnimal?.adoptionType === 'distanta'
  );

  const handleGoBack = () => {
    if (returnToPath) {
      navigate(returnToPath);
      return;
    }
    switch (fromPage) {
      case 'home':
        navigate('/');
        break;
      case 'panou':
      case 'panoul-meu':
      case 'dashboard':
        navigate('/panoul-meu');
        break;
      case 'cereri':
      case 'cereri-adoptie':
      case 'requests':
        navigate('/cereri-adoptie');
        break;
      case 'favorite':
      case 'favorites':
        navigate('/favorite');
        break;
      case 'adoptii-distanta':
        navigate('/adoptii-distanta');
        break;
      case 'adaposturi':
      case 'shelters':
        navigate('/adaposturi');
        break;
      case 'centru':
      case 'panou-centru':
      case 'shelter':
        navigate('/panou-centru');
        break;
      default:
        if (isCenterView) {
          navigate('/panou-centru');
        } else {
          navigate(isDistanceMode ? '/catalog?tip=la_distanta' : '/catalog');
        }
    }
  };

  const imagesList: string[] =
    Array.isArray(rawAnimal.images) && rawAnimal.images.length > 0
      ? rawAnimal.images
      : [
          rawAnimal.imageUrl ||
            rawAnimal.image ||
            'https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=600',
        ];

  const safeIndex = currentImageIndex < imagesList.length ? currentImageIndex : 0;
  const currentMainImage = imagesList[safeIndex];

  const getResolvedAnimalImage = () => {
    const candidates = [
      currentMainImage,
      rawAnimal.imageUrl,
      rawAnimal.image,
      ...(Array.isArray(rawAnimal.images) ? rawAnimal.images : []),
    ];
    const found = candidates.find((src) => typeof src === 'string' && src.trim() !== '');
    return found ? found.trim() : '';
  };

  const handleNextImage = () => {
    setCurrentImageIndex((prev) => (prev + 1) % imagesList.length);
  };

  const handlePrevImage = () => {
    setCurrentImageIndex((prev) => (prev - 1 + imagesList.length) % imagesList.length);
  };

  const translateSpecies = (species?: string) => {
    if (!species) return '';
    if (lang !== 'en') return species;
    const lower = species.toLowerCase();
    if (lower.includes('pis') || lower.includes('cat')) return t.speciesCat || 'Cat';
    if (lower.includes('cain') || lower.includes('dog') || lower.includes('câin')) return t.speciesDog || 'Dog';
    if (lower.includes('iepur') || lower.includes('rabbit')) return t.speciesRabbit || 'Rabbit';
    if (lower.includes('papag') || lower.includes('parrot')) return t.speciesParrot || 'Parrot';
    if (lower.includes('broasc') || lower.includes('turtle')) return t.speciesTurtle || 'Turtle';
    return species;
  };

  const translateGender = (gender?: string) => {
    if (!gender) return '';
    const lower = gender.toLowerCase();
    if (lower.includes('masc') || lower.includes('male')) return t.male || (lang === 'en' ? 'Male' : 'Mascul');
    if (lower.includes('fem') || lower.includes('female')) return t.female || (lang === 'en' ? 'Female' : 'Femelă');
    return gender;
  };

  const translateSize = (size?: string) => {
    if (!size) return '';
    if (lang !== 'en') return size;
    const lower = size.toLowerCase();
    if (lower.includes('mic')) return t.small || 'Small';
    if (lower.includes('med')) return t.medium || 'Medium';
    if (lower.includes('mar')) return t.large || 'Large';
    return size;
  };

  const translateAge = (age?: string | number) => {
    if (age === undefined || age === null) return '';
    const ageStr = String(age);
    if (lang !== 'en') return ageStr;
    return ageStr
      .replace(/\bani\b/gi, 'years')
      .replace(/\ban\b/gi, 'year')
      .replace(/\bluni\b/gi, 'months')
      .replace(/\blună\b/gi, 'month');
  };

  const speciesDisplay = translateSpecies(rawAnimal.species || rawAnimal.specie);
  const genderDisplay = translateGender(rawAnimal.gender || rawAnimal.sex);
  const ageDisplay = translateAge(rawAnimal.age || rawAnimal.varsta);
  const sizeDisplay = translateSize(rawAnimal.size || rawAnimal.talie);
  const temperamentDisplay = translateTemperament(rawAnimal.temperament, lang);
  const colorDisplay = translateColor(rawAnimal.color || rawAnimal.culoare, lang);
  const shelterDisplay = rawAnimal.shelter || rawAnimal.location || rawAnimal.numeCentru || '';
  const shelterTypeDisplay =
    lang === 'en' && (rawAnimal.locationType || rawAnimal.tipLocatie)?.toLowerCase() === 'centru'
      ? 'Center'
      : rawAnimal.locationType || rawAnimal.tipLocatie || '';

  const IconPaws = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 11c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-5 2c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm10 0c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-5 3c-2.2 0-4 1.8-4 4h8c0-2.2-1.8-4-4-4z" />
    </svg>
  );
  const IconGender = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="9" r="5" />
      <path d="M12 14v7m-3-3h6" />
    </svg>
  );
  const IconClock = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6v6l4 2" />
    </svg>
  );
  const IconRuler = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M2 12h20M2 8h4m-4 8h4m4-8h2m-2 8h2m4-8h2m-2 8h2" />
    </svg>
  );
  const IconSmile = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      <path d="M9 10h.01M15 10h.01M9 15s1.5 2 3 2 3-2 3-2" />
    </svg>
  );
  const IconDrop = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
    </svg>
  );
  const IconSyringe = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M18 2l4 4M7 13l3 3m-7-3l9 9m3-15l4 4m-8.5-1.5l5 5" />
    </svg>
  );
  const IconShield = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
  const IconPill = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m10.5 20.5 8-8a4.95 4.95 0 1 0-7-7l-8 8a4.95 4.95 0 1 0 7 7ZM8.5 8.5l7 7" />
    </svg>
  );
  const IconChip = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M9 9h6v6H9zM9 1v3m6-3v3m0 16v3M9 19v3M1 9h3m16 0h3M1 15h3m16 0h3" />
    </svg>
  );
  const IconLeaf = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M11 20A17 17 0 0 1 4 6c2.5-1.5 5-.5 7 1.5M11 20c3.5 0 7-3 8-7.5-2.5 0-5.5-1.5-7.5-4C10.5 6.5 11 3.5 11 20z" />
    </svg>
  );
  const IconShare = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <polyline points="16 6 12 2 8 6" />
      <line x1="12" y1="2" x2="12" y2="15" />
    </svg>
  );

  const animalName = rawAnimal.name || rawAnimal.nume || '';

  const handleDonatieClick = () => {
    const resolvedImage = getResolvedAnimalImage();

    if (!isLoggedIn) {
      addPendingIntent('donation', {
        id: rawAnimal.id || rawAnimal.id_animal || id || animalName,
        name: animalName,
        shelter: shelterDisplay,
        imageUrl: resolvedImage,
        images: resolvedImage ? [resolvedImage] : rawAnimal.images,
      });
      setAuthMessage(
        lang === 'en'
          ? `To donate for ${animalName}, you need to be logged in`
          : `Dacă vrei să donezi pentru ${animalName} trebuie să fii logat`
      );
      setIsAuthModalOpen(true);
      return;
    }
  };

  const handleProgrameazaVizitaClick = () => {
    const resolvedImage = getResolvedAnimalImage();

    if (!isLoggedIn) {
      addPendingIntent('visit', {
        id: rawAnimal.id || rawAnimal.id_animal || id || animalName,
        name: animalName,
        shelter: shelterDisplay,
        imageUrl: resolvedImage,
        images: resolvedImage ? [resolvedImage] : rawAnimal.images,
      });
      setAuthMessage(
        lang === 'en'
          ? `To schedule a visit with ${animalName}, you need to be logged in`
          : `Pentru a programa o vizită alături de ${animalName} trebuie să fii logat`
      );
      setIsAuthModalOpen(true);
      return;
    }
    const animalId = rawAnimal.id ?? rawAnimal.id_animal ?? id;
    if (animalId == null) return;
    addPendingIntent('visit', {
      id: animalId,
      name: animalName,
      shelter: shelterDisplay,
      imageUrl: resolvedImage,
    });
    navigate(`/formular-adoptie/${encodeURIComponent(String(animalId))}`, {
      state: { animal: { ...rawAnimal, name: animalName, shelter: shelterDisplay } },
    });
  };

  const statusLower = (rawAnimal.status || '').toLowerCase();
  const isReserved = statusLower.includes('rezerv') || statusLower.includes('reserv');
  const isAdopted = statusLower.includes('adopt');
  const statusBadgeBg = isReserved ? '#E67E22' : isAdopted ? '#7F8C8D' : '#5c7d53';

  return (
    <div style={{ backgroundColor: '#FAF6F0', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ maxWidth: '500px', margin: '0 auto', padding: '20px', width: '100%', boxSizing: 'border-box' }}>
        <button
          onClick={handleGoBack}
          style={{
            background: 'none',
            border: 'none',
            color: '#3F2C20',
            fontWeight: 'bold',
            cursor: 'pointer',
            marginBottom: '15px',
            fontSize: '15px',
            padding: 0,
          }}
        >
          ← {getBackLabel()}
        </button>

        {loading && !animalName ? (
          <p style={{ color: '#3F2C20', textAlign: 'center', padding: '40px 0' }}>
            {t.loading || (lang === 'en' ? 'Loading...' : 'Se încarcă...')}
          </p>
        ) : (
          <>
            <div
              style={{
                position: 'relative',
                borderRadius: '16px',
                overflow: 'hidden',
                marginBottom: '12px',
                height: '280px',
                backgroundColor: '#000',
              }}
            >
              <img
                src={currentMainImage}
                alt={animalName}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />

              {!isCenterView && (
                <div style={{ position: 'absolute', top: '12px', right: '12px', zIndex: 10 }}>
                  <FavoriteBtn
                    animal={{
                      ...rawAnimal,
                      id: rawAnimal.id ?? rawAnimal.id_animal ?? id ?? '',
                      name: animalName,
                      imageUrl: getResolvedAnimalImage(),
                    }}
                    isLoggedIn={isLoggedIn}
                  />
                </div>
              )}

              {imagesList.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrevImage}
                    style={{
                      position: 'absolute',
                      top: '50%',
                      left: '10px',
                      transform: 'translateY(-50%)',
                      background: '#fff',
                      border: 'none',
                      borderRadius: '50%',
                      width: '30px',
                      height: '30px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      fontWeight: 'bold',
                    }}
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={handleNextImage}
                    style={{
                      position: 'absolute',
                      top: '50%',
                      right: '10px',
                      transform: 'translateY(-50%)',
                      background: '#fff',
                      border: 'none',
                      borderRadius: '50%',
                      width: '30px',
                      height: '30px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      fontWeight: 'bold',
                    }}
                  >
                    ›
                  </button>

                  <div
                    style={{
                      position: 'absolute',
                      bottom: '12px',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      display: 'flex',
                      gap: '5px',
                    }}
                  >
                    {imagesList.map((_, idx) => (
                      <span
                        key={idx}
                        onClick={() => setCurrentImageIndex(idx)}
                        style={{
                          width: idx === safeIndex ? '16px' : '6px',
                          height: '6px',
                          borderRadius: '3px',
                          backgroundColor: idx === safeIndex ? '#fff' : 'rgba(255,255,255,0.6)',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                        }}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', overflowX: 'auto' }}>
              {imagesList.map((imgUrl, idx) => (
                <img
                  key={idx}
                  src={imgUrl}
                  alt={`${animalName}-${idx}`}
                  onClick={() => setCurrentImageIndex(idx)}
                  style={{
                    width: imagesList.length === 1 ? '88px' : '72px',
                    height: '65px',
                    flexShrink: 0,
                    borderRadius: '8px',
                    objectFit: 'cover',
                    cursor: 'pointer',
                    border: idx === safeIndex ? '2px solid #C68642' : '1px solid #DFCEB8',
                    opacity: idx === safeIndex ? 1 : 0.75,
                  }}
                />
              ))}
            </div>

            <h1
              style={{
                fontSize: '32px',
                color: '#3F2C20',
                margin: '0 0 8px 0',
                fontFamily: 'serif',
                fontWeight: 'bold',
              }}
            >
              {animalName}
            </h1>
            {!isDistanceMode && (
              <span
                style={{
                  display: 'inline-block',
                  backgroundColor: statusBadgeBg,
                  color: '#fff',
                  padding: '4px 14px',
                  borderRadius: '16px',
                  fontSize: '12px',
                  fontWeight: '600',
                  marginBottom: '15px',
                }}
              >
                {lang?.toLowerCase() === 'en'
                  ? isReserved
                    ? 'Reserved'
                    : isAdopted
                    ? 'Adopted'
                    : 'Available'
                  : rawAnimal.status || 'Disponibil'}
              </span>
            )}

            <p style={{ margin: '4px 0', fontSize: '14px', color: '#444' }}>
              <strong>{lang === 'en' ? 'Location' : 'Locație'}:</strong> {shelterDisplay}
            </p>
            <p style={{ margin: '4px 0 20px 0', fontSize: '14px', color: '#444' }}>
              <strong>{lang === 'en' ? 'Location type' : 'Tip locație'}:</strong> {shelterTypeDisplay}
            </p>

            <div
              style={{
                backgroundColor: '#FFFDF8',
                padding: '20px',
                borderRadius: '16px',
                border: '1px solid #DFCEB8',
                marginBottom: '20px',
                boxShadow: '0 4px 12px rgba(96,73,47,0.05)',
              }}
            >
              <h3
                style={{
                  marginTop: 0,
                  color: '#3F2C20',
                  fontSize: '16px',
                  marginBottom: '14px',
                  fontWeight: 'bold',
                }}
              >
                {lang === 'en' ? 'Key details' : 'Detalii cheie'}
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '11px', fontSize: '13px', color: '#333' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ color: '#555', display: 'flex' }}>
                    <IconPaws />
                  </span>{' '}
                  <strong>{lang === 'en' ? 'Species' : 'Specie'}:</strong> {speciesDisplay}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ color: '#555', display: 'flex' }}>
                    <IconGender />
                  </span>{' '}
                  <strong>{lang === 'en' ? 'Gender' : 'Sex'}:</strong> {genderDisplay}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ color: '#555', display: 'flex' }}>
                    <IconClock />
                  </span>{' '}
                  <strong>{lang === 'en' ? 'Age' : 'Vârstă'}:</strong> {ageDisplay}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ color: '#555', display: 'flex' }}>
                    <IconRuler />
                  </span>{' '}
                  <strong>{lang === 'en' ? 'Size' : 'Talie'}:</strong> {sizeDisplay}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ color: '#555', display: 'flex' }}>
                    <IconSmile />
                  </span>{' '}
                  <strong>{lang === 'en' ? 'Temperament' : 'Temperament'}:</strong> {temperamentDisplay}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ color: '#555', display: 'flex' }}>
                    <IconDrop />
                  </span>{' '}
                  <strong>{lang === 'en' ? 'Color' : 'Culoare'}:</strong> {colorDisplay}
                </div>
              </div>
            </div>

            <div
              style={{
                backgroundColor: '#FFFDF8',
                padding: '20px',
                borderRadius: '16px',
                border: '1px solid #DFCEB8',
                marginBottom: '20px',
                boxShadow: '0 4px 12px rgba(96,73,47,0.05)',
              }}
            >
              <h3
                style={{
                  marginTop: 0,
                  color: '#3F2C20',
                  fontSize: '16px',
                  marginBottom: '14px',
                  fontWeight: 'bold',
                }}
              >
                {lang === 'en' ? 'Health & Compatibility' : 'Sănătate & Compatibilitate'}
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
                {[
                  { labelRo: 'Vaccinat', labelEn: 'Vaccinated', val: rawAnimal.vaccinated !== false, icon: <IconSyringe /> },
                  { labelRo: 'Sterilizat', labelEn: 'Sterilized', val: rawAnimal.sterilized !== false, icon: <IconShield /> },
                  { labelRo: 'Deparazitat', labelEn: 'Dewormed', val: rawAnimal.dewormed !== false, icon: <IconPill /> },
                  { labelRo: 'Microcipat', labelEn: 'Microchipped', val: rawAnimal.microchipped !== false, icon: <IconChip /> },
                  { labelRo: 'Pet friendly', labelEn: 'Pet friendly', val: rawAnimal.petFriendly !== false, icon: <IconPaws /> },
                  { labelRo: 'Child friendly', labelEn: 'Child friendly', val: rawAnimal.childFriendly !== false, icon: <IconSmile /> },
                  { labelRo: 'Fără alergii', labelEn: 'No allergies', val: rawAnimal.noAllergies !== false, icon: <IconLeaf /> },
                ].map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#333', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ color: '#555', display: 'flex' }}>{item.icon}</span>
                      {lang === 'en' ? item.labelEn : item.labelRo}
                    </span>
                    <span
                      style={{
                        backgroundColor: item.val ? '#5c7d53' : '#b83b3b',
                        color: '#fff',
                        padding: '3px 12px',
                        borderRadius: '14px',
                        fontSize: '11px',
                        fontWeight: '600',
                      }}
                    >
                      {item.val ? `✓ ${lang === 'en' ? 'Yes' : 'Da'}` : `✕ ${lang === 'en' ? 'No' : 'Nu'}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div
              style={{
                backgroundColor: '#FFFDF8',
                padding: '20px',
                borderRadius: '16px',
                border: '1px solid #DFCEB8',
                marginBottom: '25px',
                boxShadow: '0 4px 12px rgba(96,73,47,0.05)',
              }}
            >
              <h3
                style={{
                  marginTop: 0,
                  color: '#3F2C20',
                  fontSize: '16px',
                  marginBottom: '10px',
                  fontWeight: 'bold',
                }}
              >
                {lang === 'en' ? `${animalName}'s Story` : `Povestea lui ${animalName}`}
              </h3>
              <p
                style={{
                  fontSize: '13.5px',
                  lineHeight: '1.6',
                  color: '#5d534a',
                  marginBottom: isDistanceMode ? '0' : '14px',
                  whiteSpace: 'pre-line',
                }}
              >
                {lang === 'en'
                  ? rawAnimal.descriptionEn ||
                    rawAnimal.description ||
                    `${animalName} is a gentle and lively soul eagerly waiting for a loving family.`
                  : rawAnimal.description ||
                    rawAnimal.descriptionRo ||
                    `${animalName} este un suflet blând și plin de viață care așteaptă cu nerăbdare o familie iubitoare.`}
              </p>

              {!isDistanceMode && (
                <div
                  style={{
                    backgroundColor: '#f7f3ed',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    fontSize: '13px',
                    color: '#5d534a',
                  }}
                >
                  <strong style={{ color: '#3F2C20', display: 'block', marginBottom: '4px' }}>
                    🐾 {lang === 'en' ? 'Adoption process:' : 'Procesul de adopție:'}
                  </strong>
                  {lang === 'en'
                    ? 'Adoption is free and involves a short meet-and-greet visit at the center, followed by signing the adoption contract.'
                    : 'Adopția este gratuită și presupune o scurtă vizită de cunoaștere la centru, urmată de semnarea contractului de adopție.'}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '30px' }}>
              {isDistanceMode ? (
                <button
                  type="button"
                  onClick={handleDonatieClick}
                  style={{
                    backgroundColor: '#A66E38',
                    color: '#FFFDF8',
                    border: 'none',
                    padding: '15px 20px',
                    borderRadius: '30px',
                    cursor: 'pointer',
                    fontWeight: '600',
                    fontSize: '15px',
                    flex: 1,
                    boxShadow: '0 4px 12px rgba(96,73,47,0.15)',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span style={{ fontSize: '14px', lineHeight: 1 }}>🤍</span>
                  {lang === 'en' ? 'Donate' : 'Donează'}
                </button>
              ) : !hideScheduleVisit ? (
                <button
                  type="button"
                  onClick={handleProgrameazaVizitaClick}
                  style={{
                    backgroundColor: '#3F2C20',
                    color: '#FFFDF8',
                    border: 'none',
                    padding: '15px 20px',
                    borderRadius: '30px',
                    cursor: 'pointer',
                    fontWeight: '600',
                    fontSize: '15px',
                    flex: 1,
                    boxShadow: '0 4px 12px rgba(96,73,47,0.15)',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  {lang === 'en' ? 'Schedule a visit' : 'Programează o vizită'}
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  if (navigator.share) {
                    navigator
                      .share({
                        title: animalName,
                        text:
                          lang === 'en'
                            ? `Check out ${animalName} on FurEverHome!`
                            : `Vezi-l pe ${animalName} pe FurEverHome!`,
                        url: window.location.href,
                      })
                      .catch(() => {});
                  } else {
                    navigator.clipboard.writeText(window.location.href);
                    alert(lang === 'en' ? 'Link copied to clipboard!' : 'Link-ul a fost copiat în clipboard!');
                  }
                }}
                style={{
                  backgroundColor: '#3F2C20',
                  color: '#FFFDF8',
                  border: 'none',
                  width: '52px',
                  height: '52px',
                  borderRadius: '50%',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  boxShadow: '0 4px 12px rgba(96,73,47,0.15)',
                  flexShrink: 0,
                }}
                title={lang === 'en' ? 'Share' : 'Distribuie'}
              >
                <span style={{ display: 'flex' }}>
                  <IconShare />
                </span>
              </button>
            </div>
          </>
        )}
      </div>

      <AuthRequiredModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        message={authMessage}
        buttonText={t.favModalLoginBtn}
      />
    </div>
  );
}