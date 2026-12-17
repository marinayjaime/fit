import { defineConfig, devices } from '@playwright/test'

const URL = 'http://localhost:4173/fit/'
export default defineConfig({
  testDir: 'tests/e2e',
  // En GitHub el WebKit va a la mitad de velocidad: los recorridos largos rozaban los 45 s.
  timeout: process.env['CI'] ? 90_000 : 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  ...(process.env['CI'] ? { workers: 2 } : { workers: 4 }),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: URL, locale: 'es-ES', timezoneId: 'America/New_York', trace: 'retain-on-failure' },
  projects: [
    { name: 'produccion', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 }, baseURL: 'http://localhost:4174/fit/' }, testMatch: /produccion/ },
    { name: 'movil', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } }, testIgnore: /produccion/ },
    { name: 'iphone', use: { ...devices['iPhone 14'] }, testMatch: /recorrido/ },
    { name: 'escritorio', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } }, testMatch: /recorrido|visual/ },
  ],
  webServer: [
    { command: 'npm run preview:demo -- --port 4173 --strictPort', url: URL, reuseExistingServer: !process.env['CI'] },
    // Compilación de producción con una dirección que no existe: las pruebas responden en su lugar con el mismo script, sin tocar ninguna hoja real.
    { command: 'npm run preview:prueba', url: 'http://localhost:4174/fit/', reuseExistingServer: !process.env['CI'], env: { VITE_FIT_SERVIDOR: 'https://script.google.com/macros/s/PRUEBA/exec' } },
  ],
})
