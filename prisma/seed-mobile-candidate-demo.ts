import {
  ApplicationStatus,
  InterviewStatus,
  JobCategory,
  JobStatus,
  PrismaClient,
} from '@prisma/client';
import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { buildS3ClientOptions } from '../src/infrastructure/storage/s3-client';

const prisma = new PrismaClient();
const candidateEmail = 'candidate01@timvieclam.local';
const storage = new S3Client(
  buildS3ClientOptions({
    nodeEnv: process.env.NODE_ENV,
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION,
    accessKeyId: process.env.S3_ACCESS_KEY,
    secretAccessKey: process.env.S3_SECRET_KEY,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE,
  }),
);
const demoResumeName = 'Nguyen Minh Anh - Frontend Engineer.pdf';
const demoResumeText = [
  'NGUYEN MINH ANH',
  'Frontend Engineer | React, Next.js, TypeScript',
  'Ha Noi, Viet Nam | minh.anh.candidate@example.test',
  '',
  'PROFESSIONAL SUMMARY',
  'Frontend engineer focused on accessible, responsive web products. Experienced in turning product requirements into maintainable React interfaces and collaborating with design and API teams.',
  '',
  'EXPERIENCE',
  'Frontend Developer Intern | Sao Khue Digital | 06/2024 - 02/2025',
  '- Built responsive dashboard screens with React, TypeScript, and reusable components.',
  '- Improved keyboard navigation and form accessibility across candidate workflows.',
  '- Worked with backend engineers to integrate REST APIs and handle loading and error states.',
  '',
  'PROJECT',
  'Career Portal | React, Next.js, TypeScript',
  '- Implemented job search, filtering, saved jobs, and application tracking interfaces.',
  '- Added responsive layouts, validation, and accessible labels for mobile and desktop.',
  '',
  'EDUCATION',
  'BSc in Information Technology | Ha Noi University of Science and Technology | 2021 - 2025',
  '',
  'SKILLS',
  'React, Next.js, TypeScript, JavaScript, HTML, CSS, REST APIs, Git, Accessibility, Responsive Design',
].join('\n');

type Fixture = {
  key: string;
  company: RegExp;
  title: RegExp;
  status: ApplicationStatus;
  submittedDaysAgo: number;
  reviewedDaysAgo?: number;
  interviewDaysFromNow?: number;
  notification: { title: string; body: string; daysAgo: number };
};

const fixtures: Fixture[] = [
  {
    key: 'frontend-interview',
    company: /fpt\s*software/i,
    title: /frontend.*react|react.*frontend/i,
    status: ApplicationStatus.INTERVIEW,
    submittedDaysAgo: 6,
    reviewedDaysAgo: 3,
    interviewDaysFromNow: 2,
    notification: {
      title: 'Lịch phỏng vấn đã được xác nhận',
      body: 'FPT Software mời bạn trao đổi về vị trí Frontend Developer. Mở hồ sơ ứng tuyển để xem lịch hẹn.',
      daysAgo: 0,
    },
  },
  {
    key: 'backend-reviewing',
    company: /vng/i,
    title: /backend engineer/i,
    status: ApplicationStatus.REVIEWING,
    submittedDaysAgo: 5,
    reviewedDaysAgo: 2,
    notification: {
      title: 'Nhà tuyển dụng đang xem hồ sơ',
      body: 'VNG Group đã tiếp nhận hồ sơ Backend Engineer của bạn và đang xem xét thông tin ứng tuyển.',
      daysAgo: 1,
    },
  },
  {
    key: 'java-submitted',
    company: /kms technology/i,
    title: /software engineer.*java|java.*software engineer/i,
    status: ApplicationStatus.SUBMITTED,
    submittedDaysAgo: 1,
    notification: {
      title: 'Ứng tuyển thành công',
      body: 'Hồ sơ của bạn đã được gửi tới KMS Technology cho vị trí Software Engineer – Java.',
      daysAgo: 1,
    },
  },
];

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

/** Creates a small, text-based PDF fixture without adding a binary asset to the repository. */
function buildDemoResumePdf(): Buffer {
  const escapePdfText = (value: string) =>
    value
      .replaceAll('\\', '\\\\')
      .replaceAll('(', '\\(')
      .replaceAll(')', '\\)');
  const lines = demoResumeText.split('\n').slice(0, 38);
  const commands = [
    'BT',
    '/F1 10 Tf',
    '50 790 Td',
    ...lines.flatMap((line, index) => [
      index === 0 ? '/F2 15 Tf' : '/F1 10 Tf',
      `(${escapePdfText(line)}) Tj`,
      '0 -18 Td',
    ]),
    'ET',
  ].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Length ${Buffer.byteLength(commands, 'ascii')} >>\nstream\n${commands}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf, 'ascii'));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'ascii');
  pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'ascii');
}

