import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f5fb',
          100: '#dce8f5',
          200: '#b9d0eb',
          300: '#8bb3de',
          400: '#5a92cd',
          500: '#4078c1',
          600: '#3568a8',
          700: '#2c5589',
          800: '#1e3a5f',
          900: '#152a45',
          950: '#0c1929',
        },
        accent: {
          50: '#f0f6f2',
          100: '#dceee2',
          200: '#b5dbc3',
          300: '#8ac5a0',
          400: '#6bab81',
          500: '#597f6a',
          600: '#476654',
          700: '#3a5345',
          800: '#2e4237',
          900: '#1e2d24',
        },
        cta: {
          DEFAULT: '#E87722',
          hover: '#d06a1e',
          light: '#fef3e8',
        },
        navy: {
          DEFAULT: '#1E3A5F',
          light: '#2a4d79',
          dark: '#152a45',
        },
        surface: {
          page: '#F5F2ED',
          card: '#FFFFFF',
          input: '#F0EDE8',
        },
        text: {
          primary: '#1C1917',
          secondary: '#6b788d',
          muted: '#a3a9b5',
        },
        status: {
          active: '#1e8854',
          delayed: '#dc2626',
          completed: '#16a34a',
          'on-hold': '#d97706',
          pending: '#6b7280',
          planning: '#7c3aed',
        },
        stone: {
          50: '#fafaf9',
          100: '#f5f5f4',
          200: '#e7e5e4',
          300: '#d6d3d1',
          400: '#a8a29e',
          500: '#78716c',
          600: '#57534e',
          700: '#44403c',
          800: '#292524',
          900: '#1c1917',
          950: '#0c0a09',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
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
        card: '0 2px 12px rgba(30, 58, 95, 0.06)',
        'card-hover': '0 4px 20px rgba(30, 58, 95, 0.10)',
        'card-lg': '0 8px 30px rgba(30, 58, 95, 0.12)',
        'topbar': '0 1px 4px rgba(30, 58, 95, 0.06)',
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
