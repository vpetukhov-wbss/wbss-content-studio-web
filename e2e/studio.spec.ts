import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const id = '00000000-1111-2222-3333-444444444444';
  await page.route('**/api/v1/session', (r) =>
    r.fulfill({
      json: {
        workspaceId: id,
        workspaces: [{ id, name: 'Sample' }],
        csrf: 'fixture',
        provider: 'local',
        canEdit: true,
      },
    })
  );
  await page.route('**/health/ready', (r) => r.fulfill({ json: { status: 'ready' } }));
});
test('default example renders localized cards, fonts, keyboard and icons', async ({ page }) => {
  await page.goto('/studio/start');
  const label = page.getByLabel('Име на проекта');
  await expect(label).toHaveValue('Как да направите поръчка');
  await label.focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Запази', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('#heading')).toHaveValue('Pick a product');
  await expect(page.locator('.play svg')).toBeVisible();
  expect(
    await page.evaluate(async () => {
      await document.fonts.ready;
      return document.fonts.check('700 18px "Open Sans"', 'Пример');
    })
  ).toBe(true);
  await expect(page.locator('.languages [aria-pressed=true]')).toHaveCSS('color', 'rgb(39, 75, 219)');
  await page.getByText('Дизайн', { exact: true }).click();
  await page.getByText('Мента', { exact: true }).click();
  await expect(page.getByText('Мента', { exact: true })).toHaveAttribute('aria-pressed', 'true');
});
test('narrow deep link, navigation and empty library', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/v1/projects', (r) => r.fulfill({ json: [] }));
  await page.goto('/studio/peach');
  await expect(page.getByRole('button', { name: '9:16' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Навигация' }).click();
  const link = page.getByRole('link', { name: 'Моите проекти' });
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Тук ще се появят вашите видеопроекти')).toBeVisible();
  await page.getByText('Разгледай шаблоните').click();
  await expect(page.locator('.project-tile')).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test('failure and retry never invent projects', async ({ page }) => {
  await page.route('**/api/v1/projects', (r) => r.fulfill({ status: 403 }));
  await page.goto('/projects');
  await expect(page.getByRole('alert')).toBeVisible();
  await page.route('**/api/v1/projects', (r) => r.fulfill({ json: [] }));
  await page.getByText('Опитай отново').click();
  await expect(page.getByText('Тук ще се появят вашите видеопроекти')).toBeVisible();
});
test('editing and conflict preserve the exact unsaved text', async ({ page }) => {
  await page.route('**/api/v1/projects/*', (r) => r.fulfill({ status: 409 }));
  await page.goto('/studio/start');
  await page.locator('#heading').fill('Ново заглавие');
  await page.getByRole('button', { name: 'Запази', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('по-нова версия');
  await expect(page.locator('#heading')).toHaveValue('Ново заглавие');
  await page.getByRole('button', { name: 'Дублирай сцената' }).click();
  await expect(page.locator('.tile')).toHaveCount(5);
  await page.getByRole('button', { name: 'Премести надясно' }).click();
  await expect(page.locator('.tile').nth(2)).toHaveAttribute('aria-pressed', 'true');
});

test('sign-in accepts the full local line and does not expose it in navigation', async ({ page }) => {
  const id = '00000000-1111-2222-3333-444444444444';
  let active = false;
  await page.route('**/api/v1/session', (r) =>
    r.fulfill({
      json: {
        provider: 'local',
        csrf: 'sample',
        workspaceId: active ? id : null,
        workspaces: active ? [{ id, name: 'Sample' }] : [],
        canEdit: active,
      },
    })
  );
  await page.route('**/api/v1/session/local', async (r) => {
    const req = r.request();
    expect(req.headers()['x-studio-csrf']).toBe('sample');
    expect(req.postDataJSON()).toEqual({ code: 'synthetic' });
    active = true;
    await r.fulfill({ status: 204 });
  });
  await page.goto('/studio/start');
  const login = page.getByRole('button', { name: 'Влез в студиото' });
  await expect(login).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/nb-theme-default/);
  await page.getByLabel('Код за достъп').fill('Studio__LocalKey=synthetic');
  await login.click();
  await expect(page.getByLabel('Име на проекта')).toBeVisible();
  expect(page.url()).not.toContain('synthetic');
});

test('reviewing a runner archive keeps English separate and the saved review after rejection', async ({
  page,
}) => {
  let saved = false;
  const entry = {
    id: '11111111-2222-3333-4444-555555555555',
    title: 'Пример',
    scenarioId: 'TEST-01',
    createdAt: '2026-01-01',
  };
  const data = {
    ...entry,
    timingLanguage: 'bg',
    durationMs: 5000,
    actionCount: 3,
    cutMs: 200,
    narration: [
      { id: 'L1', text: 'Здравейте', startMs: 800, endMs: 2800, lateMs: 120, manualCaptionIds: ['C1'] },
    ],
    captions: [{ id: 'C1', text: 'Екран', startMs: 700, endMs: 2700 }],
    englishNarration: ['Hello'],
    spokenSrt: '1\n00:00:00,800 --> 00:00:02,800\nЗдравейте\n',
    screenSrt: '1\n00:00:00,700 --> 00:00:02,700\nЕкран\n',
  };
  await page.route('**/api/v1/reviews', async (r) => {
    if (r.request().method() === 'GET') return r.fulfill({ json: saved ? [entry] : [] });
    expect(r.request().headers()['content-type']).toBe('application/zip');
    expect(r.request().headers()['x-studio-csrf']).toBe('fixture');
    if (saved) return r.fulfill({ status: 422 });
    saved = true;
    await r.fulfill({ json: { id: entry.id, data } });
  });
  await page.route('**/api/v1/reviews/' + entry.id, (r) => r.fulfill({ json: { id: entry.id, data } }));
  await page.goto('/reviews');
  await expect(page.getByText('Преглед на запис', { exact: true })).toBeVisible();
  const upload = () =>
    page.getByLabel('Архив на рънъра').setInputFiles({
      name: 'sample.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from('fixture'),
    });
  await upload();
  await expect(page.locator('.screen .voice')).toHaveText('Здравейте');
  await page.getByRole('button', { name: /0,12 сек/ }).click();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('ol[lang=en]')).toHaveText('Hello');
  await expect(page.getByText(/без потвърден запис/)).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Реплики · SRT' }).click();
  expect((await download).suggestedFilename()).toBe('TEST-01.spoken.bg.srt');
  await upload();
  await expect(page.getByRole('alert')).toContainText('непълен');
  await expect(page.locator('.intro h2')).toHaveText('Пример');
  await page.reload();
  await expect(page.locator('.intro h2')).toHaveText('Пример');
});

test('production requires configured services and a separate explicit confirmation', async ({
  page,
}) => {
  const plan = {
    plan: 'test-plan',
    scenario: 'ORDER-01',
    duration: 45,
    model: 'fixture',
    characters: 400,
    scenes: Array.from({ length: 5 }, (_, i) => ({
      bg: { title: 'Сцена ' + i, line: 'Реплика' },
      en: { title: 'Scene ' + i, line: 'A line' },
    })),
  };
  let missing = true;
  let isolated = false;
  let voice = 'voice_ok';
  let writes = 0;
  const results: { id: string; mode: string; state: string; active: boolean }[] = [];
  await page.route('**/api/v1/order-demo/plan', (r) =>
    r.fulfill({ json: { ...plan, blockers: missing ? ['stage', 'key'] : [] } })
  );
  await page.route('**/api/v1/order-demo/check', (r) => {
    expect(r.request().postDataJSON()).toEqual({ plan: plan.plan });
    expect(r.request().headers()['x-studio-csrf']).toBe('fixture');
    return r.fulfill({
      json: {
        plan: plan.plan,
        ready: isolated,
        shop: isolated ? 'stage_ok' : 'stage_marker',
        voice,
      },
    });
  });
  await page.route('**/api/v1/order-demo/runs', (r) => {
    if (r.request().method() === 'GET') return r.fulfill({ json: results });
    const req = r.request().postDataJSON();
    expect(req.mode).toBe('stage');
    expect(req.confirm).toBe(true);
    expect(req.maxCharacters).toBe(400);
    expect(req.plan).toBe(plan.plan);
    expect(r.request().headers()['x-studio-csrf']).toBe('fixture');
    writes++;
    results.push({ id: req.requestId, mode: 'stage', state: 'capturing', active: true });
    return r.fulfill({ json: results[0] });
  });
  await page.goto('/produce');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByText('Scene 2')).toBeVisible();
  await page.getByRole('button', { name: 'Тестов магазин', exact: true }).click();
  await expect(page.getByText(/Липсващи настройки/)).toBeVisible();
  const launch = page.getByRole('button', { name: 'Запиши и озвучи' });
  await expect(launch).toBeDisabled();
  missing = false;
  await page.getByRole('button', { name: 'Обнови' }).click();
  const confirmation = page.getByRole('checkbox');
  await expect(confirmation).toBeHidden();
  const check = page.getByRole('button', { name: 'Провери връзките' });
  await check.click();
  await expect(page.getByText(/Магазинът не потвърждава/)).toBeVisible();
  await expect(launch).toBeDisabled();
  await expect(confirmation).toBeHidden();
  isolated = true;
  voice = 'voice_denied';
  await check.click();
  await expect(page.getByText(/Проверете ключа и разрешението/)).toBeVisible();
  await expect(confirmation).toBeHidden();
  await expect(launch).toBeDisabled();
  voice = 'voice_ok';
  await check.click();
  await expect(confirmation).toBeVisible();
  await expect(launch).toBeDisabled();
  expect(writes).toBe(0);
  await confirmation.check();
  await launch.click();
  await expect(page.getByText('Запис на поръчката')).toBeVisible();
  expect(writes).toBe(1);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('an editor cannot open provider configuration directly', async ({ page }) => {
  let reads = 0;
  await page.route('**/api/v1/admin/**', (route) => {
    reads++;
    return route.fulfill({ status: 403 });
  });
  await page.goto('/admin/integrations');
  await expect(page.getByRole('alert')).toContainText('само за администратор');
  await expect(page.getByRole('link', { name: 'Интеграции' })).toHaveCount(0);
  await expect(page.locator('input[type=password]')).toHaveCount(0);
  expect(reads).toBe(0);
});

test('administrator validates voice choices, signs in with MFA and removes a connection', async ({ page }) => {
  const id = '00000000-1111-2222-3333-444444444444';
  await page.route('**/api/v1/session', (r) => r.fulfill({ json: {
    workspaceId: id, workspaces: [{ id, name: 'Sample' }], csrf: 'sample',
    provider: 'local', canEdit: true, canManageIntegrations: true,
  } }));
  const settings = {
    version: 'a', characters: 420,
    elevenLabs: { hasKey: false, bgVoice: '', enVoice: '', consent: false, characterLimit: 420, model: 'test' },
    cakeShop: { origins: ['https://test.shop.example'], origin: 'https://test.shop.example',
      productId: 7, isolated: true, hasSession: false },
  };
  const secret = 'fixture-key-for-browser';
  const actions: string[] = [];
  await page.route('**/api/v1/admin/integrations**', handler);
  await page.route('**/api/v1/admin/integrations/**', handler);
  async function handler(route: import('@playwright/test').Route) {
    const req = route.request();
    if (req.method() === 'GET') return route.fulfill({ json: settings });
    const data = req.postDataJSON();
    expect(data.version).toBe(settings.version);
    expect(req.headers()['x-studio-csrf']).toBe('sample');
    const action = req.url().split('/integrations/')[1];
    actions.push(action);
    if (action === 'elevenlabs/voices') {
      expect(data.apiKey).toBe(secret);
      return route.fulfill({ json: [{ id: 'testvoice', name: 'Narrator' }] });
    }
    if (action === 'elevenlabs') {
      expect(data).toMatchObject({ apiKey: secret, bgVoice: 'testvoice', enVoice: 'testvoice', consent: true });
      settings.version = 'b';
      Object.assign(settings.elevenLabs, { hasKey: true, consent: true, bgVoice: 'testvoice', enVoice: 'testvoice' });
    } else if (action === 'cakeshop/login') {
      if (!data.challengeId) {
        expect(data.password).toBe('demo password');
        return route.fulfill({ json: { challengeId: 'handle' } });
      }
      expect(data).toEqual({ version: 'b', challengeId: 'handle', code: '123456' });
      settings.version = 'c';
      settings.cakeShop.hasSession = true;
    } else if (action === 'elevenlabs/disconnect') {
      settings.version = 'd';
      settings.elevenLabs.hasKey = false;
    } else throw Error('Unexpected request');
    return route.fulfill({ json: settings });
  }
  await page.goto('/studio/start');
  await page.getByRole('link', { name: 'Интеграции' }).click();
  let status = 'stage_public';
  await page.route('**/api/v1/admin/integrations/cakeshop/check', (route) => {
    expect(route.request().postDataJSON()).toEqual({ version: 'a' });
    return route.fulfill({ json: { status } });
  });
  const check = page.getByRole('button', { name: 'Провери магазина' });
  const shop = page.getByRole('region', { name: 'CakeShop Commerce' });
  await check.click();
  await expect(shop.getByRole('status')).toContainText('Магазинът е достъпен');
  status = 'stage_api_marker';
  await check.click();
  await expect(shop.getByRole('status')).toContainText('API на магазина не потвърждава изолация');
  await expect(shop.getByRole('status')).toHaveClass(/error/);
  status = 'unknown';
  await check.click();
  await expect(shop.getByRole('status')).toContainText('Проверката на магазина не завърши');
  await page.getByLabel('API ключ').fill(secret);
  await page.getByRole('button', { name: 'Зареди гласовете' }).click();
  await expect(page.locator('datalist option')).toHaveCount(1);
  await page.getByLabel('Български глас').fill('testvoice');
  await page.getByLabel('Английски глас').fill('testvoice');
  await page.getByLabel('Имам право').check();
  await page.getByRole('button', { name: 'Провери и запази' }).click();
  await expect(page.getByText('Двата гласа са проверени и запазени.')).toBeVisible();
  await expect(page.getByLabel('API ключ')).toHaveValue('');
  await page.getByLabel('Имейл на продавача').fill('shop@example.test');
  await page.getByLabel('Парола за CakeShop').fill('demo password');
  await page.getByRole('button', { name: 'Влез в CakeShop' }).click();
  await page.getByLabel('Код от приложението').fill('123456');
  await page.getByRole('button', { name: 'Потвърди кода' }).click();
  await expect(page.getByText('Има сесия', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Български глас')).toHaveValue('testvoice');
  await expect(page.getByLabel('Парола за CakeShop')).toHaveValue('');
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(secret);
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.getByRole('button', { name: 'Премахни ElevenLabs' }).click();
  await page.getByRole('button', { name: 'Отказ' }).click();
  expect(actions).toHaveLength(4);
  await page.getByRole('button', { name: 'Премахни ElevenLabs' }).click();
  await page.getByRole('button', { name: 'Да, премахни' }).click();
  await expect(page.getByText('Без ключ', { exact: true })).toBeVisible();
  expect(actions).toEqual(['elevenlabs/voices', 'elevenlabs', 'cakeshop/login', 'cakeshop/login', 'elevenlabs/disconnect']);
});
