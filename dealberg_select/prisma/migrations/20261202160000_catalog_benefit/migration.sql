-- CreateEnum
CREATE TYPE "CatalogBenefit" AS ENUM ('PER_PRODUCT', 'DISCOUNT', 'COUPON', 'NONE');

-- AlterTable. Catalogs that already exist keep their per-product offers; new ones default to NONE.
ALTER TABLE "catalogs" ADD COLUMN     "benefit" "CatalogBenefit" NOT NULL DEFAULT 'PER_PRODUCT',
ADD COLUMN     "coupon_id" BIGINT,
ADD COLUMN     "discount_percent" DECIMAL(5,2);
ALTER TABLE "catalogs" ALTER COLUMN "benefit" SET DEFAULT 'NONE';

-- AlterTable
ALTER TABLE "catalog_products" ALTER COLUMN "type" DROP NOT NULL,
ALTER COLUMN "value" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "catalogs_coupon_id_idx" ON "catalogs"("coupon_id");

-- AddForeignKey
ALTER TABLE "catalogs" ADD CONSTRAINT "catalogs_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "coupons"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
