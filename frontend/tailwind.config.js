/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FDFBF7',
          100: '#FAF5EC',
          200: '#F2E8D8',
        },
        terracotta: {
          50: '#FDF3EF',
          100: '#F9E1D8',
          500: '#C45C3E',
          600: '#AE4B2F',
          700: '#8F3B24',
        },
        forest: {
          50: '#EEF5F1',
          100: '#D6E8DE',
          600: '#245943',
          700: '#1B4534',
          800: '#143628',
          900: '#0D261C',
        },
        bark: {
          700: '#4A3B32',
          800: '#352922',
          900: '#231A15',
          950: '#17110D',
        },
        gold: {
          100: '#FAF1D6',
          400: '#E2B45A',
          500: '#C9933B',
          600: '#A57524',
        },
      },
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Fraunces"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        heirloom: '0 14px 36px -14px rgba(35, 26, 21, 0.16), 0 4px 12px -4px rgba(196, 92, 62, 0.08)',
        telemetry: '0 16px 40px -12px rgba(13, 38, 28, 0.35)',
      },
    },
  },
  plugins: [],
};
