-- Migration: Add legalDelivery column to Ball model
ALTER TABLE "Ball" ADD COLUMN "legalDelivery" BOOLEAN NOT NULL DEFAULT true;