import React, { useEffect, useMemo, useRef, useState } from 'react';
import './PhonePrefixSelect.css';
import { useLanguage } from '../useLanguage';

export interface CountryOption {
  iso: string;
  name: string;
  dial: string;
}

export const COUNTRIES: CountryOption[] = [
  // Cele mai folosite primele
  { iso: 'RO', name: 'România', dial: '+40' },
  { iso: 'MD', name: 'Republica Moldova', dial: '+373' },
  { iso: 'GB', name: 'Marea Britanie', dial: '+44' },
  { iso: 'IT', name: 'Italia', dial: '+39' },
  { iso: 'ES', name: 'Spania', dial: '+34' },
  { iso: 'DE', name: 'Germania', dial: '+49' },
  { iso: 'FR', name: 'Franța', dial: '+33' },
  { iso: 'AT', name: 'Austria', dial: '+43' },
  { iso: 'BE', name: 'Belgia', dial: '+32' },
  { iso: 'NL', name: 'Olanda', dial: '+31' },
  { iso: 'US', name: 'Statele Unite', dial: '+1' },
  // Restul țărilor alfabetic
  { iso: 'AF', name: 'Afganistan', dial: '+93' },
  { iso: 'AL', name: 'Albania', dial: '+355' },
  { iso: 'DZ', name: 'Algeria', dial: '+213' },
  { iso: 'AD', name: 'Andorra', dial: '+376' },
  { iso: 'AO', name: 'Angola', dial: '+244' },
  { iso: 'SA', name: 'Arabia Saudită', dial: '+966' },
  { iso: 'AR', name: 'Argentina', dial: '+54' },
  { iso: 'AM', name: 'Armenia', dial: '+374' },
  { iso: 'AU', name: 'Australia', dial: '+61' },
  { iso: 'AZ', name: 'Azerbaidjan', dial: '+994' },
  { iso: 'BH', name: 'Bahrain', dial: '+973' },
  { iso: 'BD', name: 'Bangladesh', dial: '+880' },
  { iso: 'BY', name: 'Belarus', dial: '+375' },
  { iso: 'BA', name: 'Bosnia și Herțegovina', dial: '+387' },
  { iso: 'BR', name: 'Brazilia', dial: '+55' },
  { iso: 'BG', name: 'Bulgaria', dial: '+359' },
  { iso: 'CA', name: 'Canada', dial: '+1' },
  { iso: 'CZ', name: 'Cehia', dial: '+420' },
  { iso: 'CL', name: 'Chile', dial: '+56' },
  { iso: 'CN', name: 'China', dial: '+86' },
  { iso: 'CY', name: 'Cipru', dial: '+357' },
  { iso: 'CO', name: 'Columbia', dial: '+57' },
  { iso: 'KR', name: 'Coreea de Sud', dial: '+82' },
  { iso: 'HR', name: 'Croația', dial: '+385' },
  { iso: 'DK', name: 'Danemarca', dial: '+45' },
  { iso: 'EG', name: 'Egipt', dial: '+20' },
  { iso: 'CH', name: 'Elveția', dial: '+41' },
  { iso: 'AE', name: 'Emiratele Arabe Unite', dial: '+971' },
  { iso: 'EE', name: 'Estonia', dial: '+372' },
  { iso: 'PH', name: 'Filipine', dial: '+63' },
  { iso: 'FI', name: 'Finlanda', dial: '+358' },
  { iso: 'GE', name: 'Georgia', dial: '+995' },
  { iso: 'GR', name: 'Grecia', dial: '+30' },
  { iso: 'IN', name: 'India', dial: '+91' },
  { iso: 'ID', name: 'Indonezia', dial: '+62' },
  { iso: 'JO', name: 'Iordania', dial: '+962' },
  { iso: 'IQ', name: 'Irak', dial: '+964' },
  { iso: 'IR', name: 'Iran', dial: '+98' },
  { iso: 'IE', name: 'Irlanda', dial: '+353' },
  { iso: 'IS', name: 'Islanda', dial: '+354' },
  { iso: 'IL', name: 'Israel', dial: '+972' },
  { iso: 'JP', name: 'Japonia', dial: '+81' },
  { iso: 'KZ', name: 'Kazahstan', dial: '+7' },
  { iso: 'KE', name: 'Kenya', dial: '+254' },
  { iso: 'KW', name: 'Kuweit', dial: '+965' },
  { iso: 'LV', name: 'Letonia', dial: '+371' },
  { iso: 'LB', name: 'Liban', dial: '+961' },
  { iso: 'LI', name: 'Liechtenstein', dial: '+423' },
  { iso: 'LT', name: 'Lituania', dial: '+370' },
  { iso: 'LU', name: 'Luxemburg', dial: '+352' },
  { iso: 'MK', name: 'Macedonia de Nord', dial: '+389' },
  { iso: 'MY', name: 'Malaezia', dial: '+60' },
  { iso: 'MT', name: 'Malta', dial: '+356' },
  { iso: 'MA', name: 'Maroc', dial: '+212' },
  { iso: 'MX', name: 'Mexic', dial: '+52' },
  { iso: 'MC', name: 'Monaco', dial: '+377' },
  { iso: 'ME', name: 'Muntenegru', dial: '+382' },
  { iso: 'NG', name: 'Nigeria', dial: '+234' },
  { iso: 'NO', name: 'Norvegia', dial: '+47' },
  { iso: 'NZ', name: 'Noua Zeelandă', dial: '+64' },
  { iso: 'PK', name: 'Pakistan', dial: '+92' },
  { iso: 'PE', name: 'Peru', dial: '+51' },
  { iso: 'PL', name: 'Polonia', dial: '+48' },
  { iso: 'PT', name: 'Portugalia', dial: '+351' },
  { iso: 'QA', name: 'Qatar', dial: '+974' },
  { iso: 'RU', name: 'Rusia', dial: '+7' },
  { iso: 'SM', name: 'San Marino', dial: '+378' },
  { iso: 'RS', name: 'Serbia', dial: '+381' },
  { iso: 'SG', name: 'Singapore', dial: '+65' },
  { iso: 'SK', name: 'Slovacia', dial: '+421' },
  { iso: 'SI', name: 'Slovenia', dial: '+386' },
  { iso: 'SE', name: 'Suedia', dial: '+46' },
  { iso: 'TH', name: 'Thailanda', dial: '+66' },
  { iso: 'TN', name: 'Tunisia', dial: '+216' },
  { iso: 'TR', name: 'Turcia', dial: '+90' },
  { iso: 'UA', name: 'Ucraina', dial: '+380' },
  { iso: 'HU', name: 'Ungaria', dial: '+36' },
  { iso: 'UY', name: 'Uruguay', dial: '+598' },
  { iso: 'VN', name: 'Vietnam', dial: '+84' },
  { iso: 'ZA', name: 'Africa de Sud', dial: '+27' },
];

