-- AlterTable
ALTER TABLE "coupons" ADD COLUMN     "all_products" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "min_total" DECIMAL(12,2);

-- CreateTable
CREATE TABLE "coupon_catalogs" (
    "coupon_id" BIGINT NOT NULL,
    "catalog_id" BIGINT NOT NULL,

    CONSTRAINT "coupon_catalogs_pkey" PRIMARY KEY ("coupon_id","catalog_id")
);

-- CreateIndex
CREATE INDEX "coupon_catalogs_catalog_id_idx" ON "coupon_catalogs"("catalog_id");

-- AddForeignKey
ALTER TABLE "coupon_catalogs" ADD CONSTRAINT "coupon_catalogs_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "coupons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_catalogs" ADD CONSTRAINT "coupon_catalogs_catalog_id_fkey" FOREIGN KEY ("catalog_id") REFERENCES "catalogs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

