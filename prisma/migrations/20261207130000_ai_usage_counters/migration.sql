-- CreateTable
CREATE TABLE "ai_usage_counters" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "window" TEXT NOT NULL DEFAULT 'MONTHLY',
    "periodKey" TEXT NOT NULL,
    "tokens" INTEGER NOT NULL DEFAULT 0,
    "requests" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_usage_counters_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ai_usage_counters_empresaId_window_periodKey_key" ON "ai_usage_counters"("empresaId", "window", "periodKey");
