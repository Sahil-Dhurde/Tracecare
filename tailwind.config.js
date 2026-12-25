/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        /* Deep Midnight Indigo headings & hero */
        navy: {
          900: '#1A2145',
          800: '#252F5E',
          700: '#3A4680',
        },
        /* Primary brand scale: Serene Twilight Sapphire-Indigo */
        teal: {
          50: '#EEF1FD',
          100: '#DDE3FA',
          200: '#C0CBF5',
          300: '#98A8EC',
          400: '#6E81E1',
          500: '#5367DB',
          600: '#4457D4',
          700: '#3645B5',
          800: '#2C3891',
          900: '#232D72',
        },
        /* Velvety Pearl-Lavender Slate neutrals */
        slate: {
          50: '#F7F8FC',
          100: '#EEF0F8',
          200: '#E0E4F1',
          300: '#C5CBE0',
          400: '#8F97B8',
          500: '#606891',
          600: '#474F73',
          700: '#323957',
          800: '#222843',
          900: '#181D36',
          950: '#101428',
        },
        /* Fresh Jade Mint for approvals, streaks & taken doses */
        emerald: {
          50: '#EEFAF5',
          100: '#D4F3E7',
          200: '#A9E7D0',
          300: '#72D5B3',
          400: '#3FBD95',
          500: '#22A57E',
          600: '#188F71',
          700: '#14715A',
          800: '#135B49',
          900: '#114A3D',
        },
        /* Warm Apricot Gold for smart snooze & refill warnings */
        amber: {
          50: '#FFF8EE',
          100: '#FDECD3',
          200: '#F9D6A5',
          300: '#F3BA6F',
          400: '#E99B3E',
          500: '#D98422',
          600: '#C26D16',
          700: '#9A5214',
          800: '#7C4216',
          900: '#663715',
          950: '#3B1C08',
        },
        /* Velvet Coral Berry for skipped doses & clinical alerts */
        rose: {
          50: '#FDF2F5',
          100: '#FAE2E9',
          200: '#F4C5D3',
          300: '#EB9AB2',
          400: '#DC698C',
          500: '#CF4970',
          600: '#BA355B',
          700: '#9A2A4B',
          800: '#802641',
          900: '#6C243A',
        },
      },
      boxShadow: {
        card: '0 4px 16px -4px rgba(26, 33, 69, 0.06), 0 1px 3px rgba(26, 33, 69, 0.03)',
        elevated: '0 18px 40px -10px rgba(44, 56, 145, 0.14), 0 6px 16px -4px rgba(26, 33, 69, 0.06)',
      },
    },
  },
  plugins: [],
};
