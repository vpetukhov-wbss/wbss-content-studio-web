import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// Opt-in writes to a local disposable development server only.
test('persists and reopens a bilingual project, then downloads MP4 and SRT', async ({ page }) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const title = 'Проверка ' + Date.now();
  await page.goto('/studio/start');
  const code = process.env['STUDIO_TEST_CODE'];
  if (!code) throw Error('A disposable local sign-in code is required.');
  await page.getByLabel('Код за достъп').fill(code);
  await page.getByRole('button', { name: 'Влез в студиото' }).click();
  await page.getByLabel('Име на проекта').fill(title);
  await page.getByRole('button', { name: 'Запази', exact: true }).click();
  await expect(page.getByText('Запазено · Версия 1')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Име на проекта')).toHaveValue(title);
  await page.getByRole('link', { name: 'Моите проекти' }).click();
  await page.getByText(title, { exact: true }).click();
  await expect(page.locator('#heading')).toHaveValue('Изберете продукт');
  for (const ratio of ['16:9', '9:16']) {
    if (ratio === '9:16') {
      await page.getByRole('button', { name: ratio }).click();
      await page.getByRole('button', { name: 'Запази', exact: true }).click();
      await expect(page.getByText('Запазено · Версия 2')).toBeVisible();
    }
    await page.getByRole('button', { name: 'Експорт' }).click();
    const modal = page.getByRole('dialog');
    for (const lang of ['Български', 'English']) {
      await modal.getByRole('button', { name: lang }).click();
      for (const kind of ['MP4', 'SRT']) {
        const next = page.waitForEvent('download', { timeout: 35000 });
        await modal.getByRole('button', { name: 'Свали ' + kind }).click();
        const download = await next;
        const path =
          'test-results/' +
          (lang === 'English' ? 'en' : 'bg') +
          '-' +
          ratio.replace(':', 'x') +
          '.' +
          kind.toLowerCase();
        await download.saveAs(path);
        const bytes = await readFile(path);
        if (kind === 'MP4') expect(bytes.toString('ascii', 4, 8)).toBe('ftyp');
        else expect(bytes.toString()).toContain(lang === 'English' ? 'Browse' : 'Разгледайте');
      }
    }
    await modal.getByRole('button', { name: 'Затвори' }).click();
  }
  await page.getByRole('link', { name: 'Моите проекти' }).click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Изход' }).click();
  await expect(page.getByLabel('Код за достъп')).toBeVisible();
  expect((await page.request.get('/api/v1/projects')).status()).toBe(401);
  expect(errors).toEqual([]);
});

test('runs the complete offline order exercise and verifies four pairs of returned files', async ({
  page,
}) => {
  test.setTimeout(520000);
  const code = process.env['STUDIO_TEST_CODE'];
  if (!code) throw Error('Missing local code.');
  await page.goto('/produce');
  await page.getByLabel('Код за достъп').fill(code);
  await page.getByRole('button', { name: 'Влез в студиото' }).click();
  await page.getByRole('button', { name: 'Тестов магазин', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Запиши и озвучи' })).toBeDisabled();
  await page.getByRole('button', { name: 'Симулация', exact: true }).click();
  const response = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().endsWith('/order-demo/runs')
  );
  await page.getByRole('button', { name: 'Създай пробни видеа' }).click();
  const receipt = await (await response).json();
  expect(receipt.mode).toBe('demo');
  const video = page.locator('video');
  await expect(video).toHaveAttribute('src', new RegExp(receipt.id), { timeout: 480000 });
  for (const lang of ['BG', 'EN']) {
    for (const ratio of ['16:9', '9:16']) {
      await page.getByRole('button', { name: lang + ' ' + ratio, exact: true }).click();
      for (const kind of ['MP4', 'SRT']) {
        const next = page.waitForEvent('download');
        await page.getByRole('link', { name: 'Свали ' + kind }).click();
        const file = await next;
        expect(file.suggestedFilename()).toContain(lang.toLowerCase() + '-' + ratio.replace(':', 'x'));
        const bytes = await readFile(await file.path());
        if (kind === 'MP4') expect(bytes.toString('ascii', 4, 8)).toBe('ftyp');
        else expect(bytes.toString()).toContain(lang === 'BG' ? 'клиента' : 'customer');
      }
    }
  }
  await page.reload();
  await expect(video).toHaveAttribute('src', new RegExp(receipt.id));
  await page.getByRole('button', { name: 'Изход' }).click();
  await expect(page.getByLabel('Код за достъп')).toBeVisible();
  expect(
    (await page.request.get('/api/v1/order-demo/runs/' + receipt.id + '/files/bg-16x9/mp4')).status()
  ).toBe(401);
});

test('admin product settings reach the real plan and survive reload without provider calls', async ({ page }) => {
  const code = process.env['STUDIO_TEST_CODE'];
  if (!code) throw Error('A disposable local sign-in code is required.');
  await page.goto('/admin/integrations');
  await page.getByLabel('Код за достъп').fill(code);
  await page.getByRole('button', { name: 'Влез в студиото' }).click();
  await page.getByLabel('Номер на продукта').fill('742');
  await page.getByRole('button', { name: 'Запази магазина' }).click();
  await expect(page.getByText('Продуктът е запазен.', { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Номер на продукта')).toHaveValue('742');
  await page.getByRole('main').getByLabel('Потвърждавам, че реалните').check();
  await page.getByRole('button', { name: 'Запази магазина' }).click();
  await expect(page.getByLabel('Имейл на продавача')).toBeVisible();
  await page.locator('.projectbar').getByRole('link', { name: 'Създай видео' }).click();
  await page.getByRole('button', { name: 'Тестов магазин' }).click();
  await expect(page.getByText('продукт №742', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: 'Настрой интеграциите' }).click();
  await page.getByRole('button', { name: 'Премахни CakeShop' }).click();
  await page.getByRole('button', { name: 'Да, премахни' }).click();
  await expect(page.getByText('Връзката е премахната от Studio.')).toBeVisible();
  await page.getByRole('button', { name: 'Изход' }).click();
  await expect(page.getByLabel('Код за достъп')).toBeVisible();
});
