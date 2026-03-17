import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import Backend from 'i18next-http-backend';
import LanguageDetector from 'i18next-browser-languagedetector';
import translationEN from "../public/locales/en/translation.json";
import translationRU from "../public/locales/ru/translation.json";
import translationKG from "../public/locales/ky/translation.json";

const resources = {
  en: {
    translation: translationEN
  },
  ru: {
    translation: translationRU
  },
  ky:{
    translation: translationKG
  }
}

i18n
  .use(Backend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    detection: {
      // сначала ищет язык в localStorage, потом в cookie, потом по браузеру
      order: ['localStorage', 'cookie', 'navigator'],
      caches: ['localStorage', 'cookie'], // где сохранять язык
    },
    fallbackLng: "ru",
    supportedLngs: ["en", "ru", "ky"],
    debug: false,
    interpolation: { escapeValue: false },
  });

export default i18n;