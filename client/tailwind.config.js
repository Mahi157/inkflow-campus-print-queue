/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Outfit"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        canvas: {
          DEFAULT: '#F6F5F1',
          subtle: '#EFECE6',
          border: '#E2DFD7',
          borderDark: '#CFCAC0',
        },
        obsidian: {
          DEFAULT: '#121316',
          soft: '#57585C',
          muted: '#57585C',
        },
        pine: {
          50: '#ECF5F0',
          100: '#D3E8DC',
          200: '#A8D1BA',
          600: '#0F5132',
          700: '#146C43',
          800: '#0B3B24',
        },
        emerald: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          200: '#A7F3D0',
          500: '#059669',
          600: '#059669',
          700: '#047857',
        },
      },
      boxShadow: {
        elevated: '0 8px 24px -10px rgba(18, 19, 22, 0.08), 0 1px 2px rgba(18, 19, 22, 0.04)',
      },
    },
  },
  plugins: [],
};
