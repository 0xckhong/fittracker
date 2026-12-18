/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './App.tsx',
    './index.tsx',
    './components/**/*.{ts,tsx}',
    './services/**/*.{ts,tsx}',
    './machineCatalog.ts',
    './commonFoods.ts',
    './exerciseDatabase.ts',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"Helvetica Neue"',
          '"PingFang HK"',
          '"Noto Sans TC"',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          '"SF Mono"',
          'ui-monospace',
          'Menlo',
          'monospace',
        ],
      },
      colors: {
        paper: {
          DEFAULT: '#F5F5F1',
          subtle: '#ECEBE4',
          card: '#FAF9F6',
          line: '#DCDAD2',
          strong: '#CFCBC0',
        },
        ink: {
          DEFAULT: '#171717',
          muted: '#57534E',
          faint: '#78716C',
        },
      },
    },
  },
  plugins: [],
};
