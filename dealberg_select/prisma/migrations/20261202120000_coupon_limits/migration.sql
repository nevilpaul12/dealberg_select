-- AlterTable
ALTER TABLE "coupons" ADD COLUMN     "all_companies" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "max_discount" DECIMAL(12,2);

-- CreateTable
CREATE TABLE "coupon_companies" (
    "coupon_id" BIGINT NOT NULL,
    "org_id" BIGINT NOT NULL,

    CONSTRAINT "coupon_companies_pkey" PRIMARY KEY ("coupon_id","org_id")
);

-- CreateIndex
CREATE INDEX "coupon_companies_org_id_idx" ON "coupon_companies"("org_id");

-- AddForeignKey
ALTER TABLE "coupon_companies" ADD CONSTRAINT "coupon_companies_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "coupons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_companies" ADD CONSTRAINT "coupon_companies_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

