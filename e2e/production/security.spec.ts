import { test, expect } from '@playwright/test';

test('production is available over HTTPS', async ({ request }) => {
  const response = await request.get('/', { timeout: 20_000 });

  expect(response.status()).toBe(200);
  expect(response.url()).toMatch(/^https:/);
});

test('production has security headers', async ({ request }) => {
  const response = await request.get('/', { timeout: 20_000 });
  const headers = response.headers();

  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['referrer-policy']).toBe('no-referrer');
  expect(headers['permissions-policy']).toContain('camera=()');
});

test('unauthenticated users cannot open personal progress', async ({ page }) => {
  await page.goto('/progress', { waitUntil: 'domcontentloaded' });

  await expect(page).toHaveURL(/\/login/);
  await expect(
    page.getByRole('heading', { name: 'Твой остров ждёт' })
  ).toBeVisible();
});

test('production uses cloud authentication', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  await expect(
    page.getByRole('button', { name: 'Продолжить с Google' })
  ).toBeVisible();

  await expect(
    page.getByText('Локальный режим.', { exact: false })
  ).toHaveCount(0);
});

test('production supports direct navigation to internal routes', async ({ request }) => {
  for (const route of ['/login', '/progress', '/settings', '/auth/confirm', '/auth/callback']) {
    const response = await request.get(route, { timeout: 15_000 });

    expect(response.status()).toBe(200);
  }
});

test('invalid email is rejected by login form', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  await page.getByLabel('Email', { exact: true }).fill('invalid-email');
  await page.getByLabel('Пароль', { exact: true }).fill('TestPassword123');

  await page.getByRole('button', { name: 'Войти', exact: true }).click();

  await expect(
    page.getByText('Email в формате name@example.com')
  ).toBeVisible();
});
