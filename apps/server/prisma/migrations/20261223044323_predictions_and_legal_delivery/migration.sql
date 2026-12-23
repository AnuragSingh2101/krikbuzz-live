-- AlterTable
ALTER TABLE "Ball" ADD COLUMN     "legalDelivery" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Prediction" ADD COLUMN     "actualBucket" TEXT,
ADD COLUMN     "actualRuns" INTEGER,
ADD COLUMN     "scoredAt" TIMESTAMP(3);
