import { playwrightLauncher } from '@web/test-runner-playwright';
export default {
  files: 'test/**/*.test.js',
  nodeResolve: true,
  browsers: [playwrightLauncher({ product: 'chromium', launchOptions: { executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium' } })],
};