interface PhonePrefixSelectProps {
  value: string;
  onChange: (dialCode: string) => void;
  ariaLabel?: string;
}

export default function PhonePrefixSelect({
  value,
  onChange,
  ariaLabel = 'Prefix țară',
}: PhonePrefixSelectProps) {
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedIso, setSelectedIso] = useState<string>(() => {
    const found = COUNTRIES.find((c) => c.dial === value);
    return found ? found.iso : 'RO';
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selectedCountry = useMemo(() => {
    return (
      COUNTRIES.find((c) => c.iso === selectedIso && c.dial === value) ||
      COUNTRIES.find((c) => c.dial === value) ||
      COUNTRIES[0]
    );
  }, [selectedIso, value]);

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dial.includes(q) ||
        c.iso.toLowerCase().includes(q)
    );
  }, [search]);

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

  return (
    <div className="phone-prefix-dropdown" ref={containerRef}>
      <button
        type="button"
        className={`phone-prefix-trigger ${open ? 'is-open' : ''}`}
        aria-label={ariaLabel}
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
              placeholder={lang === 'ro' ? 'Caută țară sau prefix...' : 'Search by country or code...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="phone-prefix-list">
            {filteredCountries.length === 0 ? (
              <div className="phone-prefix-empty">{lang === 'ro' ? 'Niciun rezultat' : 'No results'}</div>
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
                    <span className="phone-country-name">{country.name}</span>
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