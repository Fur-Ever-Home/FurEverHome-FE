import { useState, useEffect } from 'react';

// Se execută o singură dată la încărcarea/refresh-ul paginii
if (typeof window !== 'undefined') {
  localStorage.setItem('site_lang', 'ro');
}

export function useLanguage() {
  const [lang, setLang] = useState<'ro' | 'en'>(() => {
    const saved = localStorage.getItem('site_lang');
    return saved === 'en' ? 'en' : 'ro';
  });

  const changeLanguage = (newLang: 'ro' | 'en') => {
    setLang(newLang);
    localStorage.setItem('site_lang', newLang);
    window.dispatchEvent(new Event('languagechange'));
  };

  useEffect(() => {
    const handleStorage = () => {
      const savedLang = localStorage.getItem('site_lang') as 'ro' | 'en';
      if (savedLang) setLang(savedLang);
    };
    window.addEventListener('languagechange', handleStorage);
    return () => window.removeEventListener('languagechange', handleStorage);
  }, []);

  return { lang, changeLanguage };
}