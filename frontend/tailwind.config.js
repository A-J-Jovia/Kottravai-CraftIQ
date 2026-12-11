/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: {
          50: '#FDFCFB',
          100: '#FAF8F5',
          200: '#F2EEE8',
        },
        cream: {
          50: '#FAF8F5',
          100: '#F5F1EA',
          200: '#EAE3D5',
        },
        forest: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          600: '#166534',
          700: '#14532D',
          800: '#0F3F22',
          900: '#0A2E18',
        },
        terracotta: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          500: '#D97706',
          600: '#B45309',
          700: '#92400E',
        },
        bark: {
          600: '#4B5563',
          700: '#374151',
          800: '#1F2937',
          900: '#111827',
        },
      },
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Fraunces"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(17, 24, 39, 0.05), 0 1px 2px rgba(17, 24, 39, 0.03)',
        cardHover: '0 10px 24px -8px rgba(17, 24, 39, 0.10), 0 0 0 1px rgba(20, 83, 45, 0.14)',
      },
    },
  },
  plugins: [],
};
