import { playwrightLauncher } from '@web/test-runner-playwright';
// Zona fija: en UTC una prueba del día local pasaría aunque se usara el día UTC.
process.env.TZ = 'America/Mexico_City';
export default {
  files: 'test/**/*.test.js',
  nodeResolve: true,
  browsers: [playwrightLauncher({ product: 'chromium', launchOptions: { executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium' } })],
};
