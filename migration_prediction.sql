-- Migration: Add prediction scoring fields and legalDelivery
-- This migration adds actualRuns, actualBucket, and scoredAt to the Prediction table,
-- and adds legalDelivery column to the Ball table (if not already added)

-- Add actualRuns column to Prediction table (nullable)
ALTER TABLE "Prediction" ADD COLUMN "actualRuns" INTEGER;

-- Add actualBucket column to Prediction table (nullable)
ALTER TABLE "Prediction" ADD COLUMN "actualBucket" VARCHAR;

-- Add scoredAt column to Prediction table (nullable)
ALTER TABLE "Prediction" ADD COLUMN "scoredAt" TIMESTAMP;

-- legalDelivery column should already exist from previous migration
-- ALTER TABLE "Ball" ADD COLUMN "legalDelivery" BOOLEAN NOT NULL DEFAULT true;
-- Commented out as legalDelivery was already added in Phase 6