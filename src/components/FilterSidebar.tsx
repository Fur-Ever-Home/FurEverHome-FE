import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from '../useLanguage';
import { translations, translateColor } from '../translations';
import './FilterSidebar.css';

export interface FilterState {
  adoptionType: string;
  species: string[];
  gender: string[];
  size: string[];
  ageGroup: string[];
  temperament: string[];
  healthState: string;
  color: string[];
  county: string[];
  shelter: string[];
  locationType: string;
  petFriendly: boolean;
  childFriendly: boolean;
  noAllergies: boolean;
  microchipped: boolean;
  vaccinated: boolean;
  sterilized: boolean;
  dewormed: boolean;
}

interface FilterSidebarProps {
  filters: FilterState;
  onFilterChange: (newFilters: FilterState) => void;
  onApply: () => void;
  onReset: () => void;
  totalResults?: number;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  availableCounties?: string[];
  availableShelters?: string[];
  availableLocationTypes?: string[];
  availableColors?: string[];
}

interface MultiOption {
  value: string;
  label: string;
}

interface MultiSelectDropdownProps {
  placeholder: string;
  options: MultiOption[];
  selected: string[];
  onChange: (nextSelected: string[]) => void;
}

const MultiSelectDropdown: React.FC<MultiSelectDropdownProps> = ({
  placeholder,
  options,
  selected,
  onChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const normalizeVal = (val: string) =>
    (val || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  const isSelected = (value: string) =>
    selected.some((item) => normalizeVal(item) === normalizeVal(value));

  const toggleOption = (value: string) => {
    if (isSelected(value)) {
      onChange(selected.filter((item) => normalizeVal(item) !== normalizeVal(value)));
    } else {
      onChange([...selected, value]);
    }
  };

  const selectedLabels = options
    .filter((opt) => isSelected(opt.value))
    .map((opt) => opt.label);

  const buttonText =
    selectedLabels.length === 0
      ? placeholder
      : selectedLabels.length <= 2
        ? selectedLabels.join(', ')
        : `${placeholder} (${selectedLabels.length})`;

  return (
    <div className="multi-select-wrap" ref={containerRef}>
      <button
        type="button"
        className={`filter-select multi-select-trigger ${selected.length > 0 ? 'has-selection' : ''} ${isOpen ? 'is-open' : ''}`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span className="multi-select-text">{buttonText}</span>
      </button>

      {isOpen && (
        <div className="multi-select-menu" role="listbox" aria-multiselectable="true">
          {options.map((opt) => {
            const isChecked = isSelected(opt.value);
            return (
              <label
                key={opt.value}
                className={`multi-select-option ${isChecked ? 'is-checked' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleOption(opt.value)}
                />
                <span>{opt.label}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface SingleSelectDropdownProps {
  placeholder: string;
  options: MultiOption[];
  value: string;
  onChange: (nextValue: string) => void;
}

const SingleSelectDropdown: React.FC<SingleSelectDropdownProps> = ({
  placeholder,
  options,
  value,
  onChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const selectedOption = options.find((opt) => opt.value === value);
  const buttonText = selectedOption ? selectedOption.label : placeholder;

  return (
    <div className="multi-select-wrap" ref={containerRef}>
      <button
        type="button"
        className={`filter-select multi-select-trigger ${value ? 'has-selection' : ''} ${isOpen ? 'is-open' : ''}`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span className="multi-select-text">{buttonText}</span>
      </button>

      {isOpen && (
        <div className="multi-select-menu" role="listbox">
          {options.map((opt) => {
            const isSelected = value === opt.value;
            return (
              <button
                type="button"
                key={opt.value}
                className={`multi-select-option single-select-btn ${isSelected ? 'is-checked' : ''}`}
                onClick={() => {
                  onChange(isSelected ? '' : opt.value);
                  setIsOpen(false);
                }}
              >
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const FilterSidebar: React.FC<FilterSidebarProps> = ({
  filters,
  onFilterChange,
  onApply,
  onReset,
  totalResults = 0,
  isOpenMobile = false,
  onCloseMobile,
  availableCounties = [],
  availableShelters = [],
  availableLocationTypes = [],
  availableColors = [],
}) => {
  const { lang } = useLanguage();
  const t = translations[lang as keyof typeof translations] || translations.ro;

  const toArray = (val: string[] | string | undefined): string[] =>
    Array.isArray(val) ? val : val ? [val] : [];

  const handleToggle = (field: keyof FilterState, value: any) => {
    onFilterChange({
      ...filters,
      [field]: filters[field] === value ? '' : value,
    });
  };

  const handleArrayToggle = (
    field: 'species' | 'gender' | 'size',
    value: string
  ) => {
    const current = toArray(filters[field]);
    const exists = current.some(
      (item) => item.toLowerCase() === value.toLowerCase()
    );
    onFilterChange({
      ...filters,
      [field]: exists
        ? current.filter((item) => item.toLowerCase() !== value.toLowerCase())
        : [...current, value],
    });
  };

  const isPillActive = (list: string[] | string | undefined, value: string) =>
    toArray(list).some((item) => item.toLowerCase() === value.toLowerCase());

  const handleCheckboxChange = (field: keyof FilterState) => {
    onFilterChange({
      ...filters,
      [field]: !filters[field],
    });
  };

  const handleSelectChange = (field: keyof FilterState, value: string) => {
    onFilterChange({
      ...filters,
      [field]: value,
    });
  };

  const handleMultiSelectChange = (
    field: 'ageGroup' | 'temperament' | 'color' | 'county' | 'shelter',
    values: string[]
  ) => {
    onFilterChange({
      ...filters,
      [field]: values,
    });
  };

  const ageOptions: MultiOption[] = [
    { value: 'pui', label: t.agePuppy || 'Pui (< 1 an)' },
    { value: 'tanar', label: t.ageYoung || 'Tânăr (1 - 3 ani)' },
    { value: 'adult', label: t.ageAdult || 'Adult (3 - 7 ani)' },
    { value: 'senior', label: t.ageSenior || 'Senior (> 7 ani)' },
  ];

  const temperamentOptions: MultiOption[] = [
    { value: 'jucaus', label: t.playful || 'Jucăuș' },
    { value: 'calm', label: t.calm || 'Calm' },
    { value: 'energic', label: t.energetic || 'Energic' },
    { value: 'timid', label: t.shy || 'Timid' },
  ];

  const healthStateOptions: MultiOption[] = [
    { value: 'sanatos', label: t.healthy || 'Sănătos' },
    { value: 'necesita_ingrijiri', label: t.needsCare || 'Necesită îngrijiri' },
  ];

  const locationTypeOptions: MultiOption[] = (
    availableLocationTypes.length > 0
      ? availableLocationTypes
      : ['Shelter', 'Foster']
  ).map((locType) => ({
    value: locType,
    label:
      locType === 'Shelter'
        ? lang === 'en'
          ? 'Shelter'
          : 'Centru / Adăpost (Shelter)'
        : locType,
  }));

  const colorKeys =
    availableColors.length > 0
      ? availableColors
      : ['alb', 'auriu', 'bej', 'crem', 'gri', 'maro', 'negru', 'portocaliu', 'rosu', 'roz', 'verde'];

  const colorOptions: MultiOption[] = colorKeys.map((colorKey) => {
    const displayRo =
      colorKey === 'rosu'
        ? 'Roșu'
        : colorKey.charAt(0).toUpperCase() + colorKey.slice(1);
    return {
      value: colorKey,
      label: translateColor(displayRo, lang),
    };
  });

  const countyOptions: MultiOption[] = (
    availableCounties.length > 0
      ? availableCounties
      : ['Iași', 'București', 'Cluj', 'Timiș']
  ).map((county) => ({
    value: county,
    label: county,
  }));

  const shelterOptions: MultiOption[] = (
    availableShelters.length > 0
      ? availableShelters
      : ['Asociația Lumea lui Cindy', 'Fundația Sky']
  ).map((shelterName) => ({
    value: shelterName,
    label: shelterName,
  }));

  const renderFilterContent = () => (
    <div className="filter-body">
      <div className="filter-group">
        <label className="filter-group-title">{t.adoptionType || 'TIP ADOPȚIE'}</label>
        <div className="pill-group">
          <button
            type="button"
            className={`filter-pill ${filters.adoptionType === 'fizica' ? 'active' : ''}`}
            onClick={() => handleToggle('adoptionType', 'fizica')}
          >
            {t.physical || 'Fizică'}
          </button>
          <button
            type="button"
            className={`filter-pill ${filters.adoptionType === 'la_distanta' ? 'active' : ''}`}
            onClick={() => handleToggle('adoptionType', 'la_distanta')}
          >
            {t.distance || 'La distanță'}
          </button>
        </div>

        {filters.adoptionType === 'la_distanta' && (
          <div className="distance-notice-box">
            <strong>{t.distanceNoticeTitle || 'Doar adopție la distanță'}</strong>
            <p>{t.distanceNoticeDesc || 'Se afișează doar seniorii și animalele care au nevoie de tratament sau cazare permanentă.'}</p>
          </div>
        )}
      </div>

      <div className="filter-group">
        <label className="filter-group-title">{t.basicInfo || 'INFO DE BAZĂ'}</label>

        <span className="sub-label">{t.type || 'Tip'}</span>
        <div className="pill-group">
          <button
            type="button"
            className={`filter-pill ${isPillActive(filters.species, 'Caine') ? 'active' : ''}`}
            onClick={() => handleArrayToggle('species', 'Caine')}
          >
            {t.speciesDog || 'Câine'}
          </button>
          <button
            type="button"
            className={`filter-pill ${isPillActive(filters.species, 'Pisica') ? 'active' : ''}`}
            onClick={() => handleArrayToggle('species', 'Pisica')}
          >
            {t.speciesCat || 'Pisică'}
          </button>
          <button
            type="button"
            className={`filter-pill ${isPillActive(filters.species, 'Altele') ? 'active' : ''}`}
            onClick={() => handleArrayToggle('species', 'Altele')}
          >
            {t.speciesOther || 'Altele'}
          </button>
        </div>

        <span className="sub-label">{t.sex || 'Sex'}</span>
        <div className="pill-group">
          <button
            type="button"
            className={`filter-pill ${isPillActive(filters.gender, 'Mascul') ? 'active' : ''}`}
            onClick={() => handleArrayToggle('gender', 'Mascul')}
          >
            {t.male || 'Mascul'}
          </button>
          <button
            type="button"
            className={`filter-pill ${isPillActive(filters.gender, 'Femela') ? 'active' : ''}`}
            onClick={() => handleArrayToggle('gender', 'Femela')}
          >
            {t.female || 'Femelă'}
          </button>
        </div>

        <span className="sub-label">{t.size || 'Talie'}</span>
        <div className="pill-group">
          <button
            type="button"
            className={`filter-pill ${isPillActive(filters.size, 'Mica') ? 'active' : ''}`}
            onClick={() => handleArrayToggle('size', 'Mica')}
          >
            {t.small || 'Mică'}
          </button>
          <button
            type="button"
            className={`filter-pill ${isPillActive(filters.size, 'Medie') ? 'active' : ''}`}
            onClick={() => handleArrayToggle('size', 'Medie')}
          >
            {t.medium || 'Medie'}
          </button>
          <button
            type="button"
            className={`filter-pill ${isPillActive(filters.size, 'Mare') ? 'active' : ''}`}
            onClick={() => handleArrayToggle('size', 'Mare')}
          >
            {t.large || 'Mare'}
          </button>
        </div>
      </div>

      <div className="filter-group">
        <label className="filter-group-title">{t.animalDetails || 'DETALII ANIMAL'}</label>

        <MultiSelectDropdown
          placeholder={t.age || 'Vârstă'}
          options={ageOptions}
          selected={toArray(filters.ageGroup)}
          onChange={(vals) => handleMultiSelectChange('ageGroup', vals)}
        />

        <MultiSelectDropdown
          placeholder={t.temperament || 'Temperament'}
          options={temperamentOptions}
          selected={toArray(filters.temperament)}
          onChange={(vals) => handleMultiSelectChange('temperament', vals)}
        />

        <SingleSelectDropdown
          placeholder={t.healthState || 'Stare de sănătate'}
          options={healthStateOptions}
          value={filters.healthState}
          onChange={(val) => handleSelectChange('healthState', val)}
        />

        <MultiSelectDropdown
          placeholder={t.color || 'Culoare'}
          options={colorOptions}
          selected={toArray(filters.color)}
          onChange={(vals) => handleMultiSelectChange('color', vals)}
        />
      </div>

      <div className="filter-group">
        <label className="filter-group-title">{t.locationLabel || 'LOCAȚIE'}</label>

        <MultiSelectDropdown
          placeholder={t.county || 'Județ'}
          options={countyOptions}
          selected={toArray(filters.county)}
          onChange={(vals) => handleMultiSelectChange('county', vals)}
        />

        <MultiSelectDropdown
          placeholder={t.shelter || 'Centru / Adăpost'}
          options={shelterOptions}
          selected={toArray(filters.shelter)}
          onChange={(vals) => handleMultiSelectChange('shelter', vals)}
        />

        <SingleSelectDropdown
          placeholder={t.locationTypeLabel || 'Locația animalului'}
          options={locationTypeOptions}
          value={filters.locationType}
          onChange={(val) => handleSelectChange('locationType', val)}
        />
      </div>

      <div className="filter-group">
        <label className="filter-group-title">{t.compatibilityHealth || 'COMPATIBILITATE & SĂNĂTATE'}</label>

        <div className="checkbox-grid">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={filters.petFriendly}
              onChange={() => handleCheckboxChange('petFriendly')}
            />
            <span>{t.petFriendly || 'Pet friendly'}</span>
          </label>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={filters.microchipped}
              onChange={() => handleCheckboxChange('microchipped')}
            />
            <span>{t.microchipped || 'Microcipat'}</span>
          </label>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={filters.childFriendly}
              onChange={() => handleCheckboxChange('childFriendly')}
            />
            <span>{t.childFriendly || 'Child friendly'}</span>
          </label>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={filters.vaccinated}
              onChange={() => handleCheckboxChange('vaccinated')}
            />
            <span>{t.vaccinated || 'Vaccinat'}</span>
          </label>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={filters.noAllergies}
              onChange={() => handleCheckboxChange('noAllergies')}
            />
            <span>{t.noAllergies || 'Fără alergii'}</span>
          </label>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={filters.sterilized}
              onChange={() => handleCheckboxChange('sterilized')}
            />
            <span>{t.sterilized || 'Sterilizat'}</span>
          </label>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={filters.dewormed}
              onChange={() => handleCheckboxChange('dewormed')}
            />
            <span>{t.dewormed || 'Deparazitat'}</span>
          </label>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <style>{`
        .filter-sidebar-desktop .filter-pill,
        .filter-mobile-drawer .filter-pill {
          background-color: #EFECE4 !important;
          border: 1px solid #423024 !important;
          border-radius: 999px !important;
          padding: 6px 16px !important;
          font-size: 0.85rem !important;
          font-weight: 600 !important;
          color: #3f2c20 !important;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .filter-sidebar-desktop .filter-pill:hover,
        .filter-mobile-drawer .filter-pill:hover {
          border-color: #3f2c20 !important;
        }
        .filter-sidebar-desktop .filter-pill.active,
        .filter-mobile-drawer .filter-pill.active {
          background-color: #3f2c20 !important;
          color: #ffffff !important;
          border-color: #3f2c20 !important;
        }
        .filter-sidebar-desktop .filter-select,
        .filter-mobile-drawer .filter-select {
          background-image: url("data:image/svg+xml;charset=UTF-8,%3Csvg width='12' height='8' viewBox='0 0 12 8' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%233F2C20' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") !important;
          background-repeat: no-repeat !important;
          background-position: right 18px center !important;
          background-size: 12px 8px !important;
          padding-right: 38px !important;
        }
        .multi-select-wrap {
          position: relative;
          width: 100%;
          margin-bottom: 12px;
        }
        .multi-select-wrap .multi-select-trigger {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          text-align: left;
          cursor: pointer;
          margin-bottom: 0 !important;
        }
        .multi-select-trigger.has-selection {
          border-color: #3f2c20;
          font-weight: 600;
          color: #3F2C20;
        }
        .multi-select-text {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .multi-select-menu {
          position: absolute;
          top: calc(100% + 4px);
          left: 0;
          right: 0;
          z-index: 50;
          background: #FFFDF8;
          border: 1px solid #DFCEB8;
          border-radius: 16px;
          box-shadow: 0 8px 20px rgba(63, 44, 32, 0.12);
          padding: 6px;
          max-height: 210px;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .multi-select-option {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 12px;
          border-radius: 10px;
          font-size: 13.5px;
          font-family: inherit;
          color: #3F2C20;
          cursor: pointer;
          user-select: none;
          transition: background-color 0.15s ease;
        }
        .multi-select-option.single-select-btn {
          width: 100%;
          border: none;
          background: transparent;
          text-align: left;
        }
        .multi-select-option:hover {
          background-color: #F6EFE6;
        }
        .multi-select-option.is-checked {
          background-color: #EFE4D4;
          font-weight: 600;
        }
        .multi-select-option input[type="checkbox"] {
          accent-color: #3F2C20;
          width: 16px;
          height: 16px;
          cursor: pointer;
          margin: 0;
          flex-shrink: 0;
        }
      `}</style>

      <aside className="filter-sidebar-desktop">
        <h3 className="filter-sidebar-title">{t.filterBy || 'Filtrează după'}</h3>
        {renderFilterContent()}
        <div className="filter-sidebar-actions">
          <button type="button" className="btn-apply-filters" onClick={onApply}>
            {t.applyFilters || 'Aplică filtre'}
          </button>
          <button type="button" className="btn-reset-filters" onClick={onReset}>
            {t.resetFilters || 'Resetează filtrele'}
          </button>
        </div>
      </aside>

      {isOpenMobile && createPortal(
        <div className="filter-mobile-overlay" onClick={onCloseMobile}>
          <div className="filter-mobile-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="filter-mobile-header">
              <button type="button" className="filter-mobile-close" onClick={onCloseMobile}>
                ✕
              </button>
              <h3 className="filter-mobile-title">{t.filterBy || 'Filtrează după'}</h3>
              <button type="button" className="filter-mobile-clear" onClick={onReset}>
                {t.clearAll || 'Șterge tot'}
              </button>
            </div>

            <div className="filter-mobile-scroll-body">
              {renderFilterContent()}
            </div>

            <div className="filter-mobile-footer">
              <button
                type="button"
                className="btn-mobile-apply"
                onClick={() => {
                  onApply();
                  if (onCloseMobile) onCloseMobile();
                }}
              >
                {t.applyFilters || 'Aplică filtre'} ({totalResults})
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

export default FilterSidebar;