-- CreateEnum
CREATE TYPE "OfferType" AS ENUM ('FIXED_PRICE', 'PERCENT_OFF');

-- CreateEnum
CREATE TYPE "AudienceTarget" AS ENUM ('EVERYONE', 'ORG', 'TEAM', 'USER');

-- CreateEnum
CREATE TYPE "LimitPeriod" AS ENUM ('MONTH', 'QUARTER', 'HALF_YEAR', 'YEAR');

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "catalog_id" BIGINT,
ADD COLUMN     "list_price" DECIMAL(12,2);

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "purchase_limit_period" "LimitPeriod",
ADD COLUMN     "purchase_limit_qty" INTEGER;

-- CreateTable
CREATE TABLE "catalogs" (
    "id" BIGSERIAL NOT NULL,
    "org_id" BIGINT,
    "name" VARCHAR(150) NOT NULL,
    "description" VARCHAR(500),
    "starts_at" TIMESTAMP(3),
    "ends_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "limit_qty" INTEGER,
    "limit_period" "LimitPeriod",
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "catalogs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog_products" (
    "catalog_id" BIGINT NOT NULL,
    "product_id" BIGINT NOT NULL,
    "type" "OfferType" NOT NULL,
    "value" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "catalog_products_pkey" PRIMARY KEY ("catalog_id","product_id")
);

-- CreateTable
CREATE TABLE "catalog_audiences" (
    "id" BIGSERIAL NOT NULL,
    "catalog_id" BIGINT NOT NULL,
    "target" "AudienceTarget" NOT NULL,
    "org_id" BIGINT,
    "team_id" BIGINT,
    "user_id" BIGINT,

    CONSTRAINT "catalog_audiences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "catalogs_org_id_is_active_idx" ON "catalogs"("org_id", "is_active");

-- CreateIndex
CREATE INDEX "catalog_products_product_id_idx" ON "catalog_products"("product_id");

-- CreateIndex
CREATE INDEX "catalog_audiences_catalog_id_idx" ON "catalog_audiences"("catalog_id");

-- CreateIndex
CREATE INDEX "catalog_audiences_org_id_idx" ON "catalog_audiences"("org_id");

-- CreateIndex
CREATE INDEX "catalog_audiences_team_id_idx" ON "catalog_audiences"("team_id");

-- CreateIndex
CREATE INDEX "catalog_audiences_user_id_idx" ON "catalog_audiences"("user_id");

-- CreateIndex
CREATE INDEX "order_items_catalog_id_idx" ON "order_items"("catalog_id");

-- AddForeignKey
ALTER TABLE "catalogs" ADD CONSTRAINT "catalogs_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_products" ADD CONSTRAINT "catalog_products_catalog_id_fkey" FOREIGN KEY ("catalog_id") REFERENCES "catalogs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_audiences" ADD CONSTRAINT "catalog_audiences_catalog_id_fkey" FOREIGN KEY ("catalog_id") REFERENCES "catalogs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_audiences" ADD CONSTRAINT "catalog_audiences_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_audiences" ADD CONSTRAINT "catalog_audiences_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_audiences" ADD CONSTRAINT "catalog_audiences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_catalog_id_fkey" FOREIGN KEY ("catalog_id") REFERENCES "catalogs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

