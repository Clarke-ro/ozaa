import i18n, { use as addPlugin } from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';

// i18next's `use`, renamed so lint doesn't take it for a React hook. It is bound to the
// default instance, the one exported below. Cravins ships in English only for now.
void addPlugin(initReactI18next).init({
  resources: {
    en: { translation: en },
  },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnEmptyString: false,
  supportedLngs: ['en'],
});

export default i18n;
