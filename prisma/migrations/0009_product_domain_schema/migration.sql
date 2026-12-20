BEGIN;

CREATE TYPE "OrganizationRole" AS ENUM ('OWNER', 'RECRUITER', 'HIRING_MANAGER');
CREATE TYPE "OrganizationMemberStatus" AS ENUM ('INVITED', 'ACTIVE', 'SUSPENDED', 'LEFT');
CREATE TYPE "WorkArrangement" AS ENUM ('ONSITE', 'HYBRID', 'REMOTE');
CREATE TYPE "WorkExperienceType" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'FREELANCE', 'INTERNSHIP', 'OTHER');
CREATE TYPE "EducationStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'PAUSED');
CREATE TYPE "CredentialVerificationStatus" AS ENUM ('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED');
CREATE TYPE "SavedSearchFrequency" AS ENUM ('INSTANT', 'DAILY', 'WEEKLY');
CREATE TYPE "JobAlertStatus" AS ENUM ('PENDING', 'QUEUED', 'SENT', 'FAILED');
CREATE TYPE "ResumeParseStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');
CREATE TYPE "CareerGoalStatus" AS ENUM ('ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED');
CREATE TYPE "LearningResourceType" AS ENUM ('COURSE', 'ARTICLE', 'VIDEO', 'BOOK', 'EXERCISE', 'PROJECT', 'OTHER');
CREATE TYPE "LearningPathSource" AS ENUM ('CURATED', 'AI_GENERATED', 'USER_CREATED');
CREATE TYPE "LearningPathStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "LearningEnrollmentStatus" AS ENUM ('ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED');
CREATE TYPE "LearningProgressStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED');
CREATE TYPE "LearningActivityType" AS ENUM ('STARTED', 'PROGRESS_UPDATED', 'COMPLETED', 'EVIDENCE_ADDED', 'NOTE_ADDED');
CREATE TYPE "SkillAssessmentSource" AS ENUM ('SELF', 'QUIZ', 'AI', 'EMPLOYER');
CREATE TYPE "SkillAssessmentStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED');

ALTER TYPE "JobStatus" ADD VALUE 'PAUSED';
ALTER TYPE "JobStatus" ADD VALUE 'EXPIRED';

ALTER TABLE "FreelancerSkill"
  ADD COLUMN "yearsExperience" DECIMAL(4,1),
  ADD COLUMN "lastUsedAt" TIMESTAMP(3) WITH TIME ZONE,
  ADD COLUMN "verificationStatus" "CredentialVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "JobSkill"
  ADD COLUMN "isRequired" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "minimumLevel" INTEGER,
  ADD COLUMN "importance" DECIMAL(4,3) NOT NULL DEFAULT 1;
ALTER TABLE "ClientProfile" ADD COLUMN "organizationId" UUID;
ALTER TABLE "Job"
  ADD COLUMN "organizationId" UUID,
  ADD COLUMN "createdByUserId" UUID,
  ADD COLUMN "languageCode" VARCHAR(10),
  ADD COLUMN "publishedAt" TIMESTAMP(3) WITH TIME ZONE,
  ADD COLUMN "closesAt" TIMESTAMP(3) WITH TIME ZONE,
  ADD COLUMN "closedAt" TIMESTAMP(3) WITH TIME ZONE;
ALTER TABLE "HiringApplication"
  ADD COLUMN "applicantProfileId" UUID,
  ADD COLUMN "resumeVersionId" UUID;