function assertLocalDemoDatabase() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed demo data while NODE_ENV=production.');
  }
  if (process.env.MOBILE_DEMO_SEED_ENABLED !== 'true') {
    throw new Error(
      'Set MOBILE_DEMO_SEED_ENABLED=true to explicitly enable this local demo seed.',
    );
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required.');
  const hostname = new URL(databaseUrl).hostname.toLowerCase();
  if (!['localhost', '127.0.0.1', 'postgres'].includes(hostname)) {
    throw new Error(
      `Refusing to seed non-local database host: ${hostname}. Allowed: localhost, 127.0.0.1, postgres (Docker Compose).`,
    );
  }
  const databaseName = new URL(databaseUrl).pathname.replace(/^\//, '');
  if (!['timvieclam', 'timvieclam_test'].includes(databaseName)) {
    throw new Error(
      `Refusing to seed unexpected local database: ${databaseName}. Allowed: timvieclam, timvieclam_test.`,
    );
  }
}

async function seed() {
  assertLocalDemoDatabase();

  const candidate = await prisma.user.findUnique({
    where: { email: candidateEmail },
    include: { freelancer: true },
  });
  if (!candidate?.freelancer) {
    throw new Error(
      `${candidateEmail} or its candidate profile was not found. Run the normal local catalog seed first.`,
    );
  }

  const bucket = process.env.S3_BUCKET ?? 'timvieclam-files';
  try {
    await storage.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    try {
      await storage.send(new CreateBucketCommand({ Bucket: bucket }));
    } catch {
      await storage.send(new HeadBucketCommand({ Bucket: bucket }));
    }
  }

  const resumeObjectKey = `resumes/${candidate.id}/demo-candidate01-resume.pdf`;
  await storage.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: resumeObjectKey,
      Body: buildDemoResumePdf(),
      ContentType: 'application/pdf',
    }),
  );
  const existingResume = await prisma.resume.findFirst({
    where: { profileId: candidate.freelancer.id, fileName: demoResumeName },
  });
  if (existingResume) {
    await prisma.resume.update({
      where: { id: existingResume.id },
      data: {
        objectKey: resumeObjectKey,
        mimeType: 'application/pdf',
        extractedText: demoResumeText,
      },
    });
  } else {
    await prisma.resume.create({
      data: {
        profileId: candidate.freelancer.id,
        fileName: demoResumeName,
        objectKey: resumeObjectKey,
        mimeType: 'application/pdf',
        extractedText: demoResumeText,
      },
    });
  }
  console.log(`Seeded a test resume for ${candidateEmail}.`);

  const jobs = await prisma.job.findMany({
    where: {
      category: JobCategory.EMPLOYMENT,
      status: JobStatus.OPEN,
      currency: 'VND',
    },
    include: { client: true },
    orderBy: { publishedAt: 'desc' },
  });

  let seeded = 0;
  for (const fixture of fixtures) {
    const job = jobs.find(
      (item) =>
        fixture.company.test(item.client.companyName) &&
        fixture.title.test(item.title),
    );
    if (!job) {
      console.warn(
        `Skipped ${fixture.key}: no open VND employment job matched ${fixture.company} / ${fixture.title}.`,
      );
      continue;
    }

    const submittedAt = daysFromNow(-fixture.submittedDaysAgo);
    const application = await prisma.hiringApplication.upsert({
      where: {
        jobId_applicantUserId: { jobId: job.id, applicantUserId: candidate.id },
      },
      update: {
        status: fixture.status,
        desiredLocation: job.location ?? candidate.freelancer.location,
        coverLetter:
          'Tôi quan tâm đến vị trí này vì kinh nghiệm phát triển sản phẩm web và khả năng phối hợp với nhóm. Tôi mong có cơ hội trao đổi thêm về cách mình có thể đóng góp cho đội ngũ.',
        applicantProfileId: candidate.freelancer.id,
      },
      create: {
        jobId: job.id,
        applicantUserId: candidate.id,
        applicantProfileId: candidate.freelancer.id,
        desiredLocation: job.location ?? candidate.freelancer.location,
        coverLetter:
          'Tôi quan tâm đến vị trí này vì kinh nghiệm phát triển sản phẩm web và khả năng phối hợp với nhóm. Tôi mong có cơ hội trao đổi thêm về cách mình có thể đóng góp cho đội ngũ.',
        status: fixture.status,
        createdAt: submittedAt,
      },
    });

    const transitions: Array<{
      from: ApplicationStatus | null;
      to: ApplicationStatus;
      at: Date;
      actor: string;
      note: string;
    }> = [
      {
        from: null,
        to: ApplicationStatus.SUBMITTED,
        at: submittedAt,
        actor: candidate.id,
        note: 'Ứng viên gửi hồ sơ qua ứng dụng di động.',
      },
    ];
    if (fixture.reviewedDaysAgo !== undefined) {
      transitions.push({
        from: ApplicationStatus.SUBMITTED,
        to: ApplicationStatus.REVIEWING,
        at: daysFromNow(-fixture.reviewedDaysAgo),
        actor: job.client.userId,
        note: 'Nhà tuyển dụng đã tiếp nhận và bắt đầu xem xét hồ sơ.',
      });
    }
    if (fixture.status === ApplicationStatus.INTERVIEW) {
      transitions.push({
        from: ApplicationStatus.REVIEWING,
        to: ApplicationStatus.INTERVIEW,
        at: daysFromNow(-1),
        actor: job.client.userId,
        note: 'Nhà tuyển dụng mời ứng viên tham gia phỏng vấn.',
      });
    }

    for (const transition of transitions) {
      const existingEvent = await prisma.applicationEvent.findFirst({
        where: {
          applicationId: application.id,
          fromStatus: transition.from,
          toStatus: transition.to,
        },
      });
      if (!existingEvent) {
        await prisma.applicationEvent.create({
          data: {
            applicationId: application.id,
            actorUserId: transition.actor,
            fromStatus: transition.from,
            toStatus: transition.to,
            note: transition.note,
            createdAt: transition.at,
          },
        });
      }
    }

    if (fixture.interviewDaysFromNow !== undefined) {
      const startsAt = daysFromNow(fixture.interviewDaysFromNow);
      startsAt.setUTCHours(3, 0, 0, 0); // 10:00 in Vietnam (UTC+7).
      const interview = await prisma.interview.findFirst({
        where: { applicationId: application.id },
      });
      if (interview) {
        await prisma.interview.update({
          where: { id: interview.id },
          data: {
            interviewerUserId: job.client.userId,
            startsAt,
            durationMinutes: 45,
            status: InterviewStatus.SCHEDULED,
            notes:
              'Trao đổi trực tuyến về kinh nghiệm và sản phẩm đã thực hiện.',
          },
        });
      } else {
        await prisma.interview.create({
          data: {
            applicationId: application.id,
            interviewerUserId: job.client.userId,
            startsAt,
            durationMinutes: 45,
            status: InterviewStatus.SCHEDULED,
            notes:
              'Trao đổi trực tuyến về kinh nghiệm và sản phẩm đã thực hiện.',
          },
        });
      }
    }

    const notificationAt = daysFromNow(-fixture.notification.daysAgo);
    await prisma.notification.upsert({
      where: { idempotencyKey: `mobile-demo:${candidate.id}:${fixture.key}` },
      update: {
        title: fixture.notification.title,
        body: fixture.notification.body,
        type: 'APPLICATION_STATUS',
        data: { applicationId: application.id, jobId: job.id },
        readAt: null,
      },
      create: {
        userId: candidate.id,
        idempotencyKey: `mobile-demo:${candidate.id}:${fixture.key}`,
        type: 'APPLICATION_STATUS',
        title: fixture.notification.title,
        body: fixture.notification.body,
        data: { applicationId: application.id, jobId: job.id },
        createdAt: notificationAt,
      },
    });

    console.log(
      `Seeded ${fixture.key}: ${job.title} at ${job.client.companyName} (${fixture.status}).`,
    );
    seeded += 1;
  }

  if (seeded === 0) {
    console.warn(
      'No application fixtures matched. The candidate resume was still seeded; seed the mobile employment catalog to add application history.',
    );
  }
  console.log(
    `Done: candidate resume and ${seeded} application fixtures for ${candidateEmail}.`,
  );
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    storage.destroy();
    await prisma.$disconnect();
  });
