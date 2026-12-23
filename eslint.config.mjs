import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'

const FORBIDDEN = 'Business data and logins belong to the backend, not browser storage.'
export default defineConfig([
  ...nextVitals,
  // Images are private signed links or plain files, so there is nothing for next/image to optimize.
  { rules: { '@next/next/no-img-element': 'off', 'no-restricted-globals': ['error', { name: 'localStorage', message: FORBIDDEN }, { name: 'sessionStorage', message: FORBIDDEN }, { name: 'indexedDB', message: FORBIDDEN }], 'no-restricted-properties': ['error', { object: 'window', property: 'localStorage', message: FORBIDDEN }, { object: 'window', property: 'sessionStorage', message: FORBIDDEN }] } },
  // This test checks that browser storage stays empty.
  { files: ['e2e/**'], rules: { 'no-restricted-globals': 'off' } },
  // This one only deletes what the old prototype stored.
  { files: ['public/cleanup.js'], rules: { 'no-restricted-globals': 'off' } },
  globalIgnores(['.next/**', 'android/**', 'out/**', 'next-env.d.ts', 'test-results/**', 'playwright-report/**']),
])
