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

test('admin cannot reopen a cancelled job that already has contract history', async ({
  page,
}) => {
  await page.route('**/api/auth/get-session**', (route) =>
    route.fulfill({ json: null }),
  );
  await page.route('**/api/backend/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({
        json: {
          data: {
            id: 'admin-user',
            email: 'admin@example.test',
            displayName: 'Admin',
            activeMode: 'CLIENT',
            isAdmin: true,
            client: {
              id: 'admin-client',
              companyName: 'Platform Admin',
              description: '',
              location: null,
              website: null,
            },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: null } });
      return;
    }
    if (pathname === '/api/backend/admin/overview') {
      await route.fulfill({
        json: {
          data: {
            totals: {
              users: 1,
              activeUsers: 1,
              openJobs: 0,
              draftJobs: 0,
              pausedJobs: 0,
              applications: 0,
              activeContracts: 0,
            },
            queues: {
              pendingReports: 0,
              pendingClientVerifications: 0,
              pendingOrganizationVerifications: 0,
              accountClosures: 0,
            },
            trends: [],
            recentActivity: [],
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/admin/jobs') {
      await route.fulfill({
        json: {
          data: {
            items: [
              {
                id: 'cancelled-with-contract',
                title: 'Cancelled contract-backed job',
                status: 'CANCELLED',
                category: 'FREELANCE',
                createdAt: '2026-12-01T00:00:00.000Z',
                _count: { applications: 0, proposals: 1, contracts: 1 },
              },
              {
                id: 'cancelled-without-contract',
                title: 'Cancelled unawarded job',
                status: 'CANCELLED',
                category: 'FREELANCE',
                createdAt: '2026-12-01T00:00:00.000Z',
                _count: { applications: 0, proposals: 1, contracts: 0 },
              },
            ],
            page: 1,
            limit: 10,
            total: 2,
            pages: 1,
          },
        },
      });
      return;
    }
    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/vi/dashboard?tab=admin');
  const adminNavigation = page.getByRole('navigation', {
    name: 'Quản trị Tìm Việc Làm',
  });
  await adminNavigation.getByRole('button', { name: 'Tin tuyển dụng' }).click();

  const contractBackedRow = page
    .getByRole('row')
    .filter({ hasText: 'Cancelled contract-backed job' });
  await expect(contractBackedRow).toBeVisible();
  await expect(
    contractBackedRow.getByRole('button', { name: 'Mở tin' }),
  ).toHaveCount(0);

  const unawardedRow = page
    .getByRole('row')
    .filter({ hasText: 'Cancelled unawarded job' });
  await expect(unawardedRow.getByRole('button', { name: 'Mở tin' })).toBeVisible();
});

test('AI career assistant is available on public pages and gates guests', async ({
  page,
}) => {
  await page.route('**/api/auth/get-session**', (route) =>
    route.fulfill({ json: null }),
  );
  await page.goto('/en/account-closing');

  const launcher = page.getByRole('button', { name: 'Ask Tìm Việc Làm' });
  await expect(launcher).toBeVisible();
  await launcher.click();

  await expect(page.getByRole('heading', { name: 'Sign in to get started' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible();
});

test('collapsed dashboard sidebar keeps the complete brand mark centered', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The mobile navigation uses a drawer instead of a collapsed rail.');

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
            freelancer: {
              id: 'candidate-profile',
              headline: 'Frontend developer',
              bio: '',
              location: null,
              hourlyRate: null,
              skills: [],
              resumes: [],
            },
          },
        },
      });
      return;
    }
    await route.fulfill({ status: 404, json: { error: { message: 'Not found.' } } });
  });

  await page.goto('/en/dashboard?tab=overview');
  const sidebarRoot = page.locator('[data-slot="sidebar"][data-collapsible]');
  const sidebar = page.locator('[data-slot="sidebar-container"] [data-sidebar="sidebar"]');
  const logoLink = sidebar.getByRole('link', { name: 'Tìm Việc Làm' });
  const mark = logoLink.locator('svg');

  await page.locator('[data-sidebar="trigger"]').click();
  await expect(sidebarRoot).toHaveAttribute('data-collapsible', 'icon');
  await expect(mark).toBeVisible();
  await expect(logoLink.getByText('Tìm Việc')).toBeHidden();

  const sidebarBox = await sidebar.boundingBox();
  const markBox = await mark.boundingBox();
  expect(sidebarBox).not.toBeNull();
  expect(markBox).not.toBeNull();
  expect(markBox!.x).toBeGreaterThanOrEqual(sidebarBox!.x);
  expect(markBox!.y).toBeGreaterThanOrEqual(sidebarBox!.y);
  expect(markBox!.x + markBox!.width).toBeLessThanOrEqual(sidebarBox!.x + sidebarBox!.width);
  expect(markBox!.y + markBox!.height).toBeLessThanOrEqual(sidebarBox!.y + sidebarBox!.height);
  expect(markBox!.width).toBe(32);
  expect(markBox!.height).toBe(32);
});

