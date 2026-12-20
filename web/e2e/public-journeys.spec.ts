import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(({ id, impact, nodes }) => ({
      id,
      impact,
      elements: nodes.map((node) => node.target),
    })),
  ).toEqual([]);
}

test('home keyword search navigates to filtered results', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Job title, skill, or company' })
    .fill('engineer');
  await page
    .getByRole('main')
    .getByRole('button', { name: 'Find jobs' })
    .click();
  await expect(page).toHaveURL(/\/jobs\?q=engineer/);
  await expectAccessible(page);
});

test('home career matches prompt guests to sign in without requesting private recommendations', async ({
  page,
}) => {
  let recommendationRequests = 0;
  await page.route('**/api/auth/get-session**', (route) =>
    route.fulfill({ json: null }),
  );
  await page.route('**/api/backend/ai/jobs/recommendations**', async (route) => {
    recommendationRequests += 1;
    await route.fulfill({ json: { data: { items: [], source: 'system' } } });
  });

  await page.goto('/en');
  await expect(
    page.getByRole('heading', { name: 'Matched to your skills' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Sign in to see matches' }),
  ).toBeVisible();
  expect(recommendationRequests).toBe(0);
});

test('Vietnamese home localizes job matching and popular searches', async ({
  page,
}) => {
  await page.route('**/api/auth/get-session**', (route) =>
    route.fulfill({ json: null }),
  );
  await page.context().addCookies([
    { name: 'NEXT_LOCALE', value: 'vi', url: 'http://127.0.0.1:3101' },
  ]);

  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Việc làm khớp với kỹ năng' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Lập trình viên' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Thực tập' }).first()).toBeVisible();
  await expect(page.getByText('Developer', { exact: true })).toHaveCount(0);
});

test('home career matches load open jobs only after candidate profile and AI consent', async ({
  page,
}) => {
  let recommendationRequests = 0;
  const now = new Date().toISOString();
  await page.route('**/api/auth/get-session**', (route) =>
    route.fulfill({
      json: {
        session: {
          id: 'candidate-session',
          token: 'e2e-session-token',
          userId: 'candidate-user',
          expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          createdAt: now,
          updatedAt: now,
        },
        user: {
          id: 'candidate-user',
          name: 'Candidate',
          email: 'candidate@example.test',
          emailVerified: true,
          createdAt: now,
          updatedAt: now,
        },
      },
    }),
  );
  await page.route('**/api/backend/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({
        json: {
          data: {
            id: 'candidate-user',
            email: 'candidate@example.test',
            displayName: 'Candidate',
            activeMode: 'FREELANCER',
            freelancer: { id: 'candidate-profile' },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: { consented: true } } });
      return;
    }
    if (pathname === '/api/backend/ai/jobs/recommendations') {
      recommendationRequests += 1;
      await route.fulfill({
        json: {
          data: {
            items: [
              {
                job: {
                  id: 'recommended-job-1',
                  title: 'Backend Engineer',
                  client: { companyName: 'Acme Studio' },
                },
                score: 88,
                reason: 'Matches your backend experience and skills.',
                matchedSkills: ['TypeScript', 'PostgreSQL'],
              },
            ],
            source: 'deepseek',
            rationale: 'Profile skills and role relevance.',
          },
        },
      });
      return;
    }
    await route.fulfill({ status: 404, json: { error: { message: 'Not found.' } } });
  });

  await page.goto('/en');
  await expect(
    page.getByRole('heading', { name: 'Matched to your skills' }),
  ).toBeVisible();
  await expect(page.getByText('Backend Engineer', { exact: true })).toBeVisible();
  await expect(page.getByText('DeepSeek ranking')).toBeVisible();
  await expect(page.getByText('TypeScript')).toBeVisible();
  await expect(page.getByRole('link', { name: 'View job' })).toHaveAttribute(
    'href',
    '/en/jobs/recommended-job-1',
  );
  await expect.poll(() => recommendationRequests).toBe(1);
});

