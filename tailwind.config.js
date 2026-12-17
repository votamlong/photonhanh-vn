/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        studio: {
          bg: '#F1F5F9',
          panel: '#FFFFFF',
          primary: '#2563EB',
          primaryHover: '#1D4ED8',
          success: '#16A34A',
          successHover: '#15803D',
          danger: '#DC2626',
          dangerHover: '#B91C1C',
        },
      },
      boxShadow: {
        studio: '0 1px 3px 0 rgba(15, 23, 42, 0.08), 0 1px 2px -1px rgba(15, 23, 42, 0.06)',
        canvas: '0 12px 32px -8px rgba(15, 23, 42, 0.16), 0 4px 12px -4px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
};
