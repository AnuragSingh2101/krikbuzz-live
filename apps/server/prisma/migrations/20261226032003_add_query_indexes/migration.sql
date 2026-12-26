-- CreateIndex
CREATE INDEX "Ball_matchId_innings_overNumber_idx" ON "Ball"("matchId", "innings", "overNumber");

-- CreateIndex
CREATE INDEX "ChatMessage_matchId_moderationStatus_createdAt_idx" ON "ChatMessage"("matchId", "moderationStatus", "createdAt");

-- CreateIndex
CREATE INDEX "Commentary_matchId_createdAt_idx" ON "Commentary"("matchId", "createdAt");

-- CreateIndex
CREATE INDEX "Prediction_matchId_innings_overNumber_idx" ON "Prediction"("matchId", "innings", "overNumber");
