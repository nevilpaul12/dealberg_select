-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "WalletEntryType" ADD VALUE 'CATALOG';
ALTER TYPE "WalletEntryType" ADD VALUE 'COUPON';

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "wallet_discount" DECIMAL(12,2) NOT NULL DEFAULT 0;

