/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        charcoal: {
          950: '#09090d',
          900: '#111218',
          800: '#1a1c26',
          700: '#262836',
        },
        accent: {
          violet: '#8b7cff',
          blue: '#4da3ff',
        },
        ink: {
          950: '#09090d',
          900: '#111218',
          800: '#1a1c26',
          700: '#9aa3b5',
        },
        brass: {
          300: '#b7adff',
          400: '#8b7cff',
          500: '#4da3ff',
        },
        mist: {
          50: '#f4f5fb',
          100: '#e6e8f2',
          200: '#c5c9d8',
        },
      },
    },
  },
  plugins: [],
};
