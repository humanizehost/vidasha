/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['Plus Jakarta Sans', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
        mono: ['IBM Plex Mono', 'monospace'],
      },
      colors: {
        primary: '#5C1524',
        gold: '#C69214',
        canvas: '#FAF8F5',
        ink: '#1C1412',
        muted: '#5C4D4A',
        line: '#E8E2D9',
      },
      boxShadow: {
        soft: '0 4px 24px rgba(43,28,24,.05)',
        lift: '0 12px 36px rgba(53,24,24,.11)',
      },
      keyframes: {
        reveal: {
          from: {
            opacity: '0',
            transform: 'translateY(12px)',
          },
          to: {
            opacity: '1',
            transform: 'translateY(0)',
          },
        },
      },
      animation: {
        reveal: 'reveal .45s ease-out both',
      },
    },
  },
  plugins: [],
};
