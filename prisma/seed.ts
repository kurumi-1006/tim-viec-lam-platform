import { PrismaClient } from '@prisma/client';
import { demoCandidateSpecs, productAreas, roleAreaContext, roleDetails, roleTemplates } from './seed-data';

const prisma = new PrismaClient();

async function seedCandidateProfileDetails(
  profileId: string,
  displayName: string,
  headline: string,
  location: string,
  skills: string[],
  index: number,
) {
  const focus = headline.split(/[·|]/)[0].trim();
  const companyNames = [
    'Cánh Diều Digital',
    'Mây Tre Product Studio',
    'Northstar Commerce',
    'Mekong Software Lab',
    'Blue Pine Technology',
  ];
  const institutions = [
    'Đại học Công nghệ – ĐHQGHN',
    'Đại học Bách khoa Hà Nội',
    'Đại học Công nghệ Thông tin – ĐHQG TP.HCM',
    'Đại học Khoa học Tự nhiên – ĐHQG TP.HCM',
    'Đại học FPT',
  ];
  const companyName = companyNames[index % companyNames.length];
  const student = /student|intern|sinh viên/i.test(headline);
  const currentTitle = /product manager/i.test(headline)
    ? 'Product Manager'
    : /designer|design/i.test(headline)
      ? 'Product Designer'
      : /qa|quality/i.test(headline)
        ? 'QA Engineer'
        : /data analyst/i.test(headline)
          ? 'Data Analyst'
          : /backend|java developer/i.test(headline)
            ? 'Backend Developer'
            : /customer success/i.test(headline)
              ? 'Customer Success Specialist'
              : 'Frontend Engineer';
  const currentYear = new Date().getUTCFullYear();
  const year = currentYear - (student ? 1 : 2) + (student ? 0 : index % 2);

  await prisma.freelancerProfile.update({
    where: { id: profileId },
    data: {
      bio: `${displayName} là ${headline.toLocaleLowerCase('vi-VN')} tại ${location}. Tập trung vào ${skills.slice(0, 3).join(', ') || 'phát triển sản phẩm'}, làm việc có kế hoạch và thường xuyên trao đổi để thống nhất tiêu chí bàn giao.`,
    },
  });

  const experienceEntries = [
    {
      title: student ? `${currentTitle} Intern` : currentTitle,
      companyName,
      location,
      experienceType: student
        ? ('INTERNSHIP' as const)
        : ('FULL_TIME' as const),
      description: `Phối hợp với nhóm sản phẩm để triển khai các hạng mục ${focus.toLocaleLowerCase('vi-VN')}. Phụ trách làm rõ yêu cầu, cập nhật tiến độ, kiểm tra chất lượng trước khi bàn giao và ghi lại các quyết định kỹ thuật hoặc sản phẩm. Công việc thường xuyên sử dụng ${skills.slice(0, 3).join(', ') || 'các công cụ của nhóm'}.`,
      startedOn: new Date(`${year}-02-01T00:00:00.000Z`),
      endedOn: student
        ? new Date(
            `${currentYear}-${String(new Date().getUTCMonth() + 1).padStart(2, '0')}-01T00:00:00.000Z`,
          )
        : null,
      isCurrent: !student,
      sortOrder: 0,
    },
    {
      title: /senior/i.test(focus)
        ? 'Software Engineer'
        : `Junior ${currentTitle}`,
      companyName: companyNames[(index + 2) % companyNames.length],
      location,
      experienceType: 'FULL_TIME' as const,
      description: `Tham gia một nhóm nhỏ phụ trách cải thiện quy trình ${focus.toLocaleLowerCase('vi-VN')}. Hoàn thành các đầu việc theo sprint, phối hợp kiểm thử và trao đổi với các bên liên quan khi phạm vi thay đổi.`,
      startedOn: new Date(`${currentYear - 5}-06-01T00:00:00.000Z`),
      endedOn: new Date(`${currentYear - 3}-11-01T00:00:00.000Z`),
      isCurrent: false,
      sortOrder: 1,
    },
  ];

  for (const experience of experienceEntries) {
    const existing = await prisma.workExperience.findFirst({
      where: {
        profileId,
        title: experience.title,
        companyName: experience.companyName,
      },
      select: { id: true },
    });
    if (existing) {
      await prisma.workExperience.update({
        where: { id: existing.id },
        data: experience,
      });
    } else {
      await prisma.workExperience.create({
        data: { profileId, ...experience },
      });
    }
  }

  const institution = institutions[index % institutions.length];
  const education = await prisma.education.findFirst({
    where: { profileId, institution },
    select: { id: true },
  });
  const educationData = {
    institution,
    degree: student ? 'Cử nhân (đang theo học)' : 'Cử nhân',
    fieldOfStudy: /design/i.test(headline)
      ? 'Thiết kế sản phẩm số'
      : 'Khoa học máy tính',
    description: `Tập trung vào nền tảng chuyên môn, làm việc nhóm và các dự án thực hành liên quan đến ${skills.slice(0, 2).join(' và ') || 'công nghệ sản phẩm'}.`,
    startedOn: new Date(
      `${currentYear - (student ? 3 : 6)}-09-01T00:00:00.000Z`,
    ),
    endedOn: student
      ? null
      : new Date(`${currentYear - 2}-06-01T00:00:00.000Z`),
    status: student ? ('IN_PROGRESS' as const) : ('COMPLETED' as const),
  };
  if (education) {
    await prisma.education.update({
      where: { id: education.id },
      data: educationData,
    });
  } else {
    await prisma.education.create({ data: { profileId, ...educationData } });
  }

  const credentialName = `Course completion: ${skills[0] ?? 'Product development'}`;
  const credential = await prisma.credential.findFirst({
    where: { profileId, name: credentialName, issuer: 'Open Skills Academy' },
    select: { id: true },
  });
  const credentialData = {
    name: credentialName,
    issuer: 'Open Skills Academy',
    issuedOn: new Date(`${year}-01-15T00:00:00.000Z`),
    verificationStatus: 'UNVERIFIED' as const,
  };
  if (credential) {
    await prisma.credential.update({
      where: { id: credential.id },
      data: credentialData,
    });
  } else {
    await prisma.credential.create({ data: { profileId, ...credentialData } });
  }
}

