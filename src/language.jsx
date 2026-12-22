import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import en from './text/en.js';
import ko from './text/ko.js';

const TEXT = { ko, en };
const LanguageContext = createContext(null);

// The first visit follows the browser (index.html sets `lang` before the first paint); after that, the saved choice.
export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => (document.documentElement.lang === 'ko' ? 'ko' : 'en'));

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo(
    () => ({
      t: TEXT[language],
      other: language === 'ko' ? { code: 'en', name: 'English' } : { code: 'ko', name: '한국어' },
      switchLanguage: () => {
        const next = language === 'ko' ? 'en' : 'ko';
        setLanguage(next);
        try {
          localStorage.setItem('atlas-language', next);
        } catch {
          // Storage can be unavailable (private mode); the switch still works for this visit.
        }
      },
    }),
    [language],
  );
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
export const useText = () => useContext(LanguageContext).t;
