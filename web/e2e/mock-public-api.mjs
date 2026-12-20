import { createServer } from 'node:http';

const host = '127.0.0.1';
const port = 3102;
const image = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+nmNAAAAABJRU5ErkJggg==',
  'base64',
);

const logoUrl =
  `http://${host}:${port}/api/v1/profiles/companies/logo/client/` +
  '11111111-1111-4111-8111-111111111111/' +
  '22222222-2222-4222-8222-222222222222.png';

const job = {
  id: 'frontend-engineer-1',
  title: 'Frontend Engineer',
  description:
    'Build accessible web products.\n\nRequirements\n- React\n- TypeScript',
  descriptionEn:
    'Build accessible web products.\n\nRequirements\n- React\n- TypeScript',
  type: 'FIXED',
  category: 'EMPLOYMENT',
  employmentType: 'FULL_TIME',
  salaryMin: 25_000_000,
  salaryMax: 35_000_000,
  currency: 'VND',
  location: 'Ho Chi Minh City',
  isRemote: false,
  status: 'OPEN',
  publishedAt: '2026-11-01T00:00:00.000Z',
  createdAt: '2026-10-30T00:00:00.000Z',
  organization: {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'acme-studio',
    name: 'Acme Studio',
    description: 'A product studio building useful software.',
    industry: 'Software',
    website: 'https://acme.example.test',
    logoUrl,
    verificationStatus: 'VERIFIED',
  },
  client: {
    id: '33333333-3333-4333-8333-333333333333',
    companyName: 'Acme Studio',
    logoUrl,
    user: { displayName: 'Acme Hiring' },
  },
  skills: [
    { skill: { id: 'skill-react', name: 'React' }, isRequired: true },
    { skill: { id: 'skill-ts', name: 'TypeScript' }, isRequired: true },
  ],
  locations: [
    {
      countryCode: 'VN',
      region: 'Ho Chi Minh City',
      city: 'Ho Chi Minh City',
      workArrangement: 'HYBRID',
    },
  ],
};

const freelanceJob = {
  ...job,
  id: 'freelance-project-1',
  title: 'Accessible dashboard redesign',
  description: 'Redesign a product dashboard for accessibility.',
  descriptionEn: 'Redesign a product dashboard for accessibility.',
  category: 'FREELANCE',
  employmentType: null,
  type: 'FIXED',
  salaryMin: 500,
  salaryMax: 1000,
  currency: 'USD',
};

const company = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'acme-studio',
  name: 'Acme Studio',
  description: 'A product studio building useful software.',
  website: 'https://acme.example.test',
  logoUrl,
  industry: 'Software',
  sizeBand: '11-50',
  countryCode: 'VN',
  location: 'Ho Chi Minh City',
  verificationStatus: 'VERIFIED',
  jobs: [
    {
      id: job.id,
      title: job.title,
      description: job.description,
      category: job.category,
      employmentType: job.employmentType,
      type: job.type,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      currency: job.currency,
      location: job.location,
      isRemote: job.isRemote,
      publishedAt: job.publishedAt,
      createdAt: job.createdAt,
      skills: job.skills,
      locations: job.locations,
    },
  ],
};

const candidate = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  displayName: 'Taylor Nguyen',
  headline: 'Senior frontend developer',
  bio: 'Builds accessible, reliable web products.',
  location: 'Ho Chi Minh City',
  hourlyRate: '42.50',
  avatarUrl: null,
  skills: [{ level: 5, skill: { name: 'TypeScript' } }],
  portfolio: [
    {
      id: 'portfolio-1',
      title: 'Accessible Design System',
      description: 'A reusable component library.',
      url: 'https://portfolio.example.test/design-system',
      skills: ['React', 'Accessibility'],
      createdAt: '2026-06-01T00:00:00.000Z',
    },
  ],
  workExperience: [],
  education: [],
  credentials: [],
  rating: 4.8,
  reviewCount: 2,
  reviews: [
    {
      contractId: 'contract-1',
      rating: 5,
      comment: 'Clear communication and excellent delivery.',
      createdAt: '2026-07-01T00:00:00.000Z',
      reviewer: { displayName: 'Client A' },
    },
    {
      contractId: 'contract-2',
      rating: 4,
      comment: 'Thoughtful implementation.',
      createdAt: '2026-08-01T00:00:00.000Z',
      reviewer: { displayName: 'Client B' },
    },
  ],
};

function json(response, status, payload) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(payload));
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://${host}:${port}`);
  if (url.pathname === '/health') {
    json(response, 200, { ok: true });
    return;
  }

  if (request.method !== 'GET') {
    json(response, 405, { error: { message: 'Method not allowed.' } });
    return;
  }

  if (url.pathname === '/api/v1/profiles/companies/acme-studio') {
    json(response, 200, { data: company });
    return;
  }
  if (
    url.pathname ===
    '/api/v1/profiles/freelancers/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) {
    json(response, 200, { data: candidate });
    return;
  }
  if (url.pathname === `/api/v1/jobs/${job.id}`) {
    json(response, 200, { data: job });
    return;
  }
  if (url.pathname.endsWith('/save') && url.pathname.startsWith('/api/v1/jobs/')) {
    json(response, 200, { data: { saved: false } });
    return;
  }
  if (url.pathname === `/api/v1/jobs/${freelanceJob.id}`) {
    json(response, 200, { data: freelanceJob });
    return;
  }
  if (url.pathname === '/api/v1/jobs/unsafe-website') {
    json(response, 200, {
      data: {
        ...job,
        id: 'unsafe-website',
        organization: { ...job.organization, website: 'javascript:alert(1)' },
      },
    });
    return;
  }
  if (url.pathname === '/api/v1/jobs' && url.searchParams.has('category')) {
    json(response, 200, { data: [job] });
    return;
  }
  if (url.pathname === '/api/v1/jobs/summary') {
    json(response, 503, {
      error: { message: 'Test API endpoint unavailable.' },
    });
    return;
  }
  if (url.pathname.startsWith('/api/v1/profiles/companies/logo/')) {
    response.writeHead(200, {
      'Content-Type': 'image/png',
      'Cache-Control': 'no-store',
    });
    response.end(image);
    return;
  }
  if (url.pathname.startsWith('/api/v1/jobs/')) {
    json(response, 404, { error: { message: 'Job not found.' } });
    return;
  }
  if (url.pathname.startsWith('/api/v1/profiles/')) {
    json(response, 404, { error: { message: 'Profile not found.' } });
    return;
  }

  json(response, 503, { error: { message: 'Test API endpoint unavailable.' } });
});

server.listen(port, host);
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