async function main() {
  const freelancer = await prisma.user.upsert({
    where: { email: 'freelancer@timvieclam.local' },
    update: { emailVerifiedAt: new Date(), activeMode: 'CLIENT' },
    create: {
      email: 'freelancer@timvieclam.local',
      displayName: 'Linh Nguyen',
      emailVerifiedAt: new Date(),
      activeMode: 'CLIENT',
      freelancer: {
        create: {
          headline: 'Computer Science Student | Backend Developer',
          bio: 'Final-year student focused on NestJS, PostgreSQL, and practical product development.',
          location: 'Ho Chi Minh City',
          hourlyRate: 15,
        },
      },
      client: {
        create: {
          companyName: 'Linh Nguyen',
          description: 'Demo account with both freelancer and client profiles.',
        },
      },
      wallet: { create: { balance: 250 } },
    },
  });
  const client = await prisma.user.upsert({
    where: { email: 'client@timvieclam.local' },
    update: { emailVerifiedAt: new Date() },
    create: {
      email: 'client@timvieclam.local',
      displayName: 'Tìm Việc Làm Demo Client',
      emailVerifiedAt: new Date(),
      activeMode: 'CLIENT',
      freelancer: {
        create: { headline: 'Product learner', bio: 'Demo dual profile.' },
      },
      client: {
        create: {
          companyName: 'Tìm Việc Làm Demo Studio',
          description:
            'Demo client workspace for posting jobs and reviewing proposals.',
        },
      },
      wallet: { create: { balance: 2000 } },
    },
  });
  await prisma.clientProfile.update({
    where: { userId: client.id },
    data: { verificationStatus: 'UNVERIFIED' },
  });
  if (process.env.NODE_ENV !== 'production') {
    await prisma.user.upsert({
      where: { email: 'admin@timvieclam.local' },
      update: { emailVerifiedAt: new Date(), isAdmin: true },
      create: {
        email: 'admin@timvieclam.local',
        displayName: 'Tìm Việc Làm Admin',
        emailVerifiedAt: new Date(),
        isAdmin: true,
      },
    });
  }
  for (const [user, initialBalance] of [
    [freelancer, 250],
    [client, 2000],
  ] as const) {
    const wallet = await prisma.wallet.findUniqueOrThrow({
      where: { userId: user.id },
    });
    const idempotencyKey = `seed-initial-balance-${user.id}`;
    const ledgerEntry = await prisma.ledgerTransaction.findUnique({
      where: { idempotencyKey },
    });
    if (!ledgerEntry) {
      await prisma.ledgerTransaction.create({
        data: {
          walletId: wallet.id,
          type: 'TOP_UP',
          amount: initialBalance,
          currency: 'USD',
          description: 'Seeded demo wallet opening balance',
          idempotencyKey,
        },
      });
    }
  }
  const names = [
    'NestJS',
    'TypeScript',
    'PostgreSQL',
    'Prisma',
    'REST API',
    'React',
    'UI Design',
    'Figma',
    'Data Analysis',
    'Python',
    'Node.js',
    'Next.js',
    'Java',
    'UX research',
    'SQL',
    'Quality assurance',
    'Testing',
    'Accessibility',
    'Business analysis',
    'BPMN',
    'Project management',
    'Content strategy',
    'Customer support',
    'Excel',
    'Automation',
    'AWS',
    'Docker',
    'GraphQL',
    'Marketing',
    'SEO',
    'Data engineering',
    'Product management',
    'Kotlin',
    'Flutter',
  ];
  await prisma.skill.createMany({
    data: names.map((name) => ({ name })),
    skipDuplicates: true,
  });
  const profile = await prisma.freelancerProfile.findUniqueOrThrow({
    where: { userId: freelancer.id },
  });
  const skills = await prisma.skill.findMany({
    where: { name: { in: names.slice(0, 5) } },
  });
  for (const skill of skills)
    await prisma.freelancerSkill.upsert({
      where: {
        profileId_skillId: { profileId: profile.id, skillId: skill.id },
      },
      update: {},
      create: { profileId: profile.id, skillId: skill.id, level: 3 },
    });

  const candidateAccounts: Array<{
    user: { id: string; email: string; displayName: string };
    profile: { id: string };
  }> = [{ user: freelancer, profile }];
  await seedCandidateProfileDetails(
    profile.id,
    freelancer.displayName,
    'Computer Science Student | Backend Developer',
    'TP. Hồ Chí Minh',
    ['NestJS', 'TypeScript', 'PostgreSQL', 'Prisma', 'REST API'],
    0,
  );

  const allSkills = new Map(
    (await prisma.skill.findMany({ where: { name: { in: names } } })).map(
      (skill) => [skill.name, skill],
    ),
  );
  for (const [
    candidateIndex,
    [displayName, email, headline, location, candidateSkills],
  ] of demoCandidateSpecs.entries()) {
    const user = await prisma.user.upsert({
      where: { email },
      update: {
        displayName,
        emailVerifiedAt: new Date(),
        activeMode: 'FREELANCER',
      },
      create: {
        email,
        displayName,
        emailVerifiedAt: new Date(),
        activeMode: 'FREELANCER',
        freelancer: { create: { headline, location } },
        wallet: { create: { balance: 100 } },
      },
    });
    const candidateProfile = await prisma.freelancerProfile.upsert({
      where: { userId: user.id },
      update: { headline, location },
      create: { userId: user.id, headline, location },
    });
    await prisma.wallet.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, balance: 100 },
    });
    for (const name of candidateSkills) {
      const skill = allSkills.get(name);
      if (!skill) continue;
      await prisma.freelancerSkill.upsert({
        where: {
          profileId_skillId: {
            profileId: candidateProfile.id,
            skillId: skill.id,
          },
        },
        update: { level: 3 },
        create: { profileId: candidateProfile.id, skillId: skill.id, level: 3 },
      });
    }
    await seedCandidateProfileDetails(
      candidateProfile.id,
      displayName,
      headline,
      location,
      [...candidateSkills],
      candidateIndex + 1,
    );
    candidateAccounts.push({ user, profile: candidateProfile });
  }
  const clientProfile = await prisma.clientProfile.findUniqueOrThrow({
    where: { userId: client.id },
  });
  const sampleOrganization = await prisma.organization.upsert({
    where: { slug: 'canh-dieu-digital' },
    update: {
      name: 'Cánh Diều Digital',
      description:
        'Cánh Diều Digital là doanh nghiệp công nghệ quy mô nhỏ phát triển sản phẩm cho nhà bán hàng và đội ngũ vận hành tại Việt Nam. Nhóm tập trung vào các công cụ quản lý đơn hàng, tồn kho và dữ liệu kinh doanh; ưu tiên phần mềm dễ dùng, hỗ trợ tốt quy trình hằng ngày và có thể mở rộng theo nhu cầu thực tế.\n\nĐội ngũ sản phẩm phối hợp trực tiếp với người dùng, phát hành theo từng đợt nhỏ và dành thời gian cho kiểm thử, tài liệu cũng như chia sẻ kiến thức nội bộ.',
      industry: 'Phần mềm và thương mại điện tử',
      sizeBand: '11–50',
      countryCode: 'VN',
      verificationStatus: 'UNVERIFIED',
    },
    create: {
      slug: 'canh-dieu-digital',
      name: 'Cánh Diều Digital',
      description:
        'Cánh Diều Digital là doanh nghiệp công nghệ quy mô nhỏ phát triển sản phẩm cho nhà bán hàng và đội ngũ vận hành tại Việt Nam. Nhóm tập trung vào các công cụ quản lý đơn hàng, tồn kho và dữ liệu kinh doanh; ưu tiên phần mềm dễ dùng, hỗ trợ tốt quy trình hằng ngày và có thể mở rộng theo nhu cầu thực tế.\n\nĐội ngũ sản phẩm phối hợp trực tiếp với người dùng, phát hành theo từng đợt nhỏ và dành thời gian cho kiểm thử, tài liệu cũng như chia sẻ kiến thức nội bộ.',
      industry: 'Phần mềm và thương mại điện tử',
      sizeBand: '11–50',
      countryCode: 'VN',
      verificationStatus: 'UNVERIFIED',
    },
  });
  await prisma.clientProfile.update({
    where: { id: clientProfile.id },
    data: {
      companyName: sampleOrganization.name,
      description: sampleOrganization.description,
      location: 'TP. Hồ Chí Minh, Việt Nam',
      organizationId: sampleOrganization.id,
      verificationStatus: 'UNVERIFIED',
    },
  });
  // This local fixture used to re-open generated employment posts on each seed run.
  // Close those rows while preserving saved-job references and their history.
  await prisma.job.updateMany({
    where: { clientProfileId: clientProfile.id, category: 'EMPLOYMENT' },
    data: { status: 'CANCELLED', closedAt: new Date(), closesAt: new Date() },
  });
  const jobs: Array<{
    title: string;
    description: string;
    type: 'FIXED' | 'HOURLY';
    category?: 'EMPLOYMENT' | 'FREELANCE';
    employmentType?: 'FULL_TIME' | 'PART_TIME' | 'INTERNSHIP' | 'CONTRACT';
    budgetMin: number | null;
    budgetMax: number | null;
    salaryMin?: number | null;
    salaryMax?: number | null;
    location?: string;
    isRemote?: boolean;
    workArrangement?: 'ONSITE' | 'HYBRID' | 'REMOTE';
    status?: 'DRAFT' | 'OPEN' | 'PAUSED';
    daysAgo?: number;
    skills: string[];
  }> = [
    {
      title: 'Build an appointment management REST API',
      description:
        'Project overview\nA neighborhood clinic is replacing spreadsheets with a small appointment service. The first release must let staff manage availability and appointments while keeping patient contact details private. The existing team has agreed on NestJS, PostgreSQL, and Prisma; the database is not yet in production.\n\nKey responsibilities\n- Design the appointment, provider, and availability models and document the important constraints.\n- Implement REST endpoints for creating, rescheduling, cancelling, and listing appointments.\n- Add role-based access for clinic staff and a safe validation path for public booking requests.\n- Cover conflict cases such as overlapping appointments, duplicate submissions, and invalid time zones.\n\nDeliverables\n- A working NestJS module with input validation and consistent error responses.\n- Prisma schema changes and a migration that can run against PostgreSQL.\n- OpenAPI documentation, setup instructions, and automated tests for the booking flows.\n- A short handover note describing assumptions and operational risks.\n\nRequirements\n- Recent experience with NestJS, TypeScript, PostgreSQL, and Prisma.\n- Familiarity with authentication, data validation, and API testing.\n- Share progress in a weekly review and raise scope questions early.\n\nTimeline & acceptance\nThe expected delivery window is three to four weeks. Work is accepted when the documented flows pass review, migrations run cleanly on a fresh database, and the test suite covers the key conflict cases.',
      type: 'FIXED' as const,
      budgetMin: 300,
      budgetMax: 600,
      skills: ['NestJS', 'TypeScript', 'PostgreSQL', 'Prisma'],
    },
    {
      title: 'Design a student recruitment dashboard',
      description:
        'Project overview\nA university careers team needs a clearer way to track employer outreach, student applications, interview stages, and upcoming campus events. The current process is split across spreadsheets and email, so the dashboard should make the next action obvious without overwhelming first-time users.\n\nKey responsibilities\n- Review the supplied workflow and identify the main tasks for career advisors and employer partners.\n- Create the information architecture, low-fidelity flows, and a responsive dashboard layout.\n- Design table, filter, empty, loading, and error states for the application pipeline.\n- Document reusable typography, spacing, color, and interaction patterns in Figma.\n\nDeliverables\n- A clickable Figma prototype covering overview, employer list, candidate pipeline, and event details.\n- Desktop and mobile screens, including navigation and representative responsive behavior.\n- A component inventory with key states and handoff notes for engineering.\n\nRequirements\n- A portfolio showing product interface work and strong Figma skills.\n- Experience simplifying data-heavy workflows and designing accessible forms.\n- Ability to explain design decisions and iterate from review feedback.\n\nTimeline & acceptance\nPlan for two design reviews over ten working days. Final handoff should include organized frames, named components, and enough interaction detail for an engineer to implement the primary flows.',
      type: 'FIXED' as const,
      budgetMin: 180,
      budgetMax: 350,
      skills: ['UI Design', 'Figma'],
    },
    {
      title: 'Develop a React frontend by the hour',
      description:
        'Project overview\nThe product team is completing an internal operations dashboard built with React and TypeScript. The API contracts and visual direction are already agreed; the immediate need is careful implementation and integration rather than a redesign. This is a remote hourly engagement with a planned workload of 10–15 hours per week.\n\nKey responsibilities\n- Build responsive dashboard screens from the supplied component specifications.\n- Integrate REST endpoints with clear loading, empty, validation, and failure states.\n- Add component-level tests for filters, forms, and important interactions.\n- Participate in pull-request reviews and keep implementation notes current.\n\nDeliverables\n- Reviewed React components that follow the existing project conventions.\n- API integration with typed request and response handling.\n- A short weekly summary of completed work, open questions, and time spent.\n\nRequirements\n- Professional experience with React, TypeScript, and REST APIs.\n- Familiarity with accessible forms and responsive layouts.\n- Comfortable asking for clarification when an API contract or design state is missing.\n\nTimeline & acceptance\nThe initial engagement is four weeks and may be extended by mutual agreement. Hours are approved weekly against the delivered tasks and pull requests.',
      type: 'HOURLY' as const,
      budgetMin: 12,
      budgetMax: 22,
      skills: ['React', 'TypeScript', 'REST API'],
    },
    {
      title: 'Analyze a student survey dataset',
      description:
        'Project overview\nA student research group collected a survey about online learning habits and needs help turning the raw export into a dependable analysis. The dataset contains duplicate responses, inconsistent category labels, and a small number of missing values. The research team will provide its questionnaire and codebook before work begins.\n\nKey responsibilities\n- Inspect the data and document quality issues before changing any values.\n- Agree on cleaning rules with the research lead and preserve a reproducible audit trail.\n- Summarize response patterns and compare the agreed student groups.\n- Present findings with clear charts and explain the limits of the sample.\n\nDeliverables\n- A cleaned analysis dataset plus a data dictionary and change log.\n- A reproducible Python notebook with the complete cleaning and analysis steps.\n- A concise report with charts, findings, caveats, and recommended follow-up questions.\n\nRequirements\n- Experience with Python, pandas, exploratory analysis, and data visualization.\n- Careful handling of survey data and clear written communication.\n- Do not infer identity from free-text responses; the client will provide de-identified data.\n\nTimeline & acceptance\nThe target is two weeks after the codebook is supplied. The client will review the notebook for reproducibility and the report for traceable conclusions.',
      type: 'FIXED' as const,
      budgetMin: 120,
      budgetMax: 250,
      skills: ['Data Analysis', 'Python'],
    },
  ];
  const locations = ['Hà Nội', 'TP. Hồ Chí Minh', 'Đà Nẵng', 'Cần Thơ', 'Huế'];
  const freelanceTemplates = roleTemplates.filter(
    (template): template is (typeof roleTemplates)[number] & { category: 'FREELANCE' } =>
      template.category === 'FREELANCE',
  );
  for (let index = 0; index < freelanceTemplates.length * productAreas.length; index++) {
    const template = freelanceTemplates[index % freelanceTemplates.length];
    const area = productAreas[Math.floor(index / freelanceTemplates.length)];
    const details = roleDetails[template.title] ?? roleDetails['Product Manager'];
    const areaContext = roleAreaContext[area];
    const budgetMin = 180 + (index % 8) * 75;
    const workArrangement = index % 3 === 0 ? 'REMOTE' : index % 3 === 1 ? 'HYBRID' : 'ONSITE';
    const status = index % 17 === 0 ? 'PAUSED' : index % 23 === 0 ? 'DRAFT' : 'OPEN';
    jobs.push({
      title: `${template.title} – ${area}`,
      description: `Project overview\nCánh Diều Digital cần cộng tác viên hỗ trợ sản phẩm ${area} đang được nhóm vận hành và khách hàng doanh nghiệp sử dụng. Hạng mục tập trung vào ${areaContext}; hiện trạng và tài liệu bàn giao sẽ được chia sẻ sau khi thống nhất phạm vi. Bạn làm việc trực tiếp với một product owner và đầu mối kỹ thuật/thiết kế. Kỹ năng cần thiết: ${template.skills.join(', ')}. Ngân sách dự kiến ${budgetMin}–${budgetMin + 300} USD ${index % 2 === 0 ? 'theo giờ, chốt số giờ tối đa trước mỗi tuần' : 'cho toàn bộ phạm vi, chia thanh toán theo mốc nghiệm thu'}.\n\nProject scope\n- Kiểm tra tài liệu, môi trường và dữ liệu mẫu do khách hàng cung cấp; lập danh sách câu hỏi trước khi bắt đầu.\n- Đề xuất kế hoạch gồm đầu việc, thời lượng, phụ thuộc và tiêu chí hoàn thành cho từng mốc.\n- Thực hiện phần ${template.title.toLocaleLowerCase('vi-VN')} theo phạm vi đã duyệt; báo sớm nếu phát hiện yêu cầu ngoài phạm vi.\n- Rà soát kết quả trên môi trường staging cùng đầu mối sản phẩm và xử lý lỗi thuộc phần việc đã thống nhất.\n\nDeliverables\n${details.outcomes.map((item) => `- ${item}`).join('\n')}\n- Bàn giao file nguồn, ghi chú quyết định và hướng dẫn chạy/kiểm tra phù hợp với hạng mục.\n\nRequirements\n- Có ví dụ công việc liên quan đến ${template.skills.join(', ')} và mô tả rõ phần đóng góp cá nhân.\n- Chủ động cập nhật tiến độ, trao đổi bằng văn bản và xin xác nhận trước khi thay đổi phạm vi.\n- Không đưa dữ liệu cá nhân hoặc thông tin khách hàng thật vào công cụ demo hay tài liệu công khai.\n\nTimeline & acceptance\nDự kiến kéo dài hai đến bốn tuần từ ngày bắt đầu, gồm buổi khởi động, cập nhật tiến độ hằng tuần và buổi bàn giao. Mỗi mốc được nghiệm thu theo checklist đã thống nhất; thanh toán chỉ thực hiện khi khách hàng xác nhận kết quả của mốc đó.`,
      type: index % 2 === 0 ? 'HOURLY' as const : 'FIXED' as const,
      category: 'FREELANCE' as const,
      budgetMin,
      budgetMax: budgetMin + 300,
      location: locations[index % locations.length],
      isRemote: workArrangement === 'REMOTE',
      workArrangement,
      status,
      daysAgo: index % 35,
      skills: [...template.skills],
    });
  }
  for (const item of jobs) {
    const job = await prisma.job.findFirst({
      where: { clientProfileId: clientProfile.id, title: item.title },
    });
    const related = await prisma.skill.findMany({
      where: { name: { in: item.skills } },
    });
    const data = {
      description: item.description,
      type: item.type,
      budgetMin: item.budgetMin,
      budgetMax: item.budgetMax,
      currency: item.category === 'EMPLOYMENT' ? 'VND' : 'USD',
      category: item.category ?? 'FREELANCE',
      organizationId: sampleOrganization.id,
      employmentType: item.employmentType ?? null,
      salaryMin: item.salaryMin ?? null,
      salaryMax: item.salaryMax ?? null,
      location: item.location ?? 'Việt Nam',
      isRemote: item.isRemote ?? true,
      languageCode: 'vi',
      status: item.status ?? 'OPEN',
      publishedAt:
        item.status === 'DRAFT'
          ? null
          : new Date(Date.now() - (item.daysAgo ?? 0) * 24 * 60 * 60 * 1000),
      closesAt:
        item.status === 'DRAFT'
          ? null
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    };
    const saved = job
      ? await prisma.job.update({ where: { id: job.id }, data })
      : await prisma.job.create({
          data: {
            ...data,
            title: item.title,
            clientProfileId: clientProfile.id,
          },
        });
    for (const skill of related)
      await prisma.jobSkill.upsert({
        where: { jobId_skillId: { jobId: saved.id, skillId: skill.id } },
        update: {},
        create: { jobId: saved.id, skillId: skill.id },
      });
    const workArrangement =
      item.workArrangement ?? (item.isRemote === false ? 'ONSITE' : 'REMOTE');
    const locationData = {
      countryCode: 'VN',
      region: 'Việt Nam',
      city: item.location ?? 'Việt Nam',
      timezone: 'Asia/Ho_Chi_Minh',
      workArrangement,
    };
    const existingLocation = await prisma.jobLocation.findFirst({
      where: { jobId: saved.id },
      select: { id: true },
    });
    if (existingLocation) {
      await prisma.jobLocation.update({
        where: { id: existingLocation.id },
        data: locationData,
      });
    } else {
      await prisma.jobLocation.create({
        data: { jobId: saved.id, ...locationData },
      });
    }
  }
  const savedJobs = await prisma.job.findMany({
    where: { clientProfileId: clientProfile.id, category: 'FREELANCE' },
    orderBy: { createdAt: 'asc' },
  });
  const fixedJob = savedJobs.find(
    (item) => item.title === 'Build an appointment management REST API',
  );
  const hourlyJob = savedJobs.find(
    (item) => item.title === 'Develop a React frontend by the hour',
  );
  const completedJob = savedJobs.find(
    (item) => item.title === 'Analyze a student survey dataset',
  );
  const ensureContract = async (
    job: (typeof savedJobs)[number],
    status: 'ACTIVE' | 'COMPLETED',
  ) => {
    const proposal = await prisma.proposal.upsert({
      where: {
        jobId_freelancerProfileId: {
          jobId: job.id,
          freelancerProfileId: profile.id,
        },
      },
      update: {
        status: 'ACCEPTED',
        bidAmount: job.type === 'HOURLY' ? 18 : 500,
      },
      create: {
        jobId: job.id,
        freelancerProfileId: profile.id,
        coverLetter:
          'I can deliver this work with clear communication and documented results.',
        bidAmount: job.type === 'HOURLY' ? 18 : 500,
        currency: 'USD',
        status: 'ACCEPTED',
      },
    });
    const contract = await prisma.contract.upsert({
      where: { proposalId: proposal.id },
      update: { status },
      create: {
        proposalId: proposal.id,
        jobId: job.id,
        clientProfileId: clientProfile.id,
        freelancerProfileId: profile.id,
        type: job.type,
        status,
        fixedAmount: job.type === 'FIXED' ? 500 : null,
        hourlyRate: job.type === 'HOURLY' ? 18 : null,
        currency: 'USD',
      },
    });
    await prisma.conversation.upsert({
      where: { contractId: contract.id },
      update: {},
      create: {
        contractId: contract.id,
        freelancerUserId: freelancer.id,
        clientUserId: client.id,
      },
    });
    await prisma.job.update({
      where: { id: job.id },
      data: { status: status === 'COMPLETED' ? 'COMPLETED' : 'IN_PROGRESS' },
    });
    return contract;
  };

  let fixedContractId: string | undefined;
  if (fixedJob) {
    const contract = await ensureContract(fixedJob, 'ACTIVE');
    fixedContractId = contract.id;
    const existing = await prisma.milestone.findFirst({
      where: { contractId: contract.id, title: 'API foundation' },
    });
    if (!existing)
      await prisma.milestone.create({
        data: {
          contractId: contract.id,
          title: 'API foundation',
          description: 'Schema, authentication, and initial endpoints.',
          amount: 250,
        },
      });
  }
  if (hourlyJob) {
    const contract = await ensureContract(hourlyJob, 'ACTIVE');
    const timeEntry = await prisma.timeEntry.findFirst({
      where: { contractId: contract.id },
    });
    if (!timeEntry) {
      const startedAt = new Date(Date.now() - 2 * 60 * 60 * 1000);
      await prisma.timeEntry.create({
        data: {
          contractId: contract.id,
          description:
            'Implement dashboard components and connect the job search API.',
          minutes: 60,
          startedAt,
          endedAt: new Date(startedAt.getTime() + 60 * 60 * 1000),
          status: 'SUBMITTED',
        },
      });
    }
  }
  if (completedJob) {
    const contract = await ensureContract(completedJob, 'COMPLETED');
    const review = async (
      reviewerUserId: string,
      subjectUserId: string,
      rating: number,
      comment: string,
    ) => {
      const existing = await prisma.review.findUnique({
        where: {
          contractId_reviewerUserId: {
            contractId: contract.id,
            reviewerUserId,
          },
        },
      });
      if (!existing)
        await prisma.review.create({
          data: {
            contractId: contract.id,
            reviewerUserId,
            subjectUserId,
            rating,
            comment,
          },
        });
    };
    await review(
      client.id,
      freelancer.id,
      5,
      'Clear communication and reliable delivery.',
    );
    await review(
      freelancer.id,
      client.id,
      5,
      'Detailed requirements and timely feedback.',
    );
  }

  const employmentJobs = savedJobs.filter(
    (job) => job.category === 'EMPLOYMENT' && job.status === 'OPEN',
  );
  const applicationStatuses = [
    'SUBMITTED',
    'REVIEWING',
    'SHORTLISTED',
    'INTERVIEW',
    'OFFERED',
    'REJECTED',
  ] as const;
  let seededApplications = 0;
  for (const [jobIndex, job] of employmentJobs.entries()) {
    const applicantCount = 3 + (jobIndex % 3);
    for (
      let applicantIndex = 0;
      applicantIndex < applicantCount;
      applicantIndex++
    ) {
      const candidate =
        candidateAccounts[
          (jobIndex * 3 + applicantIndex) % candidateAccounts.length
        ];
      const status =
        applicationStatuses[
          (jobIndex + applicantIndex) % applicationStatuses.length
        ];
      const application = await prisma.hiringApplication.upsert({
        where: {
          jobId_applicantUserId: {
            jobId: job.id,
            applicantUserId: candidate.user.id,
          },
        },
        update: {
          applicantProfileId: candidate.profile.id,
          status,
          coverLetter: `${candidate.user.displayName} quan tâm đến vị trí này và có kinh nghiệm phù hợp với nhóm kỹ năng của công việc. Sẵn sàng trao đổi về cách tiếp cận, phạm vi và thời gian bắt đầu.`,
        },
        create: {
          jobId: job.id,
          applicantUserId: candidate.user.id,
          applicantProfileId: candidate.profile.id,
          status,
          coverLetter: `${candidate.user.displayName} quan tâm đến vị trí này và có kinh nghiệm phù hợp với nhóm kỹ năng của công việc. Sẵn sàng trao đổi về cách tiếp cận, phạm vi và thời gian bắt đầu.`,
          createdAt: new Date(
            Date.now() - (jobIndex * 2 + applicantIndex) * 86_400_000,
          ),
        },
      });
      seededApplications++;
      if (status === 'INTERVIEW') {
        const interview = await prisma.interview.findFirst({
          where: { applicationId: application.id },
        });
        if (!interview)
          await prisma.interview.create({
            data: {
              applicationId: application.id,
              interviewerUserId: client.id,
              startsAt: new Date(Date.now() + (jobIndex + 1) * 86_400_000),
              durationMinutes: 45,
              meetingUrl: 'https://meet.google.com/timvieclam-local-demo',
              notes: 'Trao đổi về kinh nghiệm và phạm vi công việc.',
            },
          });
      }
    }
  }

  const freelanceJobs = savedJobs.filter(
    (job) => job.category === 'FREELANCE' && job.status === 'OPEN',
  );
  let seededProposals = 0;
  for (const [jobIndex, job] of freelanceJobs.entries()) {
    const applicantCount = 2 + (jobIndex % 2);
    for (
      let applicantIndex = 0;
      applicantIndex < applicantCount;
      applicantIndex++
    ) {
      const candidate =
        candidateAccounts[
          (jobIndex * 2 + applicantIndex) % candidateAccounts.length
        ];
      await prisma.proposal.upsert({
        where: {
          jobId_freelancerProfileId: {
            jobId: job.id,
            freelancerProfileId: candidate.profile.id,
          },
        },
        update: {
          status:
            (jobIndex + applicantIndex) % 4 === 0 ? 'SHORTLISTED' : 'PENDING',
        },
        create: {
          jobId: job.id,
          freelancerProfileId: candidate.profile.id,
          coverLetter: `${candidate.user.displayName} có kỹ năng phù hợp và đề xuất chia công việc thành các mốc bàn giao ngắn để dễ đánh giá.`,
          bidAmount:
            job.type === 'HOURLY'
              ? 22 + applicantIndex * 3
              : Number(job.budgetMin ?? 250),
          currency: job.currency,
          status:
            (jobIndex + applicantIndex) % 4 === 0 ? 'SHORTLISTED' : 'PENDING',
          createdAt: new Date(
            Date.now() - (jobIndex * 2 + applicantIndex) * 86_400_000,
          ),
        },
      });
      seededProposals++;
    }
  }

  const existingMessage = fixedContractId
    ? await prisma.message.findFirst({
        where: { conversation: { contractId: fixedContractId } },
      })
    : null;
  if (fixedContractId && !existingMessage) {
    const conversation = await prisma.conversation.findUniqueOrThrow({
      where: { contractId: fixedContractId },
    });
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: client.id,
        body: 'Welcome! Please share your implementation plan here.',
      },
    });
  }

  const fakeResume = await prisma.resume.findFirst({
    where: { profileId: profile.id, fileName: 'demo-resume.docx' },
  });
  if (!fakeResume) {
    await prisma.resume.create({
      data: {
        profileId: profile.id,
        fileName: 'demo-resume.docx',
        objectKey: `demo/${freelancer.id}/resume-placeholder.docx`,
        mimeType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        extractedText:
          'Linh Nguyen is a computer science student and backend developer. Skills include TypeScript, NestJS, PostgreSQL, Prisma, REST API design, authentication, testing, and technical documentation. Project experience includes building a scheduling service and a student job marketplace.',
      },
    });
  }

  for (const [userId, type, title, body] of [
    [
      client.id,
      'NEW_PROPOSAL',
      'New proposal received',
      'A freelancer applied to your appointment management API job.',
    ],
    [
      freelancer.id,
      'PROPOSAL_ACCEPTED',
      'Proposal accepted',
      'Your appointment management API proposal was accepted.',
    ],
    [
      freelancer.id,
      'NEW_MESSAGE',
      'New message',
      'Welcome! Please share your implementation plan here.',
    ],
  ]) {
    const existing = await prisma.notification.findFirst({
      where: { userId, type, title },
    });
    if (!existing)
      await prisma.notification.create({ data: { userId, type, title, body } });
  }
  console.log(
    `Seed complete: ${savedJobs.length} jobs, ${seededApplications} applications, ${seededProposals} proposals, and ${candidateAccounts.length} candidate accounts.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
