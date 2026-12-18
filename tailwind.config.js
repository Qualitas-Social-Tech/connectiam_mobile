/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'app-background': 'var(--app-background)',
        'card-background': 'var(--card-background)',
        'primary': 'var(--text-primary)',
        'secondary': 'var(--text-secondary)',
        'accent': 'var(--accent-color)',
        'divider': 'var(--divider-color)',
      }
    },
  },
  plugins: [],
}