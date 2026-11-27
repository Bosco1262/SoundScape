import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#070B14',
        panel: '#101827',
        elevated: '#182235',
        violet: '#7C3AED',
        cyan: '#22D3EE',
        lime: '#B7F34A'
      },
      fontFamily: {
        sans: ['PingFang SC', 'Inter', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        glow: '0 0 36px rgba(139, 92, 246, 0.24)'
      },
      animation: {
        'pulse-soft': 'pulseSoft 2.4s ease-in-out infinite',
        'slide-up': 'slideUp 220ms ease-out'
      },
      keyframes: {
        pulseSoft: { '0%, 100%': { opacity: '0.45' }, '50%': { opacity: '1' } },
        slideUp: { from: { transform: 'translateY(12px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } }
      }
    }
  },
  plugins: [animate]
} satisfies Config;