test('home career matches route employers to a valid workspace tab without requesting candidate suggestions', async ({
  page,
}) => {
  let recommendationRequests = 0;
  const now = new Date().toISOString();
  await page.route('**/api/auth/get-session**', (route) =>
    route.fulfill({
      json: {
        session: {
          id: 'workspace-session',
          token: 'e2e-session-token',
          userId: 'workspace-user',
          expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          createdAt: now,
          updatedAt: now,
        },
        user: {
          id: 'workspace-user',
          name: 'Workspace user',
          email: 'workspace@example.test',
          emailVerified: true,
          createdAt: now,
          updatedAt: now,
        },
      },
    }),
  );
  await page.route('**/api/backend/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({
        json: {
          data: {
            id: 'workspace-user',
            email: 'workspace@example.test',
            displayName: 'Workspace user',
            activeMode: 'CLIENT',
            client: { id: 'client-profile', companyName: 'Acme Studio' },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: { consented: false } } });
      return;
    }
    if (pathname === '/api/backend/ai/jobs/recommendations') {
      recommendationRequests += 1;
      await route.fulfill({ json: { data: { items: [], source: 'system' } } });
      return;
    }
    await route.fulfill({ status: 404, json: { error: { message: 'Not found.' } } });
  });

  await page.goto('/en');
  await expect(
    page.getByText('Switch to candidate mode in your workspace to see personalized matches.'),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open workspace' })).toHaveAttribute(
    'href',
    '/en/dashboard?tab=overview',
  );
  expect(recommendationRequests).toBe(0);
});

test('home career matches do not send candidate data before AI consent', async ({
  page,
}) => {
  let recommendationRequests = 0;
  const now = new Date().toISOString();
  await page.route('**/api/auth/get-session**', (route) =>
    route.fulfill({
      json: {
        session: {
          id: 'candidate-session',
          token: 'e2e-session-token',
          userId: 'candidate-user',
          expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          createdAt: now,
          updatedAt: now,
        },
        user: {
          id: 'candidate-user',
          name: 'Candidate',
          email: 'candidate@example.test',
          emailVerified: true,
          createdAt: now,
          updatedAt: now,
        },
      },
    }),
  );
  await page.route('**/api/backend/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({
        json: {
          data: {
            id: 'candidate-user',
            email: 'candidate@example.test',
            displayName: 'Candidate',
            activeMode: 'FREELANCER',
            freelancer: { id: 'candidate-profile' },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: { consented: false } } });
      return;
    }
    if (pathname === '/api/backend/ai/jobs/recommendations') {
      recommendationRequests += 1;
      await route.fulfill({ json: { data: { items: [], source: 'system' } } });
      return;
    }
    await route.fulfill({ status: 404, json: { error: { message: 'Not found.' } } });
  });

  await page.goto('/en');
  await expect(
    page.getByText('DeepSeek only processes your profile for these suggestions after you enable AI consent. You can revoke it at any time.'),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Review AI consent' })).toHaveAttribute(
    'href',
    '/en/dashboard?tab=ai',
  );
  expect(recommendationRequests).toBe(0);
});

test('home does not show false zero totals when the job summary is unavailable', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', {
      name: /current job listings are unavailable|danh sách việc làm hiện chưa khả dụng/i,
    }),
  ).toBeVisible();

  const english = new URL(page.url()).pathname.startsWith('/en');
  const labels = english
    ? {
        opportunities: 'opportunities listed',
        employers: 'employers represented',
        remote: 'remote opportunities',
      }
    : {
        opportunities: 'cơ hội đang hiển thị',
        employers: 'doanh nghiệp có tin đăng',
        remote: 'cơ hội làm từ xa',
      };
  const heroOpportunityCount = page
    .locator('p')
    .filter({ hasText: labels.opportunities });
  const aboutMetrics = page.locator('#about');
  await expect(heroOpportunityCount).toContainText('—');
  await expect(heroOpportunityCount).not.toContainText('0');
  await expect(
    aboutMetrics.getByText(labels.opportunities, { exact: true }).locator('..'),
  ).toContainText('—');
  await expect(
    aboutMetrics.getByText(labels.employers, { exact: true }).locator('..'),
  ).toContainText('—');
  await expect(
    aboutMetrics.getByText(labels.remote, { exact: true }).locator('..'),
  ).toContainText('—');
});

