import React, { createContext, useContext, useEffect, useState } from 'react';
import en from '../i18n/en';
import kn from '../i18n/kn';
import hi from '../i18n/hi';

const RESOURCES = { en, kn, hi };
const STORAGE_KEY = 'civicspace_lang';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return RESOURCES[saved] ? saved : 'en';
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, language);
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = (lang) => {
    if (RESOURCES[lang]) {
      setLanguageState(lang);
    }
  };

  const t = (key, fallback) => {
    const parts = key.split('.');
    let cur = RESOURCES[language] || RESOURCES.en;
    for (const p of parts) {
      cur = cur?.[p];
    }
    if (typeof cur === 'string') return cur;

    let enCur = RESOURCES.en;
    for (const p of parts) {
      enCur = enCur?.[p];
    }
    return typeof enCur === 'string' ? enCur : (fallback || key);
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