CREATE TABLE "Organization" (
  "id" UUID NOT NULL,
  "slug" VARCHAR(160) NOT NULL,
  "name" VARCHAR(180) NOT NULL,
  "legalName" VARCHAR(240),
  "description" TEXT NOT NULL DEFAULT '',
  "website" VARCHAR(2048),
  "logoUrl" VARCHAR(2048),
  "industry" VARCHAR(120),
  "sizeBand" VARCHAR(40),
  "countryCode" CHAR(2),
  "verificationStatus" "CompanyVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Organization_slug_key" ON "Organization"("slug");
CREATE INDEX "Organization_verificationStatus_createdAt_idx" ON "Organization"("verificationStatus", "createdAt");

CREATE TABLE "OrganizationMembership" (
  "id" UUID NOT NULL,
  "organizationId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "role" "OrganizationRole" NOT NULL DEFAULT 'RECRUITER',
  "status" "OrganizationMemberStatus" NOT NULL DEFAULT 'INVITED',
  "joinedAt" TIMESTAMP(3) WITH TIME ZONE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrganizationMembership_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "OrganizationMembership_organizationId_userId_key" ON "OrganizationMembership"("organizationId", "userId");
CREATE INDEX "OrganizationMembership_userId_status_idx" ON "OrganizationMembership"("userId", "status");
ALTER TABLE "OrganizationMembership" ADD CONSTRAINT "OrganizationMembership_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OrganizationMembership" ADD CONSTRAINT "OrganizationMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ClientProfile" ADD CONSTRAINT "ClientProfile_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Job" ADD CONSTRAINT "Job_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Job" ADD CONSTRAINT "Job_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Job_organizationId_createdAt_idx" ON "Job"("organizationId", "createdAt");

CREATE TABLE "SkillAlias" (
  "id" UUID NOT NULL,
  "skillId" UUID NOT NULL,
  "alias" VARCHAR(120) NOT NULL,
  "normalizedAlias" VARCHAR(120) NOT NULL,
  "locale" VARCHAR(10),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SkillAlias_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SkillAlias_normalizedAlias_key" ON "SkillAlias"("normalizedAlias");
CREATE INDEX "SkillAlias_skillId_idx" ON "SkillAlias"("skillId");
ALTER TABLE "SkillAlias" ADD CONSTRAINT "SkillAlias_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "Occupation" (
  "id" UUID NOT NULL,
  "code" VARCHAR(80) NOT NULL,
  "slug" VARCHAR(120) NOT NULL,
  "category" VARCHAR(100),
  "taxonomyVersion" VARCHAR(40) NOT NULL DEFAULT '1',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Occupation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Occupation_code_key" ON "Occupation"("code");
CREATE UNIQUE INDEX "Occupation_slug_key" ON "Occupation"("slug");
CREATE INDEX "Occupation_isActive_category_idx" ON "Occupation"("isActive", "category");

CREATE TABLE "OccupationLabel" (
  "id" UUID NOT NULL,
  "occupationId" UUID NOT NULL,
  "locale" VARCHAR(10) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "description" TEXT,
  CONSTRAINT "OccupationLabel_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "OccupationLabel_occupationId_locale_key" ON "OccupationLabel"("occupationId", "locale");
CREATE INDEX "OccupationLabel_locale_name_idx" ON "OccupationLabel"("locale", "name");
ALTER TABLE "OccupationLabel" ADD CONSTRAINT "OccupationLabel_occupationId_fkey" FOREIGN KEY ("occupationId") REFERENCES "Occupation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "OccupationSkill" (
  "occupationId" UUID NOT NULL,
  "skillId" UUID NOT NULL,
  "targetLevel" INTEGER NOT NULL DEFAULT 3,
  "importance" DECIMAL(4,3) NOT NULL DEFAULT 1,
  "isRequired" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "OccupationSkill_pkey" PRIMARY KEY ("occupationId", "skillId"),
  CONSTRAINT "OccupationSkill_targetLevel_check" CHECK ("targetLevel" BETWEEN 1 AND 5),
  CONSTRAINT "OccupationSkill_importance_check" CHECK ("importance" BETWEEN 0 AND 1)
);
CREATE INDEX "OccupationSkill_skillId_occupationId_idx" ON "OccupationSkill"("skillId", "occupationId");
ALTER TABLE "OccupationSkill" ADD CONSTRAINT "OccupationSkill_occupationId_fkey" FOREIGN KEY ("occupationId") REFERENCES "Occupation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OccupationSkill" ADD CONSTRAINT "OccupationSkill_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "WorkExperience" (
  "id" UUID NOT NULL,
  "profileId" UUID NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "companyName" VARCHAR(180) NOT NULL,
  "location" VARCHAR(180),
  "experienceType" "WorkExperienceType" NOT NULL DEFAULT 'FULL_TIME',
  "description" TEXT NOT NULL DEFAULT '',
  "startedOn" DATE NOT NULL,
  "endedOn" DATE,
  "isCurrent" BOOLEAN NOT NULL DEFAULT false,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WorkExperience_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WorkExperience_date_range_check" CHECK ("endedOn" IS NULL OR "endedOn" >= "startedOn"),
  CONSTRAINT "WorkExperience_current_check" CHECK (NOT "isCurrent" OR "endedOn" IS NULL)
);
CREATE INDEX "WorkExperience_profileId_startedOn_idx" ON "WorkExperience"("profileId", "startedOn");
ALTER TABLE "WorkExperience" ADD CONSTRAINT "WorkExperience_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "FreelancerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Education" (
  "id" UUID NOT NULL,
  "profileId" UUID NOT NULL,
  "institution" VARCHAR(180) NOT NULL,
  "degree" VARCHAR(120),
  "fieldOfStudy" VARCHAR(160),
  "description" TEXT NOT NULL DEFAULT '',
  "startedOn" DATE,
  "endedOn" DATE,
  "status" "EducationStatus" NOT NULL DEFAULT 'COMPLETED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Education_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Education_date_range_check" CHECK ("startedOn" IS NULL OR "endedOn" IS NULL OR "endedOn" >= "startedOn")
);
CREATE INDEX "Education_profileId_endedOn_idx" ON "Education"("profileId", "endedOn");
ALTER TABLE "Education" ADD CONSTRAINT "Education_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "FreelancerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Credential" (
  "id" UUID NOT NULL,
  "profileId" UUID NOT NULL,
  "name" VARCHAR(180) NOT NULL,
  "issuer" VARCHAR(180) NOT NULL,
  "credentialCode" VARCHAR(160),
  "credentialUrl" VARCHAR(2048),
  "issuedOn" DATE,
  "expiresOn" DATE,
  "verificationStatus" "CredentialVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
  "verifiedAt" TIMESTAMP(3) WITH TIME ZONE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Credential_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Credential_date_range_check" CHECK ("issuedOn" IS NULL OR "expiresOn" IS NULL OR "expiresOn" >= "issuedOn")
);
CREATE INDEX "Credential_profileId_verificationStatus_idx" ON "Credential"("profileId", "verificationStatus");
ALTER TABLE "Credential" ADD CONSTRAINT "Credential_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "FreelancerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CandidatePreference" (
  "id" UUID NOT NULL,
  "profileId" UUID NOT NULL,
  "workArrangements" "WorkArrangement"[] NOT NULL DEFAULT ARRAY[]::"WorkArrangement"[],
  "employmentTypes" "EmploymentType"[] NOT NULL DEFAULT ARRAY[]::"EmploymentType"[],
  "salaryMin" DECIMAL(12,2),
  "salaryMax" DECIMAL(12,2),
  "currency" CHAR(3) NOT NULL DEFAULT 'VND',
  "preferredLocation" VARCHAR(180),
  "isOpenToWork" BOOLEAN NOT NULL DEFAULT true,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CandidatePreference_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CandidatePreference_salary_range_check" CHECK (("salaryMin" IS NULL OR "salaryMin" >= 0) AND ("salaryMax" IS NULL OR "salaryMax" >= 0) AND ("salaryMin" IS NULL OR "salaryMax" IS NULL OR "salaryMin" <= "salaryMax"))
);
CREATE UNIQUE INDEX "CandidatePreference_profileId_key" ON "CandidatePreference"("profileId");
ALTER TABLE "CandidatePreference" ADD CONSTRAINT "CandidatePreference_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "FreelancerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CandidateTargetRole" (
  "profileId" UUID NOT NULL,
  "occupationId" UUID NOT NULL,
  "priority" INTEGER NOT NULL DEFAULT 1,
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CandidateTargetRole_pkey" PRIMARY KEY ("profileId", "occupationId"),
  CONSTRAINT "CandidateTargetRole_priority_check" CHECK ("priority" > 0)
);
CREATE INDEX "CandidateTargetRole_occupationId_priority_idx" ON "CandidateTargetRole"("occupationId", "priority");
ALTER TABLE "CandidateTargetRole" ADD CONSTRAINT "CandidateTargetRole_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "FreelancerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CandidateTargetRole" ADD CONSTRAINT "CandidateTargetRole_occupationId_fkey" FOREIGN KEY ("occupationId") REFERENCES "Occupation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "JobLocation" (
  "id" UUID NOT NULL,
  "jobId" UUID NOT NULL,
  "countryCode" CHAR(2) NOT NULL,
  "region" VARCHAR(120),
  "city" VARCHAR(120),
  "timezone" VARCHAR(64),
  "workArrangement" "WorkArrangement" NOT NULL,
  "latitude" DECIMAL(9,6),
  "longitude" DECIMAL(9,6),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "JobLocation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "JobLocation_latitude_check" CHECK ("latitude" IS NULL OR "latitude" BETWEEN -90 AND 90),
  CONSTRAINT "JobLocation_longitude_check" CHECK ("longitude" IS NULL OR "longitude" BETWEEN -180 AND 180)
);
CREATE INDEX "JobLocation_countryCode_city_idx" ON "JobLocation"("countryCode", "city");
CREATE INDEX "JobLocation_jobId_workArrangement_idx" ON "JobLocation"("jobId", "workArrangement");
ALTER TABLE "JobLocation" ADD CONSTRAINT "JobLocation_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "JobStatusEvent" (
  "id" UUID NOT NULL,
  "jobId" UUID NOT NULL,
  "actorUserId" UUID,
  "fromStatus" "JobStatus",
  "toStatus" "JobStatus" NOT NULL,
  "reason" VARCHAR(500),
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "JobStatusEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "JobStatusEvent_jobId_createdAt_idx" ON "JobStatusEvent"("jobId", "createdAt");
CREATE INDEX "JobStatusEvent_actorUserId_createdAt_idx" ON "JobStatusEvent"("actorUserId", "createdAt");
ALTER TABLE "JobStatusEvent" ADD CONSTRAINT "JobStatusEvent_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "JobStatusEvent" ADD CONSTRAINT "JobStatusEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "SavedSearch" (
  "id" UUID NOT NULL,
  "profileId" UUID NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "query" VARCHAR(240),
  "category" "JobCategory",
  "contractType" "ContractType",
  "employmentType" "EmploymentType",
  "workArrangement" "WorkArrangement",
  "location" VARCHAR(180),
  "salaryMin" DECIMAL(12,2),
  "salaryMax" DECIMAL(12,2),
  "budgetMin" DECIMAL(12,2),
  "budgetMax" DECIMAL(12,2),
  "currency" CHAR(3),
  "alertFrequency" "SavedSearchFrequency",
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "lastRunAt" TIMESTAMP(3) WITH TIME ZONE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SavedSearch_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SavedSearch_salary_range_check" CHECK (("salaryMin" IS NULL OR "salaryMin" >= 0) AND ("salaryMax" IS NULL OR "salaryMax" >= 0) AND ("salaryMin" IS NULL OR "salaryMax" IS NULL OR "salaryMin" <= "salaryMax")),
  CONSTRAINT "SavedSearch_budget_range_check" CHECK (("budgetMin" IS NULL OR "budgetMin" >= 0) AND ("budgetMax" IS NULL OR "budgetMax" >= 0) AND ("budgetMin" IS NULL OR "budgetMax" IS NULL OR "budgetMin" <= "budgetMax"))
);
CREATE UNIQUE INDEX "SavedSearch_profileId_name_key" ON "SavedSearch"("profileId", "name");
CREATE INDEX "SavedSearch_profileId_isActive_createdAt_idx" ON "SavedSearch"("profileId", "isActive", "createdAt");
CREATE INDEX "SavedSearch_isActive_alertFrequency_lastRunAt_idx" ON "SavedSearch"("isActive", "alertFrequency", "lastRunAt");
ALTER TABLE "SavedSearch" ADD CONSTRAINT "SavedSearch_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "FreelancerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "SavedSearchSkill" (
  "savedSearchId" UUID NOT NULL,
  "skillId" UUID NOT NULL,
  CONSTRAINT "SavedSearchSkill_pkey" PRIMARY KEY ("savedSearchId", "skillId")
);
CREATE INDEX "SavedSearchSkill_skillId_savedSearchId_idx" ON "SavedSearchSkill"("skillId", "savedSearchId");
ALTER TABLE "SavedSearchSkill" ADD CONSTRAINT "SavedSearchSkill_savedSearchId_fkey" FOREIGN KEY ("savedSearchId") REFERENCES "SavedSearch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SavedSearchSkill" ADD CONSTRAINT "SavedSearchSkill_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "JobAlertDelivery" (
  "id" UUID NOT NULL,
  "savedSearchId" UUID NOT NULL,
  "jobId" UUID NOT NULL,
  "idempotencyKey" VARCHAR(200) NOT NULL,
  "status" "JobAlertStatus" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "lastError" TEXT,
  "nextAttemptAt" TIMESTAMP(3) WITH TIME ZONE,
  "sentAt" TIMESTAMP(3) WITH TIME ZONE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "JobAlertDelivery_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "JobAlertDelivery_attempts_check" CHECK ("attempts" >= 0)
);
CREATE UNIQUE INDEX "JobAlertDelivery_idempotencyKey_key" ON "JobAlertDelivery"("idempotencyKey");
CREATE UNIQUE INDEX "JobAlertDelivery_savedSearchId_jobId_key" ON "JobAlertDelivery"("savedSearchId", "jobId");
CREATE INDEX "JobAlertDelivery_status_nextAttemptAt_createdAt_idx" ON "JobAlertDelivery"("status", "nextAttemptAt", "createdAt");
ALTER TABLE "JobAlertDelivery" ADD CONSTRAINT "JobAlertDelivery_savedSearchId_fkey" FOREIGN KEY ("savedSearchId") REFERENCES "SavedSearch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "JobAlertDelivery" ADD CONSTRAINT "JobAlertDelivery_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "ResumeVersion" (
  "id" UUID NOT NULL,
  "resumeId" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "fileName" VARCHAR(255) NOT NULL,
  "objectKey" VARCHAR(1024) NOT NULL,
  "mimeType" VARCHAR(120) NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "sha256" CHAR(64) NOT NULL,
  "extractedText" TEXT,
  "parserVersion" VARCHAR(80),
  "parseStatus" "ResumeParseStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ResumeVersion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ResumeVersion_version_check" CHECK ("version" > 0),
  CONSTRAINT "ResumeVersion_sizeBytes_check" CHECK ("sizeBytes" > 0)
);
CREATE UNIQUE INDEX "ResumeVersion_objectKey_key" ON "ResumeVersion"("objectKey");
CREATE UNIQUE INDEX "ResumeVersion_resumeId_version_key" ON "ResumeVersion"("resumeId", "version");
CREATE INDEX "ResumeVersion_resumeId_createdAt_idx" ON "ResumeVersion"("resumeId", "createdAt");
ALTER TABLE "ResumeVersion" ADD CONSTRAINT "ResumeVersion_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "Resume"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HiringApplication" ADD CONSTRAINT "HiringApplication_applicantProfileId_fkey" FOREIGN KEY ("applicantProfileId") REFERENCES "FreelancerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "HiringApplication" ADD CONSTRAINT "HiringApplication_resumeVersionId_fkey" FOREIGN KEY ("resumeVersionId") REFERENCES "ResumeVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "HiringApplication_applicantProfileId_createdAt_idx" ON "HiringApplication"("applicantProfileId", "createdAt");

