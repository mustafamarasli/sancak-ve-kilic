import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5173';

export default defineConfig({
  testDir: './e2e',
  // Kare hızı ölçümü (AC-15) ve çevrimiçi test (Worker + 2 tarayıcı) işlemciyi paylaşmasın.
  workers: 1,
  use: { baseURL },
  projects: [{
    name: 'webkit-iphone',
    use: { ...devices['iPhone 15 Pro Max landscape'], browserName: 'webkit' },
  }, {
    // WebKit sistem kitaplıkları olmayan Linux sunucusunda dokunmatik mobil yedek.
    name: 'chromium-mobil',
    use: { ...devices['Pixel 7 landscape'], browserName: 'chromium' },
  }],
  webServer: [{
    command: 'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort',
    url: baseURL,
  }, {
    // AC-19: derlenmiş sürüm (service worker yalnız yayın derlemesinde).
    command: 'npm run build && npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    timeout: 120_000,
  }],
});
