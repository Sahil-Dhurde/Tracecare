/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Public Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        /* Deep Mineral Ink — authoritative clinical rail & dark cards */
        navy: {
          950: '#091718',
          900: '#0F2426',
          800: '#163336',
          700: '#22484C',
        },
        /* True Clinical Teal — primary brand scale (WCAG AA on white text at 600+) */
        teal: {
          50: '#EFF9F7',
          100: '#D6F0EC',
          200: '#AEDFD8',
          300: '#7CC7BD',
          400: '#3EA599',
          500: '#14857A',
          600: '#0F6D64',
          700: '#0C5952',
          800: '#0A4741',
          900: '#083632',
        },
        /* Crisp Mineral Paper & Spruce-Ink neutrals (400+ pass AA on white!) */
        slate: {
          50: '#F4F7F6',
          100: '#EBF1F0',
          200: '#DCE4E2',
          300: '#C0CECB',
          400: '#5F7679',
          500: '#4D6366',
          600: '#3B5053',
          700: '#2C4043',
          800: '#1D2E30',
          900: '#112224',
          950: '#0A1516',
        },
        /* Clinical Jade Green for approvals, adherence & verified states */
        emerald: {
          50: '#EEF9F3',
          100: '#D4F0E1',
          200: '#A8E0C3',
          300: '#70C99B',
          400: '#3AAD76',
          500: '#1E925B',
          600: '#16794C',
          700: '#146C43',
          800: '#115636',
          900: '#0E442B',
        },
        /* Amber Ochre for pending review, fallback & refill warnings */
        amber: {
          50: '#FFF8EB',
          100: '#FDECC8',
          200: '#F6D89B',
          300: '#EDBE66',
          400: '#DF9D2D',
          500: '#B8710B',
          600: '#A15E05',
          700: '#854A04',
          800: '#6D3D08',
          900: '#57310A',
          950: '#341A04',
        },
        /* Clinical Crimson Rose for urgent triage, allergies & conflicts */
        rose: {
          50: '#FEF2F4',
          100: '#FDE2E7',
          200: '#F7C6CF',
          300: '#EE9EAE',
          400: '#DC6981',
          500: '#CD3E59',
          600: '#BE2A44',
          700: '#9B2036',
          800: '#811D2F',
          900: '#6B1C2B',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(17, 34, 36, 0.04), 0 1px 3px rgba(17, 34, 36, 0.03)',
        elevated: '0 12px 32px -12px rgba(15, 36, 38, 0.16), 0 2px 6px rgba(15, 36, 38, 0.06)',
        popover: '0 16px 40px -12px rgba(15, 36, 38, 0.22), 0 4px 12px rgba(15, 36, 38, 0.08)',
      },
    },
  },
  plugins: [],
};
