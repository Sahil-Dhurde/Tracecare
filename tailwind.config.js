/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        navy: {
          900: '#162F38',
          800: '#21414D',
          700: '#355865',
        },
        /* Soothing Eucalyptus-Sage primary palette */
        teal: {
          50: '#F1F9F8',
          100: '#DCF0ED',
          200: '#B8E0DB',
          300: '#88C9C1',
          400: '#56ADA3',
          500: '#32968B',
          600: '#237D74',
          700: '#1E665F',
          800: '#1B524D',
          900: '#17433F',
        },
        /* Warm, serene Harbor-Stone neutrals instead of stark cool gray */
        slate: {
          50: '#F6F8F7',
          100: '#ECF1EF',
          200: '#DAE4E1',
          300: '#BECECA',
          400: '#8DA39E',
          500: '#647C78',
          600: '#49615E',
          700: '#334948',
          800: '#223639',
          900: '#16282C',
          950: '#0F1C20',
        },
        /* Gentle Meadow Green for approvals & taken doses */
        emerald: {
          50: '#EFFAF4',
          100: '#D8F2E4',
          200: '#B3E5CB',
          300: '#80D1AA',
          400: '#4DB686',
          500: '#2F9E70',
          600: '#24825C',
          700: '#1E684B',
          800: '#1B533E',
          900: '#174434',
        },
        /* Soft Honey Apricot for warnings & snooze states */
        amber: {
          50: '#FDF8F0',
          100: '#F9EEDB',
          200: '#F2DBB3',
          300: '#E7C080',
          400: '#DAA04E',
          500: '#C9842E',
          600: '#AD6B20',
          700: '#8B521B',
          800: '#71431B',
          900: '#5E3819',
          950: '#361E0B',
        },
        /* Calm Terracotta Rose for alerts & skipped doses */
        rose: {
          50: '#FCF3F3',
          100: '#F8E3E4',
          200: '#F1C7C9',
          300: '#E49FA3',
          400: '#D47278',
          500: '#C4535B',
          600: '#AC4149',
          700: '#8E343B',
          800: '#762E34',
          900: '#642A2F',
        },
      },
      boxShadow: {
        card: '0 2px 10px -2px rgba(22, 40, 44, 0.05), 0 1px 3px rgba(22, 40, 44, 0.03)',
        elevated: '0 14px 32px -8px rgba(22, 40, 44, 0.1), 0 4px 12px -2px rgba(22, 40, 44, 0.04)',
      },
    },
  },
  plugins: [],
};
