import { expect, test, type Page } from '@playwright/test';

const candidateProfile = (location: string) => ({
  id: 'candidate-test',
  email: 'candidate@example.com',
  displayName: 'Candidate Test',
  activeMode: 'CANDIDATE',
  freelancer: {
    headline: 'Software engineer',
    bio: '',
    location,
    hourlyRate: null,
    skills: [],
    resumes: [],
  },
  client: null,
});

const employerProfile = (location: string) => ({
  id: 'employer-test',
  email: 'employer@example.com',
  displayName: 'Employer Test',
  activeMode: 'CLIENT',
  freelancer: null,
  client: {
    id: 'client-test',
    companyName: 'Tìm Việc Làm Test Co.',
    description: 'A test employer profile.',
    location,
    website: null,
    logoUrl: null,
  },
});

async function mockCandidateDashboard(page: Page, location: string) {
  await page.route('**/api/auth/get-session**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: 'null',
    }),
  );
  await page.route('**/api/backend/profiles/me', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ data: candidateProfile(location) }),
    }),
  );
  await page.route('**/api/backend/ai/consent', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ data: null }),
    }),
  );
}

async function mockEmployerDashboard(page: Page, location: string) {
  await page.route('**/api/auth/get-session**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: 'null',
    }),
  );
  await page.route('**/api/backend/profiles/me', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ data: employerProfile(location) }),
    }),
  );
  await page.route('**/api/backend/ai/consent', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ data: null }),
    }),
  );
  await page.route('**/api/backend/jobs/mine**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ data: [] }),
    }),
  );
}

test('candidate profile restores, changes, and saves a complete three-level address', async ({
  page,
}) => {
  let savedProfile: { location?: string } | undefined;
  await mockCandidateDashboard(
    page,
    'Phường Bến Nghé, Quận 1, Thành phố Hồ Chí Minh',
  );
  await page.route('**/api/backend/profiles/freelancer', async (route) => {
    savedProfile = route.request().postDataJSON() as { location?: string };
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ data: {} }),
    });
  });

  await page.goto('/vi/dashboard?tab=profile');
  const province = page.getByRole('combobox', { name: 'Tỉnh / thành phố' });
  const district = page.getByRole('combobox', { name: 'Quận / huyện' });
  const ward = page.getByRole('combobox', { name: 'Phường / xã' });
  await expect(province).toContainText('Thành phố Hồ Chí Minh');
  await expect(district).toContainText('Quận 1');
  await expect(ward).toContainText('Phường Bến Nghé');

  await province.click();
  await page.getByRole('option', { name: 'Thành phố Hà Nội', exact: true }).click();
  await expect(district).toBeEnabled();
  await expect(ward).toBeDisabled();

  await district.click();
  await page.getByRole('option', { name: 'Quận Ba Đình', exact: true }).click();
  await expect(ward).toBeEnabled();
  await ward.click();
  await page.getByRole('option', { name: 'Phường Phúc Xá', exact: true }).click();

  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.getByText('Đã lưu hồ sơ.')).toBeVisible();
  expect(savedProfile?.location).toBe(
    'Phường Phúc Xá, Quận Ba Đình, Thành phố Hà Nội',
  );
});

test('candidate can keep a custom location and switch back to the Vietnam picker', async ({
  page,
}) => {
  await mockCandidateDashboard(page, 'Singapore');
  await page.goto('/vi/dashboard?tab=profile');

  const manualLocation = page.getByRole('textbox', { name: 'Địa điểm' });
  await expect(manualLocation).toHaveValue('Singapore');
  await manualLocation.fill('Singapore · Central');
  await page.getByRole('button', { name: 'Chọn địa chỉ tại Việt Nam' }).click();

  await expect(
    page.getByRole('combobox', { name: 'Tỉnh / thành phố' }),
  ).toBeVisible();
  await expect(manualLocation).toHaveCount(0);
});

