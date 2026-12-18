// Theme utility functions for the application

// Get stored theme from localStorage
export const getStoredTheme = () => {
  let theme = localStorage.getItem('theme') || THEMES.LIGHT;
  return theme;
};

export const THEMES = {
  DARK: 'dark',
  LIGHT: 'light',
};

export const setStoredTheme = (theme) => {
  localStorage.setItem('theme', theme);
  applyTheme(theme);
};

export const applyTheme = (theme) => {
  const root = document.documentElement;
  const body = document.body;

  // Remove any existing theme classes
  body.classList.remove(THEMES.DARK, THEMES.LIGHT);
  
  // Add the current theme class to body
  body.classList.add(theme);

  if (theme === THEMES.LIGHT) {
    root.style.setProperty('--app-background', '#f8f9fa');
    root.style.setProperty('--card-background', '#ffffff');
    root.style.setProperty('--text-primary', '#1a1a1a');
    root.style.setProperty('--text-secondary', '#666666');
    root.style.setProperty('--accent-color', '#00a884');
    root.style.setProperty('--divider-color', '#e5e5e5');
  } else {
    root.style.setProperty('--app-background', '#111b21');
    root.style.setProperty('--card-background', '#222e35');
    root.style.setProperty('--text-primary', '#e9edef');
    root.style.setProperty('--text-secondary', '#8696a0');
    root.style.setProperty('--accent-color', '#00a884');
    root.style.setProperty('--divider-color', '#222d34');
  }
};

// Initialize theme on page load
export const initTheme = () => {
  const storedTheme = getStoredTheme();
  applyTheme(storedTheme);
};
