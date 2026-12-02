/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#07080c',
          900: '#0b0d12',
          850: '#0f1218',
          800: '#141720',
          700: '#1b1f2b',
          600: '#262b3a',
          500: '#363c50',
          400: '#5a617a',
          300: '#8a91a8',
          200: '#b4bacb',
          100: '#dde0ea',
          50: '#f1f3f8',
        },
        accent: {
          DEFAULT: '#c6f24e',
          soft: '#d9f98a',
          dim: '#8fb62e',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(198,242,78,.25), 0 8px 40px -8px rgba(198,242,78,.25)',
        panel: '0 1px 0 rgba(255,255,255,.03) inset, 0 12px 40px -16px rgba(0,0,0,.7)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pop-in': {
          '0%': { opacity: '0', transform: 'scale(.92)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'pulse-soft': {
          '0%,100%': { opacity: '1' },
          '50%': { opacity: '.55' },
        },
        'card-flip': {
          '0%': { transform: 'perspective(1200px) rotateY(180deg) scale(.85)', opacity: '0' },
          '40%': { opacity: '1' },
          '100%': { transform: 'perspective(1200px) rotateY(0deg) scale(1)', opacity: '1' },
        },
        'slide-rise': {
          '0%': { opacity: '0', transform: 'translateY(40px) scale(.96)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        'fade-up': 'fade-up .35s ease-out both',
        'pop-in': 'pop-in .25s ease-out both',
        'pulse-soft': 'pulse-soft 1s ease-in-out infinite',
        'card-flip': 'card-flip .9s cubic-bezier(.2,.8,.2,1) both',
        'slide-rise': 'slide-rise .7s cubic-bezier(.2,.8,.2,1) both',
        shimmer: 'shimmer 3s linear infinite',
      },
    },
  },
  plugins: [],
}