test('company profile and job creation both submit the selected address', async ({
  page,
}) => {
  let savedCompany: { location?: string } | undefined;
  let savedJob: { location?: string } | undefined;
  await mockEmployerDashboard(page, '');
  await page.route('**/api/backend/profiles/client', async (route) => {
    savedCompany = route.request().postDataJSON() as { location?: string };
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ data: {} }),
    });
  });
  await page.route('**/api/backend/jobs', async (route) => {
    const payload = route.request().postDataJSON() as { location?: string };
    savedJob = payload;
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          ...payload,
          id: 'job-test',
          title: 'Test opportunity',
          description: 'A complete test description for this opportunity.',
          status: 'DRAFT',
          category: 'EMPLOYMENT',
          type: 'FIXED',
          currency: 'VND',
          isRemote: false,
          skills: [],
          client: { companyName: 'Tìm Việc Làm Test Co.' },
          createdAt: new Date().toISOString(),
        },
      }),
    });
  });

  await page.goto('/vi/dashboard?tab=company');
  await page.getByRole('combobox', { name: 'Tỉnh / thành phố' }).click();
  await page.getByRole('option', { name: 'Thành phố Hà Nội', exact: true }).click();
  await page.getByRole('combobox', { name: 'Quận / huyện' }).click();
  await page.getByRole('option', { name: 'Quận Ba Đình', exact: true }).click();
  await page.getByRole('combobox', { name: 'Phường / xã' }).click();
  await page.getByRole('option', { name: 'Phường Phúc Xá', exact: true }).click();
  await page.getByRole('button', { name: 'Lưu hồ sơ doanh nghiệp' }).click();
  await expect(page.getByText('Đã lưu hồ sơ doanh nghiệp.')).toBeVisible();
  expect(savedCompany?.location).toBe(
    'Phường Phúc Xá, Quận Ba Đình, Thành phố Hà Nội',
  );

  await page.goto('/vi/dashboard?tab=jobs&create=job');
  const title = page.locator('#employer-job-title');
  const description = page.locator('#employer-job-description');
  await expect(title).toBeVisible();
  await title.fill('Frontend engineer');
  await description.fill(
    'Build and maintain accessible interfaces with a collaborative product team.',
  );
  await page.getByRole('combobox', { name: 'Tỉnh / thành phố' }).click();
  await page.getByRole('option', { name: 'Thành phố Hà Nội', exact: true }).click();
  await page.getByRole('combobox', { name: 'Quận / huyện' }).click();
  await page.getByRole('option', { name: 'Quận Ba Đình', exact: true }).click();
  await page.getByRole('combobox', { name: 'Phường / xã' }).click();
  await page.getByRole('option', { name: 'Phường Phúc Xá', exact: true }).click();
  await page.getByRole('button', { name: 'Lưu bản nháp' }).click();
  await expect(page.getByText('Đã lưu bản nháp.')).toBeVisible();
  expect(savedJob?.location).toBe(
    'Phường Phúc Xá, Quận Ba Đình, Thành phố Hà Nội',
  );
});

test('employer can upload a company logo and see it in the profile preview', async ({
  page,
}) => {
  const logoUrl = 'https://assets.test/company-logo.png';
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+nm2kAAAAASUVORK5CYII=',
    'base64',
  );
  let contentType = '';
  let requestContainsFileName = false;
  await mockEmployerDashboard(page, 'Thành phố Hà Nội');
  await page.route('**/api/backend/profiles/client/logo', async (route) => {
    const request = route.request();
    contentType = request.headers()['content-type'] ?? '';
    requestContainsFileName = Boolean(
      request.postDataBuffer()?.includes(Buffer.from('company-logo.png')),
    );
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ data: { logoUrl } }),
    });
  });
  await page.route(logoUrl, (route) =>
    route.fulfill({ contentType: 'image/png', body: png }),
  );

  await page.goto('/vi/dashboard?tab=company');
  await page.getByLabel('Logo công ty').setInputFiles({
    name: 'company-logo.png',
    mimeType: 'image/png',
    buffer: png,
  });

  await expect(page.getByText('Đã tải logo công ty lên.')).toBeVisible();
  const preview = page.getByRole('img', { name: 'Tìm Việc Làm Test Co.' });
  await expect(preview).toHaveAttribute('src', logoUrl);
  expect(contentType).toContain('multipart/form-data');
  expect(requestContainsFileName).toBe(true);
});

test('failed address-data request has a working retry and manual fallback', async ({
  page,
}) => {
  let requestCount = 0;
  await mockCandidateDashboard(page, '');
  await page.route('**/data/vietnam-provinces.json', async (route) => {
    requestCount += 1;
    if (requestCount === 1) {
      await route.fulfill({ status: 503, body: 'unavailable' });
      return;
    }
    await route.continue();
  });

  await page.goto('/vi/dashboard?tab=profile');
  await expect(
    page.getByText('Không tải được danh sách. Hãy nhập địa điểm thủ công.'),
  ).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Địa điểm' })).toBeVisible();
  await page.getByRole('button', { name: 'Thử tải lại danh sách địa chỉ' }).click();
  await expect(
    page.getByRole('combobox', { name: 'Tỉnh / thành phố' }),
  ).toBeVisible();
  expect(requestCount).toBe(2);
});
