import React, { useEffect, useMemo, useRef, useState } from 'react';
import './PhonePrefixSelect.css';
import { useLanguage } from '../useLanguage';

export interface CountryOption {
  iso: string;
  name: string;
  nameEn?: string;
  dial: string;
}

export const COUNTRIES: CountryOption[] = [
  // Cele mai folosite primele
  { iso: 'RO', name: 'România', nameEn: 'Romania', dial: '+40' },
  { iso: 'MD', name: 'Republica Moldova', nameEn: 'Moldova', dial: '+373' },
  { iso: 'GB', name: 'Marea Britanie', nameEn: 'United Kingdom', dial: '+44' },
  { iso: 'IT', name: 'Italia', nameEn: 'Italy', dial: '+39' },
  { iso: 'ES', name: 'Spania', nameEn: 'Spain', dial: '+34' },
  { iso: 'DE', name: 'Germania', nameEn: 'Germany', dial: '+49' },
  { iso: 'FR', name: 'Franța', nameEn: 'France', dial: '+33' },
  { iso: 'AT', name: 'Austria', nameEn: 'Austria', dial: '+43' },
  { iso: 'BE', name: 'Belgia', nameEn: 'Belgium', dial: '+32' },
  { iso: 'NL', name: 'Olanda', nameEn: 'Netherlands', dial: '+31' },
  { iso: 'US', name: 'Statele Unite', nameEn: 'United States', dial: '+1' },
  // Restul țărilor alfabetic
  { iso: 'AF', name: 'Afganistan', nameEn: 'Afghanistan', dial: '+93' },
  { iso: 'AL', name: 'Albania', nameEn: 'Albania', dial: '+355' },
  { iso: 'DZ', name: 'Algeria', nameEn: 'Algeria', dial: '+213' },
  { iso: 'AD', name: 'Andorra', nameEn: 'Andorra', dial: '+376' },
  { iso: 'AO', name: 'Angola', nameEn: 'Angola', dial: '+244' },
  { iso: 'SA', name: 'Arabia Saudită', nameEn: 'Saudi Arabia', dial: '+966' },
  { iso: 'AR', name: 'Argentina', nameEn: 'Argentina', dial: '+54' },
  { iso: 'AM', name: 'Armenia', nameEn: 'Armenia', dial: '+374' },
  { iso: 'AU', name: 'Australia', nameEn: 'Australia', dial: '+61' },
  { iso: 'AZ', name: 'Azerbaidjan', nameEn: 'Azerbaijan', dial: '+994' },
  { iso: 'BH', name: 'Bahrain', nameEn: 'Bahrain', dial: '+973' },
  { iso: 'BD', name: 'Bangladesh', nameEn: 'Bangladesh', dial: '+880' },
  { iso: 'BY', name: 'Belarus', nameEn: 'Belarus', dial: '+375' },
  { iso: 'BA', name: 'Bosnia și Herțegovina', nameEn: 'Bosnia and Herzegovina', dial: '+387' },
  { iso: 'BR', name: 'Brazilia', nameEn: 'Brazil', dial: '+55' },
  { iso: 'BG', name: 'Bulgaria', nameEn: 'Bulgaria', dial: '+359' },
  { iso: 'CA', name: 'Canada', nameEn: 'Canada', dial: '+1' },
  { iso: 'CZ', name: 'Cehia', nameEn: 'Czechia', dial: '+420' },
  { iso: 'CL', name: 'Chile', nameEn: 'Chile', dial: '+56' },
  { iso: 'CN', name: 'China', nameEn: 'China', dial: '+86' },
  { iso: 'CY', name: 'Cipru', nameEn: 'Cyprus', dial: '+357' },
  { iso: 'CO', name: 'Columbia', nameEn: 'Colombia', dial: '+57' },
  { iso: 'KR', name: 'Coreea de Sud', nameEn: 'South Korea', dial: '+82' },
  { iso: 'HR', name: 'Croația', nameEn: 'Croatia', dial: '+385' },
  { iso: 'DK', name: 'Danemarca', nameEn: 'Denmark', dial: '+45' },
  { iso: 'EG', name: 'Egipt', nameEn: 'Egypt', dial: '+20' },
  { iso: 'CH', name: 'Elveția', nameEn: 'Switzerland', dial: '+41' },
  { iso: 'AE', name: 'Emiratele Arabe Unite', nameEn: 'United Arab Emirates', dial: '+971' },
  { iso: 'EE', name: 'Estonia', nameEn: 'Estonia', dial: '+372' },
  { iso: 'PH', name: 'Filipine', nameEn: 'Philippines', dial: '+63' },
  { iso: 'FI', name: 'Finlanda', nameEn: 'Finland', dial: '+358' },
  { iso: 'GE', name: 'Georgia', nameEn: 'Georgia', dial: '+995' },
  { iso: 'GR', name: 'Grecia', nameEn: 'Greece', dial: '+30' },
  { iso: 'IN', name: 'India', nameEn: 'India', dial: '+91' },
  { iso: 'ID', name: 'Indonezia', nameEn: 'Indonesia', dial: '+62' },
  { iso: 'JO', name: 'Iordania', nameEn: 'Jordan', dial: '+962' },
  { iso: 'IQ', name: 'Irak', nameEn: 'Iraq', dial: '+964' },
  { iso: 'IR', name: 'Iran', nameEn: 'Iran', dial: '+98' },
  { iso: 'IE', name: 'Irlanda', nameEn: 'Ireland', dial: '+353' },
  { iso: 'IS', name: 'Islanda', nameEn: 'Iceland', dial: '+354' },
  { iso: 'IL', name: 'Israel', nameEn: 'Israel', dial: '+972' },
  { iso: 'JP', name: 'Japonia', nameEn: 'Japan', dial: '+81' },
  { iso: 'KZ', name: 'Kazahstan', nameEn: 'Kazakhstan', dial: '+7' },
  { iso: 'KE', name: 'Kenya', nameEn: 'Kenya', dial: '+254' },
  { iso: 'KW', name: 'Kuweit', nameEn: 'Kuwait', dial: '+965' },
  { iso: 'LV', name: 'Letonia', nameEn: 'Latvia', dial: '+371' },
  { iso: 'LB', name: 'Liban', nameEn: 'Lebanon', dial: '+961' },
  { iso: 'LI', name: 'Liechtenstein', nameEn: 'Liechtenstein', dial: '+423' },
  { iso: 'LT', name: 'Lituania', nameEn: 'Lithuania', dial: '+370' },
  { iso: 'LU', name: 'Luxemburg', nameEn: 'Luxembourg', dial: '+352' },
  { iso: 'MK', name: 'Macedonia de Nord', nameEn: 'North Macedonia', dial: '+389' },
  { iso: 'MY', name: 'Malaezia', nameEn: 'Malaysia', dial: '+60' },
  { iso: 'MT', name: 'Malta', nameEn: 'Malta', dial: '+356' },
  { iso: 'MA', name: 'Maroc', nameEn: 'Morocco', dial: '+212' },
  { iso: 'MX', name: 'Mexic', nameEn: 'Mexico', dial: '+52' },
  { iso: 'MC', name: 'Monaco', nameEn: 'Monaco', dial: '+377' },
  { iso: 'ME', name: 'Muntenegru', nameEn: 'Montenegro', dial: '+382' },
  { iso: 'NG', name: 'Nigeria', nameEn: 'Nigeria', dial: '+234' },
  { iso: 'NO', name: 'Norvegia', nameEn: 'Norway', dial: '+47' },
  { iso: 'NZ', name: 'Noua Zeelandă', nameEn: 'New Zealand', dial: '+64' },
  { iso: 'PK', name: 'Pakistan', nameEn: 'Pakistan', dial: '+92' },
  { iso: 'PE', name: 'Peru', nameEn: 'Peru', dial: '+51' },
  { iso: 'PL', name: 'Polonia', nameEn: 'Poland', dial: '+48' },
  { iso: 'PT', name: 'Portugalia', nameEn: 'Portugal', dial: '+351' },
  { iso: 'QA', name: 'Qatar', nameEn: 'Qatar', dial: '+974' },
  { iso: 'RU', name: 'Rusia', nameEn: 'Russia', dial: '+7' },
  { iso: 'SM', name: 'San Marino', nameEn: 'San Marino', dial: '+378' },
  { iso: 'RS', name: 'Serbia', nameEn: 'Serbia', dial: '+381' },
  { iso: 'SG', name: 'Singapore', nameEn: 'Singapore', dial: '+65' },
  { iso: 'SK', name: 'Slovacia', nameEn: 'Slovakia', dial: '+421' },
  { iso: 'SI', name: 'Slovenia', nameEn: 'Slovenia', dial: '+386' },
  { iso: 'SE', name: 'Suedia', nameEn: 'Sweden', dial: '+46' },
  { iso: 'TH', name: 'Thailanda', nameEn: 'Thailand', dial: '+66' },
  { iso: 'TN', name: 'Tunisia', nameEn: 'Tunisia', dial: '+216' },
  { iso: 'TR', name: 'Turcia', nameEn: 'Turkey', dial: '+90' },
  { iso: 'UA', name: 'Ucraina', nameEn: 'Ukraine', dial: '+380' },
  { iso: 'HU', name: 'Ungaria', nameEn: 'Hungary', dial: '+36' },
  { iso: 'UY', name: 'Uruguay', nameEn: 'Uruguay', dial: '+598' },
  { iso: 'VN', name: 'Vietnam', nameEn: 'Vietnam', dial: '+84' },
  { iso: 'ZA', name: 'Africa de Sud', nameEn: 'South Africa', dial: '+27' },
];

