-- Organisations have only two states now: ACTIVE (default, set on creation) and INACTIVE.
-- PENDING / SUSPENDED / REJECTED are gone. Safe here because the table was empty when this ran;
-- on a database with rows in those states, map them first (e.g. UPDATE ... SET status = 'ACTIVE').
-- AlterEnum
BEGIN;
CREATE TYPE "OrgStatus_new" AS ENUM ('ACTIVE', 'INACTIVE');
ALTER TABLE "public"."organizations" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "organizations" ALTER COLUMN "status" TYPE "OrgStatus_new" USING ("status"::text::"OrgStatus_new");
ALTER TYPE "OrgStatus" RENAME TO "OrgStatus_old";
ALTER TYPE "OrgStatus_new" RENAME TO "OrgStatus";
DROP TYPE "public"."OrgStatus_old";
ALTER TABLE "organizations" ALTER COLUMN "status" SET DEFAULT 'ACTIVE';
COMMIT;

-- AlterTable
ALTER TABLE "organizations" ALTER COLUMN "status" SET DEFAULT 'ACTIVE';

