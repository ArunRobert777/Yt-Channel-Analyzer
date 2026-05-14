/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,html}'],
  theme: {
    extend: {
      boxShadow: {
        soft: '0 18px 45px -28px rgb(15 23 42 / 0.45)'
      }
    }
  },
  plugins: []
};
