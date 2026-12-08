import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from '../useLanguage';
import { translations, translateColor } from '../translations';
import './FilterSidebar.css';

export interface FilterState {
  adoptionType: string;
  species: string;
  gender: string;
  size: string;
  ageGroup: string[];
  temperament: string[];
  healthState: string;
  color: string[];
  county: string;
  shelter: string;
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

  const toggleOption = (value: string) => {
    if (selected.includes(value)) {
      onChange(selected.filter((item) => item !== value));
    } else {
      onChange([...selected, value]);
    }
  };

  const selectedLabels = options
    .filter((opt) => selected.includes(opt.value))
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
        className={`filter-select multi-select-trigger ${selected.length > 0 ? 'has-selection' : ''}`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span className="multi-select-text">{buttonText}</span>
        <span className={`multi-select-chevron ${isOpen ? 'is-open' : ''}`}>
          ▾
        </span>
      </button>

      {isOpen && (
        <div className="multi-select-menu" role="listbox" aria-multiselectable="true">
          {options.map((opt) => {
            const isChecked = selected.includes(opt.value);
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

  const handleToggle = (field: keyof FilterState, value: any) => {
    onFilterChange({
      ...filters,
      [field]: filters[field] === value ? '' : value,
    });
  };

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
    field: 'ageGroup' | 'temperament' | 'color',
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

  const renderFilterContent = () => (
    <div className="filter-body">
      {/* TIP ADOPȚIE */}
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

      {/* INFO DE BAZĂ */}
      <div className="filter-group">
        <label className="filter-group-title">{t.basicInfo || 'INFO DE BAZĂ'}</label>

        <span className="sub-label">{t.type || 'Tip'}</span>
        <div className="pill-group">
          <button
            type="button"
            className={`filter-pill ${filters.species.toLowerCase() === 'caine' ? 'active' : ''}`}
            onClick={() =>
              onFilterChange({
                ...filters,
                species: filters.species.toLowerCase() === 'caine' ? '' : 'Caine',
              })
            }
          >
            {t.speciesDog || 'Câine'}
          </button>
          <button
            type="button"
            className={`filter-pill ${filters.species.toLowerCase() === 'pisica' ? 'active' : ''}`}
            onClick={() =>
              onFilterChange({
                ...filters,
                species: filters.species.toLowerCase() === 'pisica' ? '' : 'Pisica',
              })
            }
          >
            {t.speciesCat || 'Pisică'}
          </button>
          <button
            type="button"
            className={`filter-pill ${filters.species.toLowerCase() === 'altele' ? 'active' : ''}`}
            onClick={() =>
              onFilterChange({
                ...filters,
                species: filters.species.toLowerCase() === 'altele' ? '' : 'Altele',
              })
            }
          >
            {t.speciesOther || 'Altele'}
          </button>
        </div>

        <span className="sub-label">{t.sex || 'Sex'}</span>
        <div className="pill-group">
          <button
            type="button"
            className={`filter-pill ${filters.gender === 'Mascul' ? 'active' : ''}`}
            onClick={() => handleToggle('gender', 'Mascul')}
          >
            {t.male || 'Mascul'}
          </button>
          <button
            type="button"
            className={`filter-pill ${filters.gender === 'Femela' ? 'active' : ''}`}
            onClick={() => handleToggle('gender', 'Femelă')}
          >
            {t.female || 'Femelă'}
          </button>
        </div>

        <span className="sub-label">{t.size || 'Talie'}</span>
        <div className="pill-group">
          <button
            type="button"
            className={`filter-pill ${filters.size === 'Mica' ? 'active' : ''}`}
            onClick={() => handleToggle('size', 'Mica')}
          >
            {t.small || 'Mică'}
          </button>
          <button
            type="button"
            className={`filter-pill ${filters.size === 'Medie' ? 'active' : ''}`}
            onClick={() => handleToggle('size', 'Medie')}
          >
            {t.medium || 'Medie'}
          </button>
          <button
            type="button"
            className={`filter-pill ${filters.size === 'Mare' ? 'active' : ''}`}
            onClick={() => handleToggle('size', 'Mare')}
          >
            {t.large || 'Mare'}
          </button>
        </div>
      </div>

      {/* DETALII ANIMAL (SELECȚIE MULTIPLĂ LA VÂRSTĂ, TEMPERAMENT, CULOARE) */}
      <div className="filter-group">
        <label className="filter-group-title">{t.animalDetails || 'DETALII ANIMAL'}</label>

        <MultiSelectDropdown
          placeholder={t.age || 'Vârstă'}
          options={ageOptions}
          selected={filters.ageGroup}
          onChange={(vals) => handleMultiSelectChange('ageGroup', vals)}
        />

        <MultiSelectDropdown
          placeholder={t.temperament || 'Temperament'}
          options={temperamentOptions}
          selected={filters.temperament}
          onChange={(vals) => handleMultiSelectChange('temperament', vals)}
        />

        <select
          className="filter-select"
          value={filters.healthState}
          onChange={(e) => handleSelectChange('healthState', e.target.value)}
        >
          <option value="">{t.healthState || 'Stare de sănătate'}</option>
          <option value="sanatos">{t.healthy || 'Sănătos'}</option>
          <option value="necesita_ingrijiri">{t.needsCare || 'Necesită îngrijiri'}</option>
        </select>

        <MultiSelectDropdown
          placeholder={t.color || 'Culoare'}
          options={colorOptions}
          selected={filters.color}
          onChange={(vals) => handleMultiSelectChange('color', vals)}
        />
      </div>

      {/* LOCAȚIE */}
      <div className="filter-group">
        <label className="filter-group-title">{t.locationLabel || 'LOCAȚIE'}</label>

        <select
          className="filter-select"
          value={filters.county}
          onChange={(e) => handleSelectChange('county', e.target.value)}
        >
          <option value="">{t.county || 'Județ'}</option>
          {(availableCounties.length > 0
            ? availableCounties
            : ['Iași', 'București', 'Cluj', 'Timiș']
          ).map((county) => (
            <option key={county} value={county}>
              {county}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          value={filters.shelter}
          onChange={(e) => handleSelectChange('shelter', e.target.value)}
        >
          <option value="">{t.shelter || 'Centru / Adăpost'}</option>
          {(availableShelters.length > 0
            ? availableShelters
            : ['Asociația Lumea lui Cindy', 'Fundația Sky']
          ).map((shelterName) => (
            <option key={shelterName} value={shelterName}>
              {shelterName}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          value={filters.locationType}
          onChange={(e) => handleSelectChange('locationType', e.target.value)}
        >
          <option value="">{t.locationTypeLabel || 'Locația animalului'}</option>
          {(availableLocationTypes.length > 0
            ? availableLocationTypes
            : ['Shelter', 'Foster']
          ).map((locType) => (
            <option key={locType} value={locType}>
              {locType === 'Shelter'
                ? lang === 'en'
                  ? 'Shelter'
                  : 'Centru / Adăpost (Shelter)'
                : locType}
            </option>
          ))}
        </select>
      </div>

      {/* COMPATIBILITATE & SĂNĂTATE */}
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
        .multi-select-wrap {
          position: relative;
          width: 100%;
        }
        .multi-select-trigger {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          text-align: left;
          cursor: pointer;
          background-image: none !important;
          padding-right: 12px !important;
        }
        .multi-select-trigger.has-selection {
          border-color: #A66E38;
          font-weight: 600;
          color: #3F2C20;
        }
        .multi-select-text {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .multi-select-chevron {
          font-size: 12px;
          color: #6b5b4f;
          transition: transform 0.18s ease;
          margin-left: 8px;
          flex-shrink: 0;
        }
        .multi-select-chevron.is-open {
          transform: rotate(180deg);
        }
        .multi-select-menu {
          position: absolute;
          top: calc(100% + 4px);
          left: 0;
          right: 0;
          z-index: 50;
          background: #FFFDF8;
          border: 1px solid #DFCEB8;
          border-radius: 12px;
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
          gap: 8px;
          padding: 7px 10px;
          border-radius: 8px;
          font-size: 13px;
          color: #3F2C20;
          cursor: pointer;
          user-select: none;
          transition: background-color 0.15s ease;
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
          width: 15px;
          height: 15px;
          cursor: pointer;
          margin: 0;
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