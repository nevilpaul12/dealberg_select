-- AlterEnum
BEGIN;
CREATE TYPE "WalletEntryType_new" AS ENUM ('EARNED', 'REDEEMED', 'RESTORED', 'REVERSED');
ALTER TABLE "wallet_entries" ALTER COLUMN "type" TYPE "WalletEntryType_new" USING ("type"::text::"WalletEntryType_new");
ALTER TYPE "WalletEntryType" RENAME TO "WalletEntryType_old";
ALTER TYPE "WalletEntryType_new" RENAME TO "WalletEntryType";
DROP TYPE "public"."WalletEntryType_old";
COMMIT;

-- AlterTable
ALTER TABLE "order_items" DROP COLUMN "wallet_discount";

