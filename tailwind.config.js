/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          800: '#166534',
          900: '#0f3e2e',
          950: '#07241a',
        },
        forest: {
          DEFAULT: '#0f3e2e',
          dark: '#0a2a1f',
          light: '#185640',
          accent: '#267b5c',
        },
        cream: {
          50: '#fcfaf6',
          100: '#f8f4eb',
          200: '#f0e8d9',
          300: '#e5d7c0',
          400: '#d5c0a1',
        },
        terracotta: {
          50: '#fef6ee',
          100: '#fde8d7',
          200: '#f9cfaf',
          500: '#e06d29',
          600: '#c8531b',
          700: '#a33d17',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Cabinet Grotesk', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'subtle': '0 2px 10px rgba(15, 62, 46, 0.05)',
        'card': '0 4px 20px -2px rgba(15, 62, 46, 0.08)',
        'elevated': '0 12px 32px -4px rgba(15, 62, 46, 0.12)',
      }
    },
  },
  plugins: [],
}
