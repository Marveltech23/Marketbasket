/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Semantic Design Tokens (mapped to CSS variables in src/index.css)
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        subtle: 'var(--bg-subtle)',
        muted: 'var(--bg-muted)',

        ink: {
          DEFAULT: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
          inverse: 'var(--text-inverse)',
        },

        line: {
          DEFAULT: 'var(--border-subtle)',
          strong: 'var(--border-strong)',
        },

        brand: {
          DEFAULT: 'var(--brand-primary)',
          hover: 'var(--brand-primary-hover)',
          soft: 'var(--brand-soft)',
          border: 'var(--brand-border)',
          50: '#eef6f2',
          100: '#d8eae1',
          200: '#b3d5c5',
          300: '#82b9a0',
          400: '#519779',
          500: '#2e775a',
          600: '#1f5e46',
          700: '#16533f',
          800: '#124735',
          900: '#0f3e2e',
          950: '#08251b',
        },

        status: {
          success: 'var(--status-success)',
          'success-bg': 'var(--status-success-bg)',
          'success-border': 'var(--status-success-border)',
          info: 'var(--status-info)',
          'info-bg': 'var(--status-info-bg)',
          'info-border': 'var(--status-info-border)',
          warning: 'var(--status-warning)',
          'warning-bg': 'var(--status-warning-bg)',
          'warning-border': 'var(--status-warning-border)',
          danger: 'var(--status-danger)',
          'danger-bg': 'var(--status-danger-bg)',
          'danger-border': 'var(--status-danger-border)',
        },

        // Backward-compatible aliases mapped to the token system
        forest: {
          DEFAULT: 'var(--brand-primary)',
          dark: '#0a2a1f',
          light: 'var(--brand-primary-hover)',
          accent: '#1f5e46',
        },
        cream: {
          50: '#faf8f3',
          100: '#f3efe6',
          200: '#e8e2d5',
          300: '#dbd3c3',
          400: '#c7beac',
        },
      },
      fontFamily: {
        sans: ['Figtree', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Figtree', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
      },
      fontSize: {
        'label-xs': ['0.75rem', { lineHeight: '1.35', fontWeight: '500' }],      // 12px status labels
        'label': ['0.8125rem', { lineHeight: '1.4', fontWeight: '500' }],        // 13px small labels
        'meta': ['0.875rem', { lineHeight: '1.45', fontWeight: '400' }],         // 14px meta / table
        'body': ['0.9375rem', { lineHeight: '1.5', fontWeight: '400' }],         // 15px body
        'card-title': ['1.125rem', { lineHeight: '1.25', letterSpacing: '-0.02em', fontWeight: '600' }], // 18px
        'card-title-lg': ['1.25rem', { lineHeight: '1.25', letterSpacing: '-0.02em', fontWeight: '600' }], // 20px
        'page-title': ['1.75rem', { lineHeight: '1.15', letterSpacing: '-0.02em', fontWeight: '600' }],   // 28px
        'hero-mobile': ['2.125rem', { lineHeight: '1.12', letterSpacing: '-0.02em', fontWeight: '600' }], // 34px
        'hero-desktop': ['3.25rem', { lineHeight: '1.1', letterSpacing: '-0.02em', fontWeight: '600' }],  // 52px
      },
      borderRadius: {
        control: 'var(--radius-control)',
        card: 'var(--radius-card)',
        panel: 'var(--radius-panel)',
      },
      boxShadow: {
        subtle: 'var(--shadow-subtle)',
        card: 'var(--shadow-card)',
        elevated: 'var(--shadow-elevated)',
      },
      transitionTimingFunction: {
        smooth: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
}
