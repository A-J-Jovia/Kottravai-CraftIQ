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
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
