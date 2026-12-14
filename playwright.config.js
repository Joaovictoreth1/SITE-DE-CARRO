import { defineConfig } from '@playwright/test';

const port = Number(process.env.PORT ?? 19746);
const baseURL = 'http://127.0.0.1:' + port + '/SITE-DE-CARRO/';

export default defineConfig({
  testDir: './tests/e2e',
  workers: 3,
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL,
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node tests/serve.js',
    url: baseURL + 's2k_engineering_terminal.html',
    env: { PORT: String(port) },
    reuseExistingServer: false,
  },
});
