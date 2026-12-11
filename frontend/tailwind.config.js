/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#060A08',
          900: '#0B120F',
          850: '#0F1814',
          800: '#15221C',
        },
        champagne: {
          100: '#FAF1D6',
          300: '#F0CF8E',
          400: '#E5B567',
          500: '#C9933B',
          600: '#9A6C22',
        },
        cream: {
          50: '#FDFBF7',
          100: '#FAF5EC',
          200: '#F2E8D8',
        },
        terracotta: {
          50: '#FDF3EF',
          100: '#F9E1D8',
          400: '#F59E0B',
          500: '#D97706',
          600: '#C45C3E',
          700: '#9A3F26',
        },
        forest: {
          50: '#EEF5F1',
          100: '#D6E8DE',
          600: '#10B981',
          700: '#059669',
          800: '#065F46',
          900: '#064E3B',
        },
        bark: {
          700: '#A1A1AA',
          800: '#D4D4D8',
          900: '#F4F4F5',
          950: '#FFFFFF',
        },
        gold: {
          100: '#FAF1D6',
          400: '#E5B567',
          500: '#C9933B',
          600: '#9A6C22',
        },
      },
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Fraunces"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        obsidian: '0 24px 60px -18px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255, 255, 255, 0.08)',
        emeraldGlow: '0 0 32px -8px rgba(16, 185, 129, 0.42)',
        goldGlow: '0 0 32px -8px rgba(229, 181, 103, 0.35)',
        heirloom: '0 20px 50px -16px rgba(0, 0, 0, 0.72)',
        telemetry: '0 24px 56px -14px rgba(0, 0, 0, 0.85)',
      },
    },
  },
  plugins: [],
};
