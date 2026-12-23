-- Migration: Add legalDelivery column to Ball model
-- This migration adds a boolean column to track whether each ball is a legal delivery
ALTER TABLE "Ball" ADD COLUMN "legalDelivery" BOOLEAN NOT NULL DEFAULT true;