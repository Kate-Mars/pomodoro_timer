import { test, expect, type Page } from '@playwright/test';

const password = 'TestPassword123';

async function register(page: Page) {
  await page.goto('/');

  await page.getByRole('tab', { name: 'Регистрация' }).click();

  await page.getByLabel('Имя', { exact: true }).fill('Test User');
  await page.getByLabel('Email', { exact: true }).fill('test@example.com');
  await page.getByLabel('Пароль', { exact: true }).fill(password);
  await page.getByLabel('Повтор пароля', { exact: true }).fill(password);

  await page.getByRole('button', { name: 'Создать аккаунт' }).click();

  await expect(
    page.getByRole('button', { name: 'Старт', exact: true })
  ).toBeVisible();
}

test('@smoke application opens successfully', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByRole('heading', { name: 'Твой остров ждёт' })
  ).toBeVisible();

  await expect(
    page.getByRole('button', { name: 'Войти', exact: true })
  ).toBeVisible();
});

test('@smoke complete session and restore progress', async ({ page }) => {
  await register(page);

  const duration = page.getByLabel('Своя длительность в минутах');

  await duration.fill('1');
  await duration.press('Enter');

  await expect(page.locator('.timer-digits')).toHaveText('01:00');

  await page.clock.install();

  await page.getByRole('button', { name: 'Старт', exact: true }).click();

  await expect(page.locator('#timer-status')).toHaveText('Время работать');

  await page.clock.fastForward(61_000);

  await expect(page.locator('#timer-status')).toHaveText('Отличная работа!');
  await expect(page.locator('.timer-digits')).toHaveText('00:00');

  await page.getByRole('link', { name: 'Посмотреть в журнале' }).click();

  const journal = page.locator('#session-journal');

  await expect(journal.getByText('завершена', { exact: true })).toBeVisible();

  await page.reload();

  await expect(journal.getByText('завершена', { exact: true })).toBeVisible();
});

test('@smoke invalid timer duration is rejected', async ({ page }) => {
  await register(page);

  const duration = page.getByLabel('Своя длительность в минутах');

  await duration.fill('0');
  await duration.press('Enter');

  await expect(
    page.getByText('Целое число от 1 до 180')
  ).toBeVisible();

  await expect(duration).toHaveValue('25');
});

test('@smoke invalid login displays an error', async ({ page }) => {
  await page.goto('/');

  await page.getByLabel('Email', { exact: true }).fill('unknown@example.com');
  await page.getByLabel('Пароль', { exact: true }).fill(password);

  await page.getByRole('button', { name: 'Войти', exact: true }).click();

  await expect(page.getByRole('alert')).toBeVisible();

  await expect(
    page.getByRole('heading', { name: 'Твой остров ждёт' })
  ).toBeVisible();
});
