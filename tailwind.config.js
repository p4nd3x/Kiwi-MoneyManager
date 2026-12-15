/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './index.html',
    './docs.html',
    './js/**/*.js',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Cairo', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        limebrand: {
          50: '#F5FCE8',
          100: '#E8F9C8',
          200: '#D2F396',
          300: '#B5E959',
          400: '#9AE02E',
          500: '#84CC16',
          600: '#65A30D',
          700: '#4D7C0F',
        },
        ink: {
          900: '#14171A',
          800: '#1E293B',
          600: '#475569',
          500: '#64748B',
          400: '#94A3B8',
        },
        canvas: '#F4F6F8',
      },
    },
  },
  plugins: [],
};
