/** @type {import('tailwindcss').Config} */

// Design tokens for BloomShop. Use these names everywhere instead of raw colours.
//  blush  – primary brand (buttons use blush-600: white text ≈ 5.1:1, passes WCAG AA)
//  leaf   – botanical green accent: links, success states
//  canvas – warm off-white page background
//  ink    – charcoal text
//  gray   – one warm neutral scale (stone)
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    // One type scale: 12/14/16/20/24/32/48
    fontSize: {
      xs: ['0.75rem', { lineHeight: '1rem' }],
      sm: ['0.875rem', { lineHeight: '1.25rem' }],
      base: ['1rem', { lineHeight: '1.5rem' }],
      lg: ['1.25rem', { lineHeight: '1.75rem' }],
      xl: ['1.5rem', { lineHeight: '2rem' }],
      '2xl': ['2rem', { lineHeight: '2.5rem' }],
      '3xl': ['3rem', { lineHeight: '1.1' }],
    },
    extend: {
      colors: {
        blush: {
          50: '#fdf4f6',
          100: '#fbe8ee',
          200: '#f6cfdc',
          300: '#efa9c0',
          400: '#e57d9f',
          500: '#d65a82',
          600: '#be3f6a',
          700: '#9f3057',
          800: '#84294a',
          900: '#6f2640',
        },
        leaf: {
          50: '#f1f7f2',
          100: '#dcebdf',
          200: '#b9d6c0',
          300: '#8bb898',
          400: '#5e9670',
          500: '#3f7a54',
          600: '#2f6343',
          700: '#264f37',
          800: '#1f3f2d',
          900: '#193325',
        },
        gray: {
          50: '#fafaf9',
          100: '#f5f5f4',
          200: '#e7e5e4',
          300: '#d6d3d1',
          400: '#a8a29e',
          500: '#78716c',
          600: '#57534e',
          700: '#44403c',
          800: '#292524',
          900: '#1c1917',
        },
        canvas: '#fbf8f4',
        ink: '#1f2328',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
      },
      borderRadius: {
        control: '8px',
        card: '16px',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(31, 35, 40, 0.05), 0 1px 3px rgba(31, 35, 40, 0.04)',
        lift: '0 8px 24px -6px rgba(31, 35, 40, 0.14), 0 2px 6px rgba(31, 35, 40, 0.06)',
      },
      backgroundImage: {
        'hero-fade': 'linear-gradient(90deg, rgba(251,248,244,0.97) 0%, rgba(251,248,244,0.85) 45%, rgba(251,248,244,0) 75%)',
      },
    },
  },
  plugins: [],
}
