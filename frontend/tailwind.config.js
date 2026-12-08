/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        gov: {
          50: '#f0f7ff',
          100: '#e0effe',
          200: '#b9ddfd',
          500: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
          navy: '#0A2540',
        },
        aqi: {
          good: '#10b981',       // 0-50 Green
          satisfactory: '#84cc16', // 51-100 Light Green
          moderate: '#eab308',   // 101-200 Yellow
          poor: '#f97316',       // 201-300 Orange
          verypoor: '#ef4444',   // 301-400 Red
          severe: '#881337',     // 401-500 Maroon/Dark Red
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
