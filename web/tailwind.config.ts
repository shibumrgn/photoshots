import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        steel: {
          100: '#F8F9FA', 200: '#E9ECEF', 300: '#DEE2E6',
          400: '#CED4DA', 500: '#ADB5BD', 600: '#6C757D',
          700: '#495057', 800: '#343A40', 900: '#212529',
        },
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic':
          'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
      },
      container: {
        center: true
      }
    },
  },
  plugins: [],
}
export default config
