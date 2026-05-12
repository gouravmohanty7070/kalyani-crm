import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: '#121412',
        surface: {
          DEFAULT: '#121412',
          dim: '#121412',
          container: '#1e201e',
          'container-high': '#282a28',
          'container-higher': '#333533',
          card: '#1e201e',
          input: '#282a28',
          page: '#121412',
        },
        primary: {
          DEFAULT: '#e9c178',
          container: '#c6a15b',
          dark: '#b8944a',
          light: '#f0d49a',
        },
        'on-surface': '#e2e3df',
        muted: '#9a9b97',
        outline: '#9a8f80',
        error: '#ffb4ab',
        status: {
          completed: '#4ade80',
          ongoing: '#60a5fa',
          delayed: '#fbbf24',
          pending: '#6b7280',
          planning: '#a78bfa',
          active: '#4ade80',
          'on-hold': '#fbbf24',
          critical: '#ef4444',
          low: '#fbbf24',
          sufficient: '#4ade80',
        },
        text: {
          primary: '#e2e3df',
          secondary: '#9a9b97',
          muted: '#6b6d69',
        },
        brand: {
          50: 'rgba(233,193,120,0.08)',
          100: 'rgba(233,193,120,0.15)',
          200: 'rgba(233,193,120,0.25)',
          500: '#e9c178',
          600: '#c6a15b',
        },
        cta: {
          DEFAULT: '#e9c178',
          hover: '#c6a15b',
          light: 'rgba(233,193,120,0.12)',
        },
        navy: {
          DEFAULT: '#282a28',
          light: '#333533',
          dark: '#1e201e',
        },
      },
      fontFamily: {
        headline: ['Manrope', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
        label: ['Inter', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'label': ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.05em' }],
      },
      borderRadius: {
        DEFAULT: '0.75rem',
        sm: '0.5rem',
        md: '0.75rem',
        lg: '1rem',
        xl: '1.25rem',
        '2xl': '1.5rem',
      },
      boxShadow: {
        card: '0 2px 12px rgba(0, 0, 0, 0.3)',
        'card-hover': '0 4px 20px rgba(0, 0, 0, 0.4)',
        'card-lg': '0 8px 30px rgba(0, 0, 0, 0.5)',
        'topbar': '0 1px 4px rgba(0, 0, 0, 0.2)',
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'spin-slow': 'spin 3s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
}

export default config
