-- CreateEnum
CREATE TYPE "Payer" AS ENUM ('EMPLOYEE', 'COMPANY', 'DEALBERG');

-- CreateEnum
CREATE TYPE "LedgerType" AS ENUM ('PURCHASE', 'DISCOUNT', 'CASHBACK', 'REIMBURSEMENT');

-- CreateEnum
CREATE TYPE "WalletEntryType" AS ENUM ('EARNED', 'REDEEMED', 'RESTORED', 'REVERSED');

-- CreateEnum
CREATE TYPE "PurchaseType" AS ENUM ('STANDARD', 'BYOD');

-- CreateEnum
CREATE TYPE "ByodMode" AS ENUM ('OFF', 'FULL', 'MAX_AMOUNT', 'PERCENT');

-- CreateEnum
CREATE TYPE "ReimbursementStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'PAID', 'CANCELLED', 'RECOVERY_DUE');

-- CreateEnum
CREATE TYPE "ChallengeStatus" AS ENUM ('SUBMITTED', 'APPROVED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "EmailStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- AlterTable
ALTER TABLE "catalogs" ADD COLUMN     "cashback_max" DECIMAL(12,2),
ADD COLUMN     "cashback_percent" DECIMAL(5,2);

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "cashback_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "cashback_payer" "Payer",
ADD COLUMN     "price_challenge_id" BIGINT;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "byod_mode" "ByodMode",
ADD COLUMN     "byod_value" DECIMAL(12,2),
ADD COLUMN     "carrier" VARCHAR(80),
ADD COLUMN     "org_id" BIGINT,
ADD COLUMN     "purchase_type" "PurchaseType" NOT NULL DEFAULT 'STANDARD',
ADD COLUMN     "refund_due" DECIMAL(12,2),
ADD COLUMN     "tracking_number" VARCHAR(80),
ADD COLUMN     "tracking_url" VARCHAR(500),
ADD COLUMN     "wallet_used" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "byod_mode" "ByodMode" NOT NULL DEFAULT 'OFF',
ADD COLUMN     "byod_value" DECIMAL(12,2),
ADD COLUMN     "cashback_max" DECIMAL(12,2),
ADD COLUMN     "cashback_percent" DECIMAL(5,2);

-- CreateTable
CREATE TABLE "ledger_entries" (
    "id" BIGSERIAL NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "type" "LedgerType" NOT NULL,
    "payer" "Payer" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "org_id" BIGINT,
    "user_id" BIGINT NOT NULL,
    "order_id" BIGINT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_entries" (
    "id" BIGSERIAL NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "type" "WalletEntryType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "user_id" BIGINT NOT NULL,
    "order_id" BIGINT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wallet_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reimbursements" (
    "id" BIGSERIAL NOT NULL,
    "order_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,
    "org_id" BIGINT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "ReimbursementStatus" NOT NULL DEFAULT 'REQUESTED',
    "note" VARCHAR(300),
    "reference" VARCHAR(100),
    "decided_by_id" BIGINT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reimbursements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_challenges" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "org_id" BIGINT,
    "product_id" BIGINT NOT NULL,
    "product_name" VARCHAR(200) NOT NULL,
    "image_url" VARCHAR(500),
    "quantity" INTEGER NOT NULL,
    "our_unit_price" DECIMAL(12,2) NOT NULL,
    "competitor_url" VARCHAR(1000) NOT NULL,
    "status" "ChallengeStatus" NOT NULL DEFAULT 'SUBMITTED',
    "approved_price" DECIMAL(12,2),
    "offer_valid_until" TIMESTAMP(3),
    "reject_reason" VARCHAR(300),
    "reviewed_by_id" BIGINT,
    "sla_due_at" TIMESTAMP(3) NOT NULL,
    "responded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_outbox" (
    "id" BIGSERIAL NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "to" VARCHAR(150) NOT NULL,
    "subject" VARCHAR(200) NOT NULL,
    "body" TEXT NOT NULL,
    "status" "EmailStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "next_attempt_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_error" VARCHAR(500),
    "sent_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ledger_entries_key_key" ON "ledger_entries"("key");

-- CreateIndex
CREATE INDEX "ledger_entries_org_id_created_at_idx" ON "ledger_entries"("org_id", "created_at");

-- CreateIndex
CREATE INDEX "ledger_entries_user_id_created_at_idx" ON "ledger_entries"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "ledger_entries_order_id_idx" ON "ledger_entries"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "wallet_entries_key_key" ON "wallet_entries"("key");

-- CreateIndex
CREATE INDEX "wallet_entries_user_id_created_at_idx" ON "wallet_entries"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "wallet_entries_order_id_idx" ON "wallet_entries"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "reimbursements_order_id_key" ON "reimbursements"("order_id");

-- CreateIndex
CREATE INDEX "reimbursements_org_id_status_idx" ON "reimbursements"("org_id", "status");

-- CreateIndex
CREATE INDEX "price_challenges_status_sla_due_at_idx" ON "price_challenges"("status", "sla_due_at");

-- CreateIndex
CREATE INDEX "price_challenges_user_id_created_at_idx" ON "price_challenges"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "email_outbox_key_key" ON "email_outbox"("key");

-- CreateIndex
CREATE INDEX "email_outbox_status_next_attempt_at_idx" ON "email_outbox"("status", "next_attempt_at");

-- CreateIndex
CREATE INDEX "order_items_price_challenge_id_idx" ON "order_items"("price_challenge_id");

-- CreateIndex
CREATE INDEX "orders_org_id_placed_at_idx" ON "orders"("org_id", "placed_at");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_price_challenge_id_fkey" FOREIGN KEY ("price_challenge_id") REFERENCES "price_challenges"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wallet_entries" ADD CONSTRAINT "wallet_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wallet_entries" ADD CONSTRAINT "wallet_entries_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reimbursements" ADD CONSTRAINT "reimbursements_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reimbursements" ADD CONSTRAINT "reimbursements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reimbursements" ADD CONSTRAINT "reimbursements_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reimbursements" ADD CONSTRAINT "reimbursements_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_challenges" ADD CONSTRAINT "price_challenges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_challenges" ADD CONSTRAINT "price_challenges_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_challenges" ADD CONSTRAINT "price_challenges_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Existing orders belong to the company their buyer is in now.
UPDATE "orders" SET "org_id" = u."org_id" FROM "users" u WHERE u."id" = "orders"."user_id";
