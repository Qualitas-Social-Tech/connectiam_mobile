export const getStoredLanguage = () => {
  return localStorage.getItem('locale') || 'es';
};

export const setStoredLanguage = (lang) => {
  localStorage.setItem('locale', lang);
};