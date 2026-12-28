import type { Config } from 'tailwindcss';

// Colours are CSS variables holding RGB channels (see src/index.css) so that opacity modifiers
// such as bg-primary/10 work and light/dark themes swap in one place.
const c = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: c('background'),
        foreground: c('foreground'),
        card: c('card'),
        muted: c('muted'),
        'muted-foreground': c('muted-foreground'),
        border: c('border'),
        sidebar: c('sidebar'),
        primary: c('primary'),
        'primary-foreground': c('primary-foreground'),
        'primary-strong': c('primary-strong'),
        accent: c('accent'),
        'accent-foreground': c('accent-foreground'),
        destructive: c('destructive'),
        'destructive-strong': c('destructive-strong'),
        warning: c('warning'),
        'warning-strong': c('warning-strong'),
        ring: c('primary'),
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'] },
      borderRadius: { xl: '0.875rem', '2xl': '1.125rem' },
      boxShadow: { card: '0 1px 2px rgb(15 23 42 / 0.04), 0 1px 3px rgb(15 23 42 / 0.06)' },
    },
  },
  plugins: [],
} satisfies Config;