test('login dialog offers Google and email OTP without password or GitHub', async ({
  page,
}) => {
  await page.goto('/');
  const returnPath = `${new URL(page.url()).pathname}${new URL(page.url()).search}`;
  let exchangeRequests = 0;
  await page.route('**/api/auth/email-otp/send-verification-otp', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: true }),
    }),
  );
  await page.route('**/api/auth/sign-in/email-otp', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        token: 'test-better-auth-session',
        user: {
          id: 'candidate-user',
          email: 'candidate@example.com',
          name: 'Candidate',
          emailVerified: true,
        },
      }),
    }),
  );
  await page.route('**/api/auth/exchange', (route) => {
    exchangeRequests += 1;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: { signedIn: true } }),
    });
  });
  const mobileMenu = page.getByRole('button', { name: 'Open navigation' });
  if (await mobileMenu.isVisible()) await mobileMenu.click();
  await page
    .getByRole('button', { name: /log in|đăng nhập/i })
    .first()
    .click();
  await expect(
    page.getByRole('button', { name: /continue with google/i }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: /email me a sign-in code|gửi mã đăng nhập/i,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /continue with github/i }),
  ).toHaveCount(0);
  await expect(page.getByLabel(/password|mật khẩu/i)).toHaveCount(0);
  await page
    .getByRole('textbox', { name: /email address|địa chỉ email/i })
    .fill('candidate@example.com');
  await page
    .getByRole('button', { name: /email me a sign-in code|gửi mã đăng nhập/i })
    .click();
  await expect(
    page.getByRole('textbox', {
      name: /6-digit verification code|mã xác minh 6 chữ số/i,
    }),
  ).toBeVisible();
  const passwordLogin = await page.request.post('/api/auth/sign-in/email', {
    data: { email: 'candidate@example.com', password: 'not-enabled' },
  });
  const passwordReset = await page.request.post(
    '/api/auth/email-otp/request-password-reset',
    { data: { email: 'candidate@example.com' } },
  );
  expect(passwordLogin.status()).toBe(404);
  expect(passwordReset.status()).toBe(404);
  await page.getByLabel(/6-digit verification code/).fill('123456');
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await expect.poll(() => exchangeRequests).toBeGreaterThan(0);
  await expect.poll(
    () => `${new URL(page.url()).pathname}${new URL(page.url()).search}`,
  ).toBe(returnPath);
  await expectAccessible(page);
});

test('home meets the selected WCAG accessibility rules', async ({ page }) => {
  await page.goto('/');
  await expectAccessible(page);
});

test('local auth session endpoint works over an HTTP loopback origin', async ({
  page,
}) => {
  const response = await page.request.get('/api/auth/get-session');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/json');
  await response.json();
});

test('English locale is reachable and includes translated navigation', async ({
  page,
}) => {
  await page.goto('/en');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Find work',
  );
  await expect(
    page.getByRole('link', { name: 'Find jobs' }).first(),
  ).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/en$/,
  );
});

test('robots and sitemap expose public pages while excluding the dashboard', async ({
  page,
}) => {
  const robots = await page.request.get('/robots.txt');
  expect(robots.ok()).toBe(true);
  expect(await robots.text()).toContain('/dashboard');
  const sitemap = await page.request.get('/sitemap.xml');
  expect(sitemap.ok()).toBe(true);
  expect(await sitemap.text()).toContain('<urlset');
});