test('account closure confirmation explains what may be retained', async ({
  page,
}) => {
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
            freelancer: {
              id: 'freelancer-profile',
              headline: 'Frontend developer',
              bio: 'Builds accessible products.',
              location: null,
              hourlyRate: null,
              skills: [],
              resumes: [],
            },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: null } });
      return;
    }
    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/en/dashboard?tab=profile');
  await expect(page.getByText('Close account', { exact: true })).toBeVisible();
  await expect(
    page.getByText(/Some profile details and service-history records may be retained/),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Request account closure' }).click();
  const confirmation = page.getByRole('dialog');
  await expect(confirmation.getByRole('heading', { name: 'Close your account?' })).toBeVisible();
  await expect(confirmation).toContainText(
    'Some profile details and service-history records may be retained.',
  );
  await confirmation.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirmation).not.toBeVisible();
});

test('employer creates an employment draft with the API description limit', async ({
  page,
}) => {
  let createdPayload: Record<string, unknown> | undefined;
  await page.route('**/api/backend/**', async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({
        json: {
          data: {
            id: 'employer-user',
            email: 'employer@example.test',
            displayName: 'Employer',
            activeMode: 'CLIENT',
            client: {
              id: 'client-1',
              companyName: 'Tìm Việc Làm',
              description: '',
              location: null,
              website: null,
            },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: null } });
      return;
    }
    if (pathname === '/api/backend/jobs/mine') {
      await route.fulfill({ json: { data: [] } });
      return;
    }
    if (pathname === '/api/backend/jobs' && request.method() === 'POST') {
      createdPayload = request.postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        json: {
          data: {
            id: 'created-job-1',
            ...createdPayload,
            status: 'DRAFT',
            createdAt: new Date().toISOString(),
            skills: [],
          },
        },
      });
      return;
    }
    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/en/dashboard?tab=jobs&create=job');
  await expect(
    page.getByRole('dialog').getByRole('heading', {
      name: 'Create an opportunity',
    }),
  ).toBeVisible();
  const description = page.getByLabel('Description');
  await expect(description).toHaveAttribute('maxlength', '8000');
  await page.getByLabel('Job title').fill('     ');
  await description.fill(' '.repeat(35));
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(
    page.getByText(
      'Add a title of at least 5 characters and a description of at least 30 characters.',
      { exact: true },
    ),
  ).toBeVisible();
  expect(createdPayload).toBeUndefined();

  await page.getByLabel('Job title').fill('Frontend Engineer');
  await description.fill(
    'Build accessible products for hiring teams and candidates.',
  );
  await page.getByRole('button', { name: 'Save draft' }).click();

  await expect(page.getByText('Draft saved.')).toBeVisible();
  expect(createdPayload).toMatchObject({
    title: 'Frontend Engineer',
    description: 'Build accessible products for hiring teams and candidates.',
    category: 'EMPLOYMENT',
    employmentType: 'FULL_TIME',
    type: 'FIXED',
    currency: 'VND',
  });
});

