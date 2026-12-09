import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5173';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL },
  projects: [{
    name: 'webkit-iphone',
    use: { ...devices['iPhone 15 Pro Max landscape'], browserName: 'webkit' },
  }],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort',
    url: baseURL,
  },
});