interface PhonePrefixSelectProps {
  value: string;
  onChange: (dialCode: string) => void;
  ariaLabel?: string;
}

export default function PhonePrefixSelect({
  value,
  onChange,
  ariaLabel,
}: PhonePrefixSelectProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedIso, setSelectedIso] = useState<string>(() => {
    const found = COUNTRIES.find((c) => c.dial === value);
    return found ? found.iso : 'RO';
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const getCountryLabel = (country: CountryOption) =>
    isEn ? country.nameEn || country.name : country.name;

  const selectedCountry = useMemo(() => {
    return (
      COUNTRIES.find((c) => c.iso === selectedIso && c.dial === value) ||
      COUNTRIES.find((c) => c.dial === value) ||
      COUNTRIES[0]
    );
  }, [selectedIso, value]);

  const sortedCountries = useMemo(() => {
    const priority = COUNTRIES.slice(0, 11);
    const rest = [...COUNTRIES.slice(11)].sort((a, b) =>
      getCountryLabel(a).localeCompare(getCountryLabel(b), isEn ? 'en' : 'ro')
    );
    return [...priority, ...rest];
  }, [isEn]);

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sortedCountries;
    return sortedCountries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.nameEn && c.nameEn.toLowerCase().includes(q)) ||
        c.dial.includes(q) ||
        c.iso.toLowerCase().includes(q)
    );
  }, [search, sortedCountries]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (open) {
      setSearch('');
      setTimeout(() => searchInputRef.current?.focus(), 10);
    }
  }, [open]);

  const handleSelect = (country: CountryOption) => {
    setSelectedIso(country.iso);
    onChange(country.dial);
    setOpen(false);
  };

  const resolvedAriaLabel =
    ariaLabel || (isEn ? 'Country prefix' : 'Prefix țară');

  return (
    <div className="phone-prefix-dropdown" ref={containerRef}>
      <button
        type="button"
        className={`phone-prefix-trigger ${open ? 'is-open' : ''}`}
        aria-label={resolvedAriaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <img
          src={`https://flagcdn.com/w40/${selectedCountry.iso.toLowerCase()}.png`}
          alt={selectedCountry.iso}
          className="phone-flag-img"
        />
        <span className="phone-dial-text">{selectedCountry.dial}</span>
        <svg
          className="phone-chevron"
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div className="phone-prefix-menu" role="listbox">
          <div className="phone-prefix-search-wrap">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              ref={searchInputRef}
              type="text"
              className="phone-prefix-search"
              placeholder={isEn ? 'Search by country or code...' : 'Caută țară sau prefix...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="phone-prefix-list">
            {filteredCountries.length === 0 ? (
              <div className="phone-prefix-empty">{isEn ? 'No results' : 'Niciun rezultat'}</div>
            ) : (
              filteredCountries.map((country) => {
                const isSelected = country.iso === selectedCountry.iso;
                return (
                  <button
                    key={country.iso}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`phone-prefix-option ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => handleSelect(country)}
                  >
                    <img
                      src={`https://flagcdn.com/w40/${country.iso.toLowerCase()}.png`}
                      alt={country.iso}
                      className="phone-flag-img"
                      loading="lazy"
                    />
                    <span className="phone-country-name">{getCountryLabel(country)}</span>
                    <span className="phone-country-dial">{country.dial}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}