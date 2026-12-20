-- Tìm Việc Làm accounts now authenticate only through verified Google or GitHub identities.
ALTER TABLE "User" DROP COLUMN "passwordHash";

DROP TABLE "VerificationToken";
DROP TYPE "VerificationPurpose";
