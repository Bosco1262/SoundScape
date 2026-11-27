import { expect, test, type Page } from '@playwright/test';

async function loginThroughHeader(page: Page, name: string, admin = false) {
  const loginButton = page.getByRole('button', { name: '登录' });
  if (await loginButton.isVisible().catch(() => false)) await loginButton.click();
  await page.getByRole('button', { name: '演示登录', exact: true }).click();
  await page.getByRole('textbox', { name: '显示名称' }).fill(name);
  if (admin) await page.getByRole('checkbox', { name: /以管理员身份体验/ }).check();
  await page.getByRole('button', { name: '进入演示环境' }).click();
  await expect(page.getByRole('button', { name: '退出登录' })).toBeVisible();
}

async function openRegionList(page: Page) {
  if ((page.viewportSize()?.width ?? 0) >= 1024) return;
  const toggle = page.getByRole('button', { name: '区域', exact: true });
  await expect(toggle).toBeVisible();
  await toggle.click();
}

test('guest explores both markets and never sees stale cross-market details', async ({ page }) => {
  await page.goto('/');
  await openRegionList(page);
  await expect(page.getByRole('heading', { name: '附近正在播放' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Central Park · Night Loop New York/ })).toBeVisible();
  await page.getByRole('button', { name: '中国大陆' }).click();
  await openRegionList(page);
  const westLake = page.getByRole('button', { name: /西湖 · 湖滨步道 杭州/ });
  await expect(westLake).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Central Park · Night Loop' })).toHaveCount(0);
  await westLake.click();
  await expect(page.getByRole('heading', { name: '西湖 · 湖滨步道' })).toBeVisible();
  const currentLabel = (page.viewportSize()?.width ?? 0) >= 1024 ? page.getByText('当前胜出').first() : page.getByText('当前胜出').nth(1);
  await expect(currentLabel).toBeVisible();
});

test('logged-in listener can select one candidate in a region', async ({ page }) => {
  await page.goto('/region/central-park');
  await loginThroughHeader(page, `单选验收者${Date.now() % 10000}`);
  await page.getByRole('button', { name: '支持Glasshouse Morning' }).click();
  await expect(page.getByRole('button', { name: '撤销对Glasshouse Morning的支持' })).toBeVisible();
  await page.getByRole('button', { name: '支持Hudson Afterglow' }).click();
  await expect(page.getByRole('button', { name: '撤销对Hudson Afterglow的支持' })).toBeVisible();
  await expect(page.getByRole('button', { name: '撤销对Glasshouse Morning的支持' })).toHaveCount(0);
});

test('manual coordinates create a reviewed community region', async ({ page }) => {
  await page.goto('/');
  await loginThroughHeader(page, `区域验收者${Date.now() % 10000}`);
  await page.goto('/create');
  const name = `键盘声景${Date.now() % 100000}`;
  await page.getByRole('textbox', { name: '区域名称' }).fill(name);
  await page.getByText('键盘坐标辅助输入').click();
  await page.getByRole('textbox', { name: 'WGS84 坐标，每行一个顶点' }).fill('120.155,30.274\n120.162,30.276\n120.161,30.269');
  await page.getByRole('button', { name: '应用坐标' }).click();
  await expect(page.getByText('当前 3 个顶点')).toBeVisible();
  await page.getByRole('button', { name: '发布声景区域' }).click();
  await expect(page).toHaveURL(/\/region\//);
  await expect(page.getByRole('heading', { name })).toBeVisible();
});

test('admin reviews provider preflight after protected login', async ({ page }) => {
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: '管理后台需要管理员权限' })).toBeVisible();
  await page.getByRole('button', { name: '管理员演示登录' }).click();
  await page.getByRole('button', { name: '演示登录', exact: true }).click();
  await page.getByRole('textbox', { name: '显示名称' }).fill(`管理员${Date.now() % 10000}`);
  await page.getByRole('checkbox', { name: /以管理员身份体验/ }).check();
  await page.getByRole('button', { name: '进入演示环境' }).click();
  await expect(page.getByRole('heading', { name: 'SoundScape 控制台' })).toBeVisible();
  await page.getByRole('button', { name: '服务商' }).click();
  const mock = page.getByRole('article').filter({ hasText: 'Mock Continuation' });
  await mock.getByRole('button', { name: '预检' }).click();
  await expect(mock.getByText('允许切换')).toBeVisible();
  await expect(mock.getByText('曲目映射 100%')).toBeVisible();
});

test('local email account can register, logout and sign in again', async ({ page }) => {
  const stamp = Date.now();
  const email = `listener-${stamp}@example.test`;
  const password = 'soundscape-local-2026';
  await page.goto('/');
  await page.getByRole('button', { name: '登录' }).click();
  await page.getByRole('button', { name: '注册' }).click();
  await page.getByRole('textbox', { name: '显示名称' }).fill(`邮箱听众${stamp % 10000}`);
  await page.getByRole('textbox', { name: '邮箱' }).fill(email);
  await page.getByLabel('密码').fill(password);
  await page.getByRole('button', { name: '创建账号并进入' }).click();
  await expect(page.getByRole('button', { name: '退出登录' })).toBeVisible();
  await page.getByRole('button', { name: '退出登录' }).click();
  await page.getByRole('button', { name: '登录' }).click();
  await page.getByRole('textbox', { name: '邮箱' }).fill(email);
  await page.getByLabel('密码').fill(password);
  await page.getByRole('button', { name: '登录 SoundScape' }).click();
  await expect(page.getByRole('button', { name: '退出登录' })).toBeVisible();
});

test('privacy page exposes no discovery or playback history', async ({ page }) => {
  await page.goto('/');
  await loginThroughHeader(page, `隐私验收者${Date.now() % 10000}`);
  await page.goto('/profile');
  await expect(page.getByText('无位置历史')).toBeVisible();
  await expect(page.getByText('当前贡献')).toBeVisible();
  await expect(page.getByRole('heading', { name: '发现历史' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '播放历史' })).toHaveCount(0);
});
