-- CreateEnum
CREATE TYPE "AdminAccess" AS ENUM ('FULL', 'VIEW');

-- CreateEnum
CREATE TYPE "ProductRequestStatus" AS ENUM ('NEW', 'REVIEWING', 'ADDED', 'DECLINED');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "TicketCategory" AS ENUM ('ORDER', 'PAYMENT', 'DELIVERY', 'ACCOUNT', 'PRODUCT', 'OTHER');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "admin_access" "AdminAccess" NOT NULL DEFAULT 'FULL';

-- CreateTable
CREATE TABLE "product_requests" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "org_id" BIGINT,
    "product_name" VARCHAR(200) NOT NULL,
    "brand" VARCHAR(100),
    "product_url" VARCHAR(1000),
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "notes" VARCHAR(1000),
    "status" "ProductRequestStatus" NOT NULL DEFAULT 'NEW',
    "admin_note" VARCHAR(1000),
    "handled_by_id" BIGINT,
    "handled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_tickets" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "org_id" BIGINT,
    "order_id" BIGINT,
    "category" "TicketCategory" NOT NULL DEFAULT 'OTHER',
    "subject" VARCHAR(150) NOT NULL,
    "message" VARCHAR(5000) NOT NULL,
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "resolution" VARCHAR(2000),
    "handled_by_id" BIGINT,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "product_requests_status_created_at_idx" ON "product_requests"("status", "created_at");

-- CreateIndex
CREATE INDEX "product_requests_org_id_created_at_idx" ON "product_requests"("org_id", "created_at");

-- CreateIndex
CREATE INDEX "product_requests_user_id_created_at_idx" ON "product_requests"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "support_tickets_status_created_at_idx" ON "support_tickets"("status", "created_at");

-- CreateIndex
CREATE INDEX "support_tickets_org_id_created_at_idx" ON "support_tickets"("org_id", "created_at");

-- CreateIndex
CREATE INDEX "support_tickets_user_id_created_at_idx" ON "support_tickets"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "product_requests" ADD CONSTRAINT "product_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_requests" ADD CONSTRAINT "product_requests_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_requests" ADD CONSTRAINT "product_requests_handled_by_id_fkey" FOREIGN KEY ("handled_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_handled_by_id_fkey" FOREIGN KEY ("handled_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
