/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#091A2C',
          900: '#0F2942',
          800: '#1B3B5A',
          700: '#264E75',
          600: '#336699'
        },
        teal: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
          500: '#14B8A6',
          600: '#0D9488',
          700: '#0F766E'
        }
      },
      fontFamily: {
        sans: ['Inter', 'Plus Jakarta Sans', 'system-ui', '-apple-system', 'sans-serif']
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 41, 66, 0.06), 0 1px 2px -1px rgba(15, 41, 66, 0.04)',
        'card-hover': '0 10px 25px -5px rgba(15, 41, 66, 0.08), 0 4px 10px -6px rgba(15, 41, 66, 0.04)'
      }
    }
  },
  plugins: []
};