CREATE TABLE "ApplicationEvent" (
  "id" UUID NOT NULL,
  "applicationId" UUID NOT NULL,
  "actorUserId" UUID,
  "fromStatus" "ApplicationStatus",
  "toStatus" "ApplicationStatus" NOT NULL,
  "note" VARCHAR(1000),
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApplicationEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ApplicationEvent_applicationId_createdAt_idx" ON "ApplicationEvent"("applicationId", "createdAt");
CREATE INDEX "ApplicationEvent_actorUserId_createdAt_idx" ON "ApplicationEvent"("actorUserId", "createdAt");
ALTER TABLE "ApplicationEvent" ADD CONSTRAINT "ApplicationEvent_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "HiringApplication"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ApplicationEvent" ADD CONSTRAINT "ApplicationEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "ApplicationNote" (
  "id" UUID NOT NULL,
  "applicationId" UUID NOT NULL,
  "authorUserId" UUID NOT NULL,
  "body" TEXT NOT NULL,
  "visibleToApplicant" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApplicationNote_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ApplicationNote_applicationId_createdAt_idx" ON "ApplicationNote"("applicationId", "createdAt");
CREATE INDEX "ApplicationNote_authorUserId_createdAt_idx" ON "ApplicationNote"("authorUserId", "createdAt");
ALTER TABLE "ApplicationNote" ADD CONSTRAINT "ApplicationNote_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "HiringApplication"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ApplicationNote" ADD CONSTRAINT "ApplicationNote_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "CareerGoal" (
  "id" UUID NOT NULL,
  "profileId" UUID NOT NULL,
  "occupationId" UUID,
  "customTargetRole" VARCHAR(160),
  "targetDate" DATE,
  "status" "CareerGoalStatus" NOT NULL DEFAULT 'ACTIVE',
  "startedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3) WITH TIME ZONE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CareerGoal_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CareerGoal_profileId_status_createdAt_idx" ON "CareerGoal"("profileId", "status", "createdAt");
CREATE INDEX "CareerGoal_occupationId_status_idx" ON "CareerGoal"("occupationId", "status");
ALTER TABLE "CareerGoal" ADD CONSTRAINT "CareerGoal_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "FreelancerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CareerGoal" ADD CONSTRAINT "CareerGoal_occupationId_fkey" FOREIGN KEY ("occupationId") REFERENCES "Occupation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "LearningResource" (
  "id" UUID NOT NULL,
  "provider" VARCHAR(100) NOT NULL,
  "externalId" VARCHAR(200),
  "resourceType" "LearningResourceType" NOT NULL,
  "title" VARCHAR(240) NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "canonicalUrl" VARCHAR(2048) NOT NULL,
  "languageCode" VARCHAR(10) NOT NULL DEFAULT 'vi',
  "durationMinutes" INTEGER,
  "isFree" BOOLEAN NOT NULL DEFAULT true,
  "price" DECIMAL(12,2),
  "currency" CHAR(3),
  "sourceCheckedAt" TIMESTAMP(3) WITH TIME ZONE,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LearningResource_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LearningResource_duration_check" CHECK ("durationMinutes" IS NULL OR "durationMinutes" > 0),
  CONSTRAINT "LearningResource_price_check" CHECK ("price" IS NULL OR "price" >= 0)
);
CREATE UNIQUE INDEX "LearningResource_provider_externalId_key" ON "LearningResource"("provider", "externalId");
CREATE INDEX "LearningResource_resourceType_isActive_languageCode_idx" ON "LearningResource"("resourceType", "isActive", "languageCode");

CREATE TABLE "LearningPath" (
  "id" UUID NOT NULL,
  "slug" VARCHAR(160) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "source" "LearningPathSource" NOT NULL DEFAULT 'CURATED',
  "status" "LearningPathStatus" NOT NULL DEFAULT 'DRAFT',
  "targetOccupationId" UUID,
  "createdByUserId" UUID,
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "publishedAt" TIMESTAMP(3) WITH TIME ZONE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LearningPath_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LearningPath_version_check" CHECK ("version" > 0)
);
CREATE UNIQUE INDEX "LearningPath_slug_version_key" ON "LearningPath"("slug", "version");
CREATE INDEX "LearningPath_targetOccupationId_status_idx" ON "LearningPath"("targetOccupationId", "status");
CREATE INDEX "LearningPath_status_publishedAt_idx" ON "LearningPath"("status", "publishedAt");
ALTER TABLE "LearningPath" ADD CONSTRAINT "LearningPath_targetOccupationId_fkey" FOREIGN KEY ("targetOccupationId") REFERENCES "Occupation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LearningPath" ADD CONSTRAINT "LearningPath_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "LearningPathStep" (
  "id" UUID NOT NULL,
  "learningPathId" UUID NOT NULL,
  "position" INTEGER NOT NULL,
  "skillId" UUID NOT NULL,
  "resourceId" UUID,
  "title" VARCHAR(200) NOT NULL,
  "objective" TEXT NOT NULL DEFAULT '',
  "estimatedMinutes" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LearningPathStep_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LearningPathStep_position_check" CHECK ("position" >= 0),
  CONSTRAINT "LearningPathStep_estimatedMinutes_check" CHECK ("estimatedMinutes" IS NULL OR "estimatedMinutes" > 0)
);
CREATE UNIQUE INDEX "LearningPathStep_learningPathId_position_key" ON "LearningPathStep"("learningPathId", "position");
CREATE INDEX "LearningPathStep_skillId_learningPathId_idx" ON "LearningPathStep"("skillId", "learningPathId");
CREATE INDEX "LearningPathStep_resourceId_idx" ON "LearningPathStep"("resourceId");
ALTER TABLE "LearningPathStep" ADD CONSTRAINT "LearningPathStep_learningPathId_fkey" FOREIGN KEY ("learningPathId") REFERENCES "LearningPath"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LearningPathStep" ADD CONSTRAINT "LearningPathStep_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LearningPathStep" ADD CONSTRAINT "LearningPathStep_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "LearningResource"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "LearningEnrollment" (
  "id" UUID NOT NULL,
  "profileId" UUID NOT NULL,
  "learningPathId" UUID NOT NULL,
  "careerGoalId" UUID,
  "attemptNo" INTEGER NOT NULL DEFAULT 1,
  "status" "LearningEnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
  "startedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3) WITH TIME ZONE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LearningEnrollment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LearningEnrollment_attemptNo_check" CHECK ("attemptNo" > 0)
);
CREATE UNIQUE INDEX "LearningEnrollment_profileId_learningPathId_attemptNo_key" ON "LearningEnrollment"("profileId", "learningPathId", "attemptNo");
CREATE INDEX "LearningEnrollment_profileId_status_createdAt_idx" ON "LearningEnrollment"("profileId", "status", "createdAt");
CREATE INDEX "LearningEnrollment_learningPathId_status_idx" ON "LearningEnrollment"("learningPathId", "status");
ALTER TABLE "LearningEnrollment" ADD CONSTRAINT "LearningEnrollment_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "FreelancerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LearningEnrollment" ADD CONSTRAINT "LearningEnrollment_learningPathId_fkey" FOREIGN KEY ("learningPathId") REFERENCES "LearningPath"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LearningEnrollment" ADD CONSTRAINT "LearningEnrollment_careerGoalId_fkey" FOREIGN KEY ("careerGoalId") REFERENCES "CareerGoal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "LearningProgress" (
  "id" UUID NOT NULL,
  "enrollmentId" UUID NOT NULL,
  "learningPathStepId" UUID NOT NULL,
  "status" "LearningProgressStatus" NOT NULL DEFAULT 'NOT_STARTED',
  "completionPercent" INTEGER NOT NULL DEFAULT 0,
  "minutesSpent" INTEGER NOT NULL DEFAULT 0,
  "startedAt" TIMESTAMP(3) WITH TIME ZONE,
  "completedAt" TIMESTAMP(3) WITH TIME ZONE,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LearningProgress_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LearningProgress_percent_check" CHECK ("completionPercent" BETWEEN 0 AND 100),
  CONSTRAINT "LearningProgress_minutes_check" CHECK ("minutesSpent" >= 0)
);
CREATE UNIQUE INDEX "LearningProgress_enrollmentId_learningPathStepId_key" ON "LearningProgress"("enrollmentId", "learningPathStepId");
CREATE INDEX "LearningProgress_enrollmentId_status_idx" ON "LearningProgress"("enrollmentId", "status");
ALTER TABLE "LearningProgress" ADD CONSTRAINT "LearningProgress_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "LearningEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LearningProgress" ADD CONSTRAINT "LearningProgress_learningPathStepId_fkey" FOREIGN KEY ("learningPathStepId") REFERENCES "LearningPathStep"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "LearningActivity" (
  "id" UUID NOT NULL,
  "learningProgressId" UUID NOT NULL,
  "activityType" "LearningActivityType" NOT NULL,
  "minutesDelta" INTEGER NOT NULL DEFAULT 0,
  "completionPercent" INTEGER,
  "note" VARCHAR(1000),
  "evidenceUrl" VARCHAR(2048),
  "occurredAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LearningActivity_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LearningActivity_minutes_check" CHECK ("minutesDelta" >= 0),
  CONSTRAINT "LearningActivity_percent_check" CHECK ("completionPercent" IS NULL OR "completionPercent" BETWEEN 0 AND 100)
);
CREATE INDEX "LearningActivity_learningProgressId_occurredAt_idx" ON "LearningActivity"("learningProgressId", "occurredAt");
ALTER TABLE "LearningActivity" ADD CONSTRAINT "LearningActivity_learningProgressId_fkey" FOREIGN KEY ("learningProgressId") REFERENCES "LearningProgress"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "SkillAssessment" (
  "id" UUID NOT NULL,
  "profileId" UUID NOT NULL,
  "source" "SkillAssessmentSource" NOT NULL,
  "status" "SkillAssessmentStatus" NOT NULL DEFAULT 'PENDING',
  "rubricVersion" VARCHAR(80),
  "modelVersion" VARCHAR(120),
  "overallScore" DECIMAL(5,2),
  "completedAt" TIMESTAMP(3) WITH TIME ZONE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SkillAssessment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SkillAssessment_overallScore_check" CHECK ("overallScore" IS NULL OR "overallScore" BETWEEN 0 AND 100)
);
CREATE INDEX "SkillAssessment_profileId_status_createdAt_idx" ON "SkillAssessment"("profileId", "status", "createdAt");
ALTER TABLE "SkillAssessment" ADD CONSTRAINT "SkillAssessment_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "FreelancerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "SkillAssessmentResult" (
  "id" UUID NOT NULL,
  "assessmentId" UUID NOT NULL,
  "skillId" UUID NOT NULL,
  "score" DECIMAL(5,2),
  "proficiencyLevel" INTEGER NOT NULL,
  "confidence" DECIMAL(5,4),
  "evidence" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SkillAssessmentResult_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SkillAssessmentResult_score_check" CHECK ("score" IS NULL OR "score" BETWEEN 0 AND 100),
  CONSTRAINT "SkillAssessmentResult_level_check" CHECK ("proficiencyLevel" BETWEEN 1 AND 5),
  CONSTRAINT "SkillAssessmentResult_confidence_check" CHECK ("confidence" IS NULL OR "confidence" BETWEEN 0 AND 1)
);
CREATE UNIQUE INDEX "SkillAssessmentResult_assessmentId_skillId_key" ON "SkillAssessmentResult"("assessmentId", "skillId");
CREATE INDEX "SkillAssessmentResult_skillId_createdAt_idx" ON "SkillAssessmentResult"("skillId", "createdAt");
ALTER TABLE "SkillAssessmentResult" ADD CONSTRAINT "SkillAssessmentResult_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "SkillAssessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SkillAssessmentResult" ADD CONSTRAINT "SkillAssessmentResult_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "FreelancerSkill" ADD CONSTRAINT "FreelancerSkill_yearsExperience_check" CHECK ("yearsExperience" IS NULL OR "yearsExperience" BETWEEN 0 AND 80);
ALTER TABLE "FreelancerSkill" ADD CONSTRAINT "FreelancerSkill_level_check" CHECK ("level" BETWEEN 1 AND 5);
ALTER TABLE "JobSkill" ADD CONSTRAINT "JobSkill_minimumLevel_check" CHECK ("minimumLevel" IS NULL OR "minimumLevel" BETWEEN 1 AND 5);
ALTER TABLE "JobSkill" ADD CONSTRAINT "JobSkill_importance_check" CHECK ("importance" BETWEEN 0 AND 1);
ALTER TABLE "Job" ADD CONSTRAINT "Job_close_after_publish_check" CHECK ("publishedAt" IS NULL OR "closesAt" IS NULL OR "closesAt" > "publishedAt");

COMMIT;
