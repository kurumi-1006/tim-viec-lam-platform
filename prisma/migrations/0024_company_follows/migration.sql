CREATE TABLE "CompanyFollow" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "organizationId" UUID,
    "clientProfileId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompanyFollow_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CompanyFollow_exactly_one_company_target" CHECK (
      ("organizationId" IS NOT NULL AND "clientProfileId" IS NULL) OR
      ("organizationId" IS NULL AND "clientProfileId" IS NOT NULL)
    ),
    CONSTRAINT "CompanyFollow_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompanyFollow_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompanyFollow_clientProfileId_fkey" FOREIGN KEY ("clientProfileId") REFERENCES "ClientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "CompanyFollow_userId_organizationId_key" ON "CompanyFollow"("userId", "organizationId");
CREATE UNIQUE INDEX "CompanyFollow_userId_clientProfileId_key" ON "CompanyFollow"("userId", "clientProfileId");
CREATE INDEX "CompanyFollow_userId_createdAt_idx" ON "CompanyFollow"("userId", "createdAt");
CREATE INDEX "CompanyFollow_organizationId_idx" ON "CompanyFollow"("organizationId");
CREATE INDEX "CompanyFollow_clientProfileId_idx" ON "CompanyFollow"("clientProfileId");
