import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const candidateId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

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

test('public company page shows its logo, verified profile, and open jobs', async ({
  page,
}) => {
  await page.goto('/en/companies/acme-studio');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Acme Studio' }),
  ).toBeVisible();
  await expect(page.getByText('Verified employer', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Frontend Engineer' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Frontend Engineer/ }),
  ).toHaveAttribute('href', '/en/jobs/frontend-engineer-1');

  const logo = page.locator('img[src*="/profiles/companies/logo/"]');
  await expect(logo).toBeVisible();
  await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expectAccessible(page);
});

test('public job detail renders employment terms, employer link, and description', async ({
  page,
}) => {
  await page.goto('/en/jobs/frontend-engineer-1');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Frontend Engineer' }),
  ).toBeVisible();
  await expect(
    page.locator('#job-overview').getByText('Full time', { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator('#job-overview').getByText(/25,000,000/),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Requirements' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: /View employer profile/ }),
  ).toHaveAttribute('href', '/en/companies/acme-studio');
  await expectAccessible(page);
});

test('job detail restores a saved bookmark and lets the user remove it', async ({
  page,
}) => {
  const methods: string[] = [];
  await page.route('**/api/backend/jobs/frontend-engineer-1/save', async (route) => {
    methods.push(route.request().method());
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: { data: { saved: true } } });
      return;
    }
    await route.fulfill({ json: { data: { removed: true } } });
  });

  await page.goto('/en/jobs/frontend-engineer-1');
  const bookmark = page.getByRole('button', { name: 'Saved', exact: true });
  await expect(bookmark).toBeEnabled();
  await expect(bookmark).toHaveAttribute('aria-pressed', 'true');
  await bookmark.click();
  await expect(page.getByRole('button', { name: 'Save job', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  expect(methods.filter((method) => method === 'GET').length).toBeGreaterThan(0);
  expect(methods.at(-1)).toBe('DELETE');
});

test('employment application requires 10 non-space characters and submits trimmed text', async ({
  page,
}) => {
  let submittedPayload: unknown;
  await page.route(
    '**/api/backend/jobs/frontend-engineer-1/applications',
    async (route) => {
      submittedPayload = route.request().postDataJSON();
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ data: { id: 'application-1' } }),
      });
    },
  );

  await page.goto('/en/jobs/frontend-engineer-1');
  await page.getByRole('button', { name: 'Apply' }).click();

  await page.getByLabel('Location').click();
  await page.getByRole('option', { name: 'Hà Nội', exact: true }).click();
  const coverLetter = page.getByLabel('Introduction');
  await expect(coverLetter).toHaveAttribute('minlength', '10');
  await expect(coverLetter).toHaveAttribute('maxlength', '5000');

  await coverLetter.fill(' '.repeat(10));
  await page.getByRole('button', { name: 'Apply' }).last().click();
  await expect(
    page.getByText('Enter at least 10 non-space characters in your application.'),
  ).toBeVisible();
  expect(submittedPayload).toBeUndefined();

  await coverLetter.fill('  1234567890  ');
  await page.getByRole('button', { name: 'Apply' }).last().click();
  await expect(page.getByText('Application submitted successfully.')).toBeVisible();
  expect(submittedPayload).toEqual({ coverLetter: '1234567890', desiredLocation: 'Hà Nội' });
});

test('freelance proposal form matches API cover-letter and bid constraints', async ({ page }) => {
  let submittedPayload: unknown;
  await page.route('**/api/backend/jobs/freelance-project-1/proposals', async (route) => {
    submittedPayload = route.request().postDataJSON();
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ data: { id: 'proposal-1' } }),
    });
  });

  await page.goto('/en/jobs/freelance-project-1');
  await page.getByRole('button', { name: 'Send proposal' }).click();

  const coverLetter = page.getByLabel('Introduction');
  const bidAmount = page.getByLabel('Your proposed rate (USD)');
  await expect(coverLetter).toHaveAttribute('minlength', '30');
  await expect(coverLetter).toHaveAttribute('maxlength', '5000');
  await expect(bidAmount).toHaveAttribute('min', '1');
  await expect(bidAmount).toHaveAttribute('max', '1000000');
  await expect(bidAmount).toHaveAttribute('step', '0.01');

  await bidAmount.fill('100.25');
  await coverLetter.fill(' '.repeat(30));
  await page.getByRole('button', { name: 'Send proposal' }).last().click();
  await expect(page.getByText('Use at least 30 non-space characters in your proposal.')).toBeVisible();
  expect(submittedPayload).toBeUndefined();

  await coverLetter.fill('  This proposal describes a complete accessible dashboard redesign.  ');
  await page.getByRole('button', { name: 'Send proposal' }).last().click();

  await expect(page.getByText('Proposal submitted successfully.')).toBeVisible();
  expect(submittedPayload).toEqual({
    coverLetter: 'This proposal describes a complete accessible dashboard redesign.',
    bidAmount: 100.25,
  });
});

test('job report form rejects a whitespace-only reason before API submission', async ({ page }) => {
  let reportSubmitted = false;
  await page.route('**/api/backend/reports', async (route) => {
    reportSubmitted = true;
    await route.fulfill({ json: { data: { id: 'report-1' } } });
  });

  await page.goto('/en/jobs/frontend-engineer-1');
  await page.getByRole('button', { name: 'Apply' }).click();
  await page.getByRole('button', { name: 'Report job' }).click();
  await page.getByLabel('Reason for reporting').fill('   ');
  await page.getByRole('button', { name: 'Submit report' }).click();

  await expect(page.getByText('Enter at least 3 non-space characters.')).toBeVisible();
  expect(reportSubmitted).toBe(false);
});

test('public job detail omits unsafe employer website URLs from links and structured data', async ({
  page,
}) => {
  await page.goto('/en/jobs/unsafe-website');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Frontend Engineer' }),
  ).toBeVisible();
  await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
  const structuredData = await page
    .locator('script[type="application/ld+json"]')
    .textContent();
  expect(JSON.parse(structuredData ?? '{}').hiringOrganization).not.toHaveProperty(
    'sameAs',
  );
});

test('public candidate page renders career history, portfolio, and visible reviews', async ({
  page,
}) => {
  await page.goto(`/en/candidates/${candidateId}`);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Taylor Nguyen' }),
  ).toBeVisible();
  await expect(page.getByText('Senior frontend developer')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Accessible Design System' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: /View work/ }),
  ).toHaveAttribute(
    'href',
    'https://portfolio.example.test/design-system',
  );
  await expect(page.getByText('Clear communication and excellent delivery.')).toBeVisible();
  await expectAccessible(page);
});

test('missing company profile uses a noindex not-found state', async ({ page }) => {
  await page.goto('/en/companies/missing-company');
  await expect(
    page.getByRole('heading', { name: 'We could not find this page' }),
  ).toBeVisible();
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute(
    'content',
    'noindex',
  );
});
