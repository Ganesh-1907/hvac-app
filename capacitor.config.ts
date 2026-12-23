import type { CapacitorConfig } from '@capacitor/cli'

/** The Android app. `pnpm app:sync` builds the screens into out/ and copies them into android/. */
const config: CapacitorConfig = {
  appId: 'in.buildyourvision.hvac',
  appName: 'HVAC Services',
  webDir: 'out',
  backgroundColor: '#f6f9fc',
  plugins: { SystemBars: { initialViewportFitValueHint: 'cover' } },
}
export default config