test('AI job drafting fills the employer form without publishing automatically', async ({
  page,
}) => {
  let aiDraftPayload: Record<string, unknown> | undefined;
  let createdJob = false;
  await page.route('**/api/backend/**', async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({
        json: {
          data: {
            id: 'employer-user',
            email: 'employer@example.test',
            displayName: 'Employer',
            activeMode: 'CLIENT',
            client: { id: 'client-1', companyName: 'Example Co' },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: { consented: true } } });
      return;
    }
    if (pathname === '/api/backend/jobs/mine') {
      await route.fulfill({ json: { data: [] } });
      return;
    }
    if (pathname === '/api/backend/ai/job-drafts' && request.method() === 'POST') {
      aiDraftPayload = request.postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        json: {
          data: {
            title: 'Frontend Developer',
            description: 'Build accessible hiring products with a collaborative engineering team.',
            skills: ['React', 'TypeScript'],
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/jobs' && request.method() === 'POST') {
      createdJob = true;
      await route.fulfill({ json: { data: { id: 'job-1' } } });
      return;
    }
    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/en/dashboard?tab=jobs&create=job');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Draft with AI' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Draft with AI' }).click();
  const aiDialog = page.getByRole('dialog').last();
  await aiDialog.getByLabel('Position or project role').fill('Frontend Developer');
  await aiDialog
    .getByLabel('Requirements and responsibilities')
    .fill('Build accessible hiring products and collaborate with the product team.');
  await aiDialog.getByRole('button', { name: 'Generate draft' }).click();
  await expect(aiDialog.getByText('Frontend Developer', { exact: true })).toBeVisible();
  await aiDialog.getByRole('button', { name: 'Use this draft' }).click();

  await expect(page.getByLabel('Job title')).toHaveValue('Frontend Developer');
  await expect(page.getByLabel('Description')).toHaveValue(
    'Build accessible hiring products with a collaborative engineering team.',
  );
  await expect(page.getByLabel('Skills')).toHaveValue('React, TypeScript');
  expect(aiDraftPayload).toEqual({
    role: 'Frontend Developer',
    requirements: 'Build accessible hiring products and collaborate with the product team.',
    locale: 'en',
  });
  expect(createdJob).toBe(false);
});

test('employer overview displays current job metrics and recent listings', async ({
  page,
}) => {
  const job = {
    id: 'overview-job-1',
    title: 'Frontend Engineer',
    description: 'Build accessible products for hiring teams.',
    category: 'EMPLOYMENT',
    employmentType: 'FULL_TIME',
    status: 'OPEN',
    type: 'FIXED',
    currency: 'VND',
    salaryMin: 25_000_000,
    salaryMax: 35_000_000,
    location: 'Hà Nội',
    isRemote: false,
    createdAt: '2026-12-01T08:00:00.000Z',
    skills: [],
  };
  await page.route('**/api/backend/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({
        json: {
          data: {
            id: 'employer-user',
            email: 'employer@example.test',
            displayName: 'Employer',
            activeMode: 'CLIENT',
            client: { id: 'client-1', companyName: 'Tìm Việc Làm' },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: null } });
      return;
    }
    if (pathname === '/api/backend/jobs/mine') {
      await route.fulfill({ json: { data: [job] } });
      return;
    }
    if (pathname === `/api/backend/jobs/${job.id}/applications`) {
      await route.fulfill({ json: { data: [] } });
      return;
    }
    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/en/dashboard?tab=overview');
  await expect(page.getByText('Open opportunities', { exact: true })).toBeVisible();
  await expect(page.getByText('Frontend Engineer', { exact: true })).toBeVisible();
  await expect(page.getByText('Hiring pipeline', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Across up to four recent employment listings', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Applications will appear here when candidates apply.')).toBeVisible();
});

test('employer interview form blocks non-HTTP meeting links before API submission', async ({
  page,
}) => {
  let interviewSubmitted = false;
  const job = {
    id: 'employment-job-1',
    title: 'Frontend Engineer',
    description: 'Build accessible products.',
    category: 'EMPLOYMENT',
    employmentType: 'FULL_TIME',
    status: 'OPEN',
    type: 'FIXED',
    currency: 'VND',
    salaryMin: 20_000_000,
    salaryMax: 30_000_000,
    isRemote: true,
    createdAt: new Date().toISOString(),
    skills: [],
  };
  const application = {
    id: 'application-1',
    status: 'SUBMITTED',
    coverLetter: 'I am interested in this position.',
    createdAt: new Date().toISOString(),
    applicant: {
      id: 'candidate-1',
      displayName: 'Candidate One',
      freelancer: { id: 'freelancer-1', headline: 'Engineer', skills: [] },
    },
    resume: null,
    job,
    interviews: [],
  };

  await page.route('**/api/backend/**', async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({
        json: {
          data: {
            id: 'employer-user',
            email: 'employer@example.test',
            displayName: 'Employer',
            activeMode: 'CLIENT',
            client: {
              id: 'client-1',
              companyName: 'Tìm Việc Làm',
              description: '',
              location: null,
              website: null,
            },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: null } });
      return;
    }
    if (pathname === '/api/backend/jobs/mine') {
      await route.fulfill({ json: { data: [job] } });
      return;
    }
    if (pathname === `/api/backend/jobs/${job.id}/applications`) {
      await route.fulfill({ json: { data: [application] } });
      return;
    }
    if (pathname === '/api/backend/applications/application-1/interviews') {
      interviewSubmitted = true;
      await route.fulfill({ json: { data: {} } });
      return;
    }
    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/en/dashboard?tab=hiring');
  await page.getByRole('button', { name: 'Schedule' }).click();
  await page.getByLabel('Date and time').fill('2099-01-01T12:00');
  const meetingUrl = page.getByLabel('Meeting link (optional)');
  await expect(meetingUrl).toHaveAttribute(
    'pattern',
    '[Hh][Tt][Tt][Pp][Ss]?://.+',
  );
  await meetingUrl.fill('ftp://meet.example.test');
  expect(
    await meetingUrl.evaluate((input: HTMLInputElement) => input.checkValidity()),
  ).toBe(false);
  await page.getByRole('button', { name: 'Schedule interview' }).click();

  expect(interviewSubmitted).toBe(false);
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('chat retry reuses its idempotency key when the REST result is uncertain', async ({
  page,
}) => {
  const conversationId = '00000000-0000-4000-8000-000000000020';
  const conversation = {
    id: conversationId,
    contract: { job: { title: 'Website project' } },
    messages: [],
  };
  const messages: Array<Record<string, unknown>> = [];
  const submittedPayloads: Array<Record<string, unknown>> = [];

  await page.route('**/api/backend/**', async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({
        json: {
          data: {
            id: 'candidate-user',
            email: 'candidate@example.test',
            displayName: 'Candidate',
            activeMode: 'FREELANCER',
            freelancer: {
              id: 'freelancer-profile',
              headline: 'Engineer',
              bio: '',
              location: null,
              hourlyRate: null,
              skills: [],
              resumes: [],
            },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: null } });
      return;
    }
    if (pathname === '/api/backend/conversations') {
      await route.fulfill({ json: { data: { items: [conversation] } } });
      return;
    }
    if (
      pathname === `/api/backend/conversations/${conversationId}/messages` &&
      request.method() === 'GET'
    ) {
      await route.fulfill({ json: { data: { items: messages } } });
      return;
    }
    if (
      pathname === `/api/backend/conversations/${conversationId}/messages` &&
      request.method() === 'POST'
    ) {
      submittedPayloads.push(request.postDataJSON() as Record<string, unknown>);
      if (submittedPayloads.length === 1) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        await route.fulfill({
          status: 503,
          json: { error: { message: 'Temporary network error.' } },
        });
      } else {
        const message = {
          id: 'message-1',
          body: 'Hello from a retry-safe client.',
          senderId: 'candidate-user',
          createdAt: new Date().toISOString(),
        };
        messages.push(message);
        await route.fulfill({
          json: { data: message },
        });
      }
      return;
    }
    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/en/dashboard?tab=chat');
  await expect(page.getByText('Using backup connection')).toBeVisible();
  const composer = page.getByLabel('Write a message…');
  await expect(composer).toBeVisible();
  await composer.fill('Hello from a retry-safe client.');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(composer).toHaveValue('');
  await expect(page.getByText('Temporary network error.')).toBeVisible();
  await expect(composer).toHaveValue('Hello from a retry-safe client.');
  await page.getByRole('button', { name: 'Send message' }).click();

  await expect(composer).toHaveValue('');
  await expect(page.getByText('Hello from a retry-safe client.')).toBeVisible();
  expect(submittedPayloads).toHaveLength(2);
  expect(submittedPayloads[0]).toMatchObject({
    body: 'Hello from a retry-safe client.',
    idempotencyKey: expect.any(String),
  });
  expect(submittedPayloads[1]).toEqual(submittedPayloads[0]);
  expect(submittedPayloads[0].idempotencyKey).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );
});

test('account closure page explains retained records in Vietnamese and English', async ({
  page,
}) => {
  await page.goto('/vi/account-closing');
  await expect(
    page.getByRole('heading', { name: 'Đã tiếp nhận yêu cầu đóng tài khoản' }),
  ).toBeVisible();
  await expect(
    page.getByText(/CV đã tải lên và dữ liệu AI đã lưu được đưa vào hàng đợi xóa/),
  ).toBeVisible();
  await expect(
    page.getByText(/Một số thông tin hồ sơ và lịch sử sử dụng dịch vụ có thể được lưu lại/),
  ).toBeVisible();

  await page.goto('/en/account-closing');
  await expect(
    page.getByRole('heading', { name: 'Account closure requested' }),
  ).toBeVisible();
  await expect(
    page.getByText(/Uploaded resumes and saved AI data are queued for deletion/),
  ).toBeVisible();
  await expect(
    page.getByText(/Some profile details and service-history records may be retained/),
  ).toBeVisible();
});

test('proposal dashboard loads a freelancer proposal and submits a counter-offer', async ({
  page,
}) => {
  const profile = {
    id: 'candidate-user',
    email: 'candidate@example.test',
    displayName: 'Candidate',
    activeMode: 'FREELANCER',
    freelancer: {
      id: 'freelancer-profile',
      headline: 'Frontend developer',
      bio: 'Builds accessible web applications.',
      location: null,
      hourlyRate: 45,
      skills: [],
      resumes: [],
    },
  };
  let offerVersion = 1;
  let submittedOffer: { amount: number; message: string } | undefined;

  await page.route('**/api/backend/**', async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;

    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({ json: { data: profile } });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: null } });
      return;
    }
    if (
      pathname === '/api/backend/proposals/proposal-1/counter-offers' &&
      request.method() === 'POST'
    ) {
      submittedOffer = request.postDataJSON() as {
        amount: number;
        message: string;
      };
      offerVersion = 2;
      await route.fulfill({
        json: {
          data: {
            version: offerVersion,
            senderUserId: profile.id,
            amount: submittedOffer.amount,
            message: submittedOffer.message,
            createdAt: new Date().toISOString(),
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/proposals/mine') {
      await route.fulfill({
        json: {
          data: {
            items: [
              {
                id: 'proposal-1',
                status: 'PENDING',
                bidAmount: 500,
                currency: 'USD',
                coverLetter: 'I can build this product interface.',
                job: {
                  title: 'Tìm Việc Làm Web App',
                  client: { companyName: 'Tìm Việc Làm' },
                },
                freelancer: { userId: profile.id },
                offers: [
                  {
                    version: offerVersion,
                    senderUserId:
                      offerVersion === 1 ? 'client-user' : profile.id,
                    amount: offerVersion === 1 ? 550 : submittedOffer?.amount,
                    message:
                      offerVersion === 1
                        ? 'Could you adjust the scope and price?'
                        : submittedOffer?.message,
                    createdAt: new Date().toISOString(),
                  },
                ],
              },
            ],
          },
        },
      });
      return;
    }

    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/dashboard?tab=proposals');

  await expect(
    page.getByText('Tìm Việc Làm Web App', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Could you adjust the scope and price?'),
  ).toBeVisible();
  await expectAccessible(page);
  await page
    .getByRole('button', { name: /counter-offer|gửi thương lượng/i })
    .click();
  await page.getByLabel(/amount \(USD\)|mức giá \(USD\)/i).fill('575');
  await page.getByLabel(/message|lời nhắn/i).fill('          ');
  await page
    .getByRole('button', { name: /send counter-offer|gửi đề xuất mới/i })
    .click();
  await expect(page.getByText('Enter at least 10 non-space characters.')).toBeVisible();
  expect(submittedOffer).toBeUndefined();
  await page
    .getByLabel(/message|lời nhắn/i)
    .fill('  I can deliver the agreed scope at this price.  ');
  await page
    .getByRole('button', { name: /send counter-offer|gửi đề xuất mới/i })
    .click();

  await expect(
    page.getByText(/counter-offer sent|đã gửi mức thương lượng mới/i),
  ).toBeVisible();
  await expect(page.getByText(/offer 2|mức đề xuất 2/i)).toBeVisible();
  expect(submittedOffer).toEqual({
    amount: 575,
    message: 'I can deliver the agreed scope at this price.',
  });
});

test('proposal project selection ignores stale responses', async ({ page }) => {
  let releaseFirstProject: (() => void) | undefined;
  let firstProjectRequestStarted: (() => void) | undefined;
  const firstProjectStarted = new Promise<void>((resolve) => {
    firstProjectRequestStarted = resolve;
  });

  await page.route('**/api/backend/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;

    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({
        json: {
          data: {
            id: 'employer-user',
            email: 'employer@example.test',
            displayName: 'Employer',
            activeMode: 'CLIENT',
            client: { id: 'client-1', companyName: 'Tìm Việc Làm' },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: null } });
      return;
    }
    if (pathname === '/api/backend/jobs/mine') {
      await route.fulfill({
        json: {
          data: {
            items: [
              { id: 'project-two', title: 'Project Two', category: 'FREELANCE' },
              { id: 'project-one', title: 'Project One', category: 'FREELANCE' },
            ],
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/jobs/project-one/proposals') {
      firstProjectRequestStarted?.();
      await new Promise<void>((resolve) => {
        releaseFirstProject = resolve;
      });
      await route.fulfill({
        json: {
          data: {
            items: [
              {
                id: 'proposal-one',
                status: 'PENDING',
                bidAmount: 500,
                currency: 'USD',
                coverLetter: 'Proposal belonging to Project One.',
                job: { id: 'project-one', title: 'Project One' },
                freelancer: { userId: 'freelancer-one', headline: 'Engineer' },
                offers: [],
              },
            ],
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/jobs/project-two/proposals') {
      await route.fulfill({
        json: {
          data: {
            items: [
              {
                id: 'proposal-two',
                status: 'PENDING',
                bidAmount: 600,
                currency: 'USD',
                coverLetter: 'Proposal belonging to Project Two.',
                job: { id: 'project-two', title: 'Project Two' },
                freelancer: { userId: 'freelancer-two', headline: 'Designer' },
                offers: [],
              },
            ],
          },
        },
      });
      return;
    }

    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/dashboard?tab=proposals');
  await expect(page.getByText('Proposal belonging to Project Two.')).toBeVisible();

  await page.getByLabel('Project').click();
  await page.getByRole('option', { name: 'Project One' }).click();
  await firstProjectStarted;

  await page.getByLabel('Project').click();
  await page.getByRole('option', { name: 'Project Two' }).click();
  await expect(page.getByText('Proposal belonging to Project Two.')).toBeVisible();

  releaseFirstProject?.();
  await expect(page.getByText('Proposal belonging to Project One.')).toHaveCount(0);
  await expect(page.getByText('Proposal belonging to Project Two.')).toBeVisible();
});

test('employment job closure explains that new applications will stop', async ({
  page,
}) => {
  const job = {
    id: 'employment-job-1',
    title: 'Frontend engineer',
    description: 'Build accessible product interfaces.',
    type: 'FIXED',
    category: 'EMPLOYMENT',
    employmentType: 'FULL_TIME',
    currency: 'VND',
    salaryMin: 20_000_000,
    salaryMax: 35_000_000,
    isRemote: true,
    status: 'OPEN',
    createdAt: new Date().toISOString(),
    skills: [],
  };
  let cancellationRequested = false;

  await page.route('**/api/backend/**', async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;

    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({
        json: {
          data: {
            id: 'employer-user',
            email: 'employer@example.test',
            displayName: 'Employer',
            activeMode: 'CLIENT',
            client: { id: 'client-1', companyName: 'Tìm Việc Làm' },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: null } });
      return;
    }
    if (pathname === '/api/backend/jobs/mine') {
      await route.fulfill({ json: { data: { items: [job], total: 1 } } });
      return;
    }
    if (pathname === `/api/backend/jobs/${job.id}/applications`) {
      await route.fulfill({ json: { data: { items: [], total: 0 } } });
      return;
    }
    if (
      pathname === `/api/backend/jobs/${job.id}/cancel` &&
      request.method() === 'POST'
    ) {
      cancellationRequested = true;
      await route.fulfill({ json: { data: { ...job, status: 'CANCELLED' } } });
      return;
    }

    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/vi/dashboard?tab=jobs');
  await expect(page.getByText(job.title, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Đóng tin', exact: true }).click();
  const confirmation = page.getByRole('dialog');
  await expect(confirmation).toContainText('Ứng viên sẽ không thể nộp hồ sơ mới.');
  await confirmation.getByRole('button', { name: 'Đóng cơ hội' }).click();

  await expect(page.getByText('Đã đóng cơ hội.')).toBeVisible();
  expect(cancellationRequested).toBe(true);
});

test('contract text forms reject whitespace and enforce API minimum lengths', async ({
  page,
}) => {
  const contracts = [
    {
      id: 'fixed-contract',
      type: 'FIXED',
      status: 'ACTIVE',
      currency: 'USD',
      fixedAmount: 100,
      job: { title: 'Fixed project' },
      client: { userId: 'contract-user' },
      freelancer: { userId: 'other-freelancer' },
      milestones: [],
      timeEntries: [],
      cancellationRequests: [],
    },
    {
      id: 'hourly-contract',
      type: 'HOURLY',
      status: 'ACTIVE',
      currency: 'USD',
      hourlyRate: 25,
      job: { title: 'Hourly project' },
      client: { userId: 'other-client' },
      freelancer: { userId: 'contract-user' },
      milestones: [],
      timeEntries: [],
      cancellationRequests: [],
    },
  ];
  const submittedPaths: string[] = [];

  await page.route('**/api/backend/**', async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({
        json: {
          data: {
            id: 'contract-user',
            email: 'contract-user@example.test',
            displayName: 'Contract User',
            activeMode: 'CLIENT',
            client: { id: 'client-profile', companyName: 'Tìm Việc Làm' },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: null } });
      return;
    }
    if (pathname === '/api/backend/contracts') {
      await route.fulfill({ json: { data: { items: contracts } } });
      return;
    }
    if (pathname === '/api/backend/payments/mine') {
      await route.fulfill({ json: { data: [] } });
      return;
    }
    if (request.method() === 'POST') {
      submittedPaths.push(pathname);
      await route.fulfill({
        status: 500,
        json: { error: { message: 'Unexpected submission.' } },
      });
      return;
    }
    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/en/dashboard?tab=contracts');
  const fixedCard = page.locator('article').filter({ hasText: 'Fixed project' });
  const hourlyCard = page.locator('article').filter({ hasText: 'Hourly project' });
  await expect(fixedCard.getByLabel('Tên milestone')).toBeVisible();
  await expect(hourlyCard.getByLabel('Mô tả công việc')).toHaveAttribute(
    'minlength',
    '5',
  );

  await fixedCard.getByLabel('Tên milestone').fill('  ');
  await fixedCard.getByLabel('Số tiền (USD)').fill('20');
  await fixedCard.getByRole('button', { name: 'Thêm milestone' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'tối thiểu 2 ký tự' }),
  ).toBeVisible();

  await hourlyCard.getByLabel('Mô tả công việc').fill('     ');
  await hourlyCard.getByLabel('Thời lượng (phút)').fill('30');
  await hourlyCard.getByLabel('Bắt đầu lúc').fill('2099-01-01T12:00');
  await hourlyCard.getByRole('button', { name: 'Gửi giờ làm' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'tối thiểu 5 ký tự' }),
  ).toBeVisible();

  await fixedCard.getByLabel('Đề nghị hủy hợp đồng').fill('          ');
  await fixedCard.getByRole('button', { name: 'Gửi yêu cầu' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'tối thiểu 10 ký tự' }),
  ).toBeVisible();
  expect(submittedPaths).toEqual([]);
});

test('AI workspace follows the API policy consent and can pause processing', async ({
  page,
}) => {
  let consented = false;
  const policyVersion = '2026-10-v1';
  await page.route('**/api/backend/**', async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({
        json: {
          data: {
            id: 'candidate-user',
            email: 'candidate@example.test',
            displayName: 'Candidate',
            activeMode: 'FREELANCER',
            freelancer: {
              id: 'freelancer-profile',
              headline: 'Frontend developer',
              bio: '',
              location: null,
              hourlyRate: null,
              skills: [],
              resumes: [],
            },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent' && request.method() === 'GET') {
      await route.fulfill({
        json: {
          data: {
            consented,
            version: consented ? policyVersion : 'old-policy',
            requiredVersion: policyVersion,
            consentedAt: '2025-01-01T00:00:00.000Z',
            revokedAt: null,
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent' && request.method() === 'POST') {
      consented = request.postDataJSON().consent === true;
      await route.fulfill({ json: { data: { consented, version: consented ? policyVersion : null } } });
      return;
    }
    if (pathname === '/api/backend/ai/learning-roadmaps') {
      await route.fulfill({ json: { data: [] } });
      return;
    }
    if (pathname === '/api/backend/ai/history') {
      await route.fulfill({ json: { data: { items: [] } } });
      return;
    }
    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/en/dashboard?tab=ai');
  await expect(page.getByText('AI privacy and data', { exact: true })).toBeVisible();
  const allowAiButton = page.getByRole('button', { name: 'Allow AI processing' }).first();
  await expect(allowAiButton).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Enable AI to open this workspace' })).toBeVisible();
  await expect(page.getByLabel('Write a message…')).toHaveCount(0);

  await allowAiButton.click();
  await expect(page.getByText('Resume review', { exact: true })).toBeVisible();
  await expect(page.getByText('Skills and opportunities', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Write a message…')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Pause AI processing' }).click();
  await expect(page.getByRole('button', { name: 'Allow AI processing' }).first()).toBeVisible();
  await expect(
    page.getByText('AI processing is paused. Saved data has not been deleted.'),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Enable AI to open this workspace' })).toBeVisible();
  await expect(page.getByLabel('Write a message…')).toHaveCount(0);
  expect(consented).toBe(false);
});

test('AI tools stay hidden when the consent status cannot be refreshed', async ({
  page,
}) => {
  let consentRequests = 0;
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
            freelancer: {
              id: 'freelancer-profile',
              headline: 'Frontend developer',
              bio: '',
              location: null,
              hourlyRate: null,
              skills: [],
              resumes: [],
            },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      consentRequests += 1;
      if (consentRequests > 2) {
        await route.fulfill({ status: 503, body: 'unavailable' });
        return;
      }
      await route.fulfill({
        json: {
          data: {
            consented: true,
            version: 'current-policy',
            requiredVersion: 'current-policy',
            consentedAt: '2026-12-01T00:00:00.000Z',
            revokedAt: null,
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/learning-roadmaps') {
      await route.fulfill({ json: { data: [] } });
      return;
    }
    if (pathname === '/api/backend/ai/history') {
      await route.fulfill({ json: { data: { items: [] } } });
      return;
    }
    await route.fulfill({ json: { data: [] } });
  });

  await page.goto('/en/dashboard?tab=ai');
  await expect(page.getByText('AI processing is enabled', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Policy version current-policy', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(
    page.getByText('Could not load AI privacy settings.', { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('Write a message…')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Resume review/ })).toBeVisible();
  expect(consentRequests).toBeGreaterThan(2);
});

test('candidate applications load when opening the dashboard tab directly', async ({
  page,
}) => {
  let applicationRequests = 0;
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
            freelancer: {
              id: 'freelancer-profile',
              headline: 'Frontend developer',
              bio: '',
              location: null,
              hourlyRate: null,
              skills: [],
              resumes: [],
            },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/applications/mine') {
      applicationRequests += 1;
      await route.fulfill({
        json: {
          data: {
            items: [
              {
                id: 'application-1',
                status: 'INTERVIEW',
                createdAt: '2026-11-18T10:00:00.000Z',
                job: { title: 'Frontend Engineer' },
              },
            ],
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: null } });
      return;
    }
    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/en/dashboard?tab=applications');
  await expect(page.getByText('Frontend Engineer', { exact: true })).toBeVisible();
  await expect(page.getByText('Interview', { exact: true })).toBeVisible();
  expect(applicationRequests).toBeGreaterThan(0);
});

test('saved jobs show loading, restore English labels, and remove a saved job', async ({
  page,
}) => {
  let releaseSavedJobs: (() => void) | undefined;
  const savedJobsGate = new Promise<void>((resolve) => {
    releaseSavedJobs = resolve;
  });
  let removalRequests = 0;
  await page.route('**/api/backend/**', async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === '/api/backend/profiles/me') {
      await route.fulfill({
        json: {
          data: {
            id: 'candidate-user',
            email: 'candidate@example.test',
            displayName: 'Candidate',
            activeMode: 'FREELANCER',
            freelancer: {
              id: 'freelancer-profile',
              headline: 'Frontend developer',
              bio: '',
              location: null,
              hourlyRate: null,
              skills: [],
              resumes: [],
            },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: null } });
      return;
    }
    if (pathname === '/api/backend/jobs/saved') {
      await savedJobsGate;
      await route.fulfill({
        json: {
          data: {
            items: [
              {
                createdAt: '2026-12-01T08:00:00.000Z',
                job: {
                  id: 'saved-job-1',
                  title: 'Frontend Engineer',
                  category: 'EMPLOYMENT',
                  status: 'OPEN',
                  currency: 'VND',
                  salaryMin: 25_000_000,
                  salaryMax: 35_000_000,
                  client: { companyName: 'Acme Studio' },
                },
              },
            ],
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/jobs/saved-job-1/save' && request.method() === 'DELETE') {
      removalRequests += 1;
      await route.fulfill({ json: { data: { removed: true } } });
      return;
    }
    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/en/dashboard?tab=saved');
  await expect(page.getByText('Loading saved jobs', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No saved jobs yet' })).toHaveCount(0);
  releaseSavedJobs?.();

  await expect(page.getByRole('heading', { name: 'Frontend Engineer' })).toBeVisible();
  await expect(page.getByText('Employment', { exact: true })).toBeVisible();
  const removeButton = page.getByRole('button', { name: 'Remove saved job' });
  await removeButton.click();
  await expect(page.getByRole('heading', { name: 'No saved jobs yet' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Browse jobs' })).toBeVisible();
  expect(removalRequests).toBe(1);
});

test('saved jobs offer retry after an API failure instead of showing a false empty state', async ({
  page,
}) => {
  let savedJobsRequests = 0;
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
            freelancer: {
              id: 'freelancer-profile',
              headline: 'Frontend developer',
              bio: '',
              location: null,
              hourlyRate: null,
              skills: [],
              resumes: [],
            },
          },
        },
      });
      return;
    }
    if (pathname === '/api/backend/ai/consent') {
      await route.fulfill({ json: { data: null } });
      return;
    }
    if (pathname === '/api/backend/jobs/saved') {
      savedJobsRequests += 1;
      if (savedJobsRequests <= 2) {
        await route.fulfill({
          status: 503,
          json: { error: { message: 'Saved jobs are temporarily unavailable.' } },
        });
      } else {
        await route.fulfill({ json: { data: [] } });
      }
      return;
    }
    await route.fulfill({
      status: 404,
      json: { error: { message: `Unexpected API request: ${pathname}` } },
    });
  });

  await page.goto('/en/dashboard?tab=saved');
  await expect(page.getByRole('heading', { name: 'Saved jobs could not be loaded' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No saved jobs yet' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'No saved jobs yet' })).toBeVisible();
  expect(savedJobsRequests).toBeGreaterThanOrEqual(2);
});
