import { useState, useEffect } from 'react';

const LANG_STORAGE_KEY = 'site_lang';

function getSavedLanguage(): 'ro' | 'en' {
  if (typeof window === 'undefined') return 'ro';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'en' ? 'en' : 'ro';
  } catch {
    return 'ro';
  }
}

export function useLanguage() {
  const [lang, setLang] = useState<'ro' | 'en'>(getSavedLanguage);

  const changeLanguage = (newLang: 'ro' | 'en') => {
    setLang(newLang);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, newLang);
    } catch {
      // ignoră erorile de storage
    }
    document.documentElement.lang = newLang;
    window.dispatchEvent(new Event('languagechange'));
  };

  useEffect(() => {
    document.documentElement.lang = lang;

    const handleSync = (event?: Event) => {
      if (event instanceof StorageEvent && event.key !== LANG_STORAGE_KEY) {
        return;
      }
      const nextLang = getSavedLanguage();
      setLang((prev) => (prev !== nextLang ? nextLang : prev));
    };

    window.addEventListener('languagechange', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('languagechange', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, [lang]);

  return { lang, changeLanguage };
}