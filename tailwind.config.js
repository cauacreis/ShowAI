/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        sans: ['"Inter"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        canvas: '#060608',
        panel: '#0e0e12',
        surface: '#14141a',
        positive: '#38BDF8',
        'positive-deep': '#0EA5E9',
        negative: '#FB7185',
        'negative-deep': '#E11D48',
        attention: '#FBBF24',
        gradient: '#C084FC',
        surgery: '#34D399',
        bone: '#F4F4F5',
        tech: '#71717A',
      },
    },
  },
  plugins: [],
};
