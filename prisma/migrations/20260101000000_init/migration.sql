-- CreateTable
CREATE TABLE "Ttn" (
    "id" SERIAL NOT NULL,
    "ttnNumber" TEXT NOT NULL,
    "telegramUserId" BIGINT NOT NULL,
    "telegramChatId" BIGINT NOT NULL,
    "recipientName" TEXT NOT NULL,
    "recipientPhone" TEXT NOT NULL,
    "cityName" TEXT NOT NULL,
    "cityRef" TEXT NOT NULL,
    "warehouseNumber" TEXT NOT NULL,
    "warehouseRef" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "cost" DECIMAL(12,2) NOT NULL,
    "weight" DECIMAL(8,3) NOT NULL,
    "payerType" TEXT NOT NULL,
    "cashOnDelivery" BOOLEAN NOT NULL,
    "rawRequest" JSONB NOT NULL,
    "rawResponse" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Ttn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NpRequestLog" (
    "id" SERIAL NOT NULL,
    "method" TEXT NOT NULL,
    "modelName" TEXT NOT NULL,
    "calledMethod" TEXT NOT NULL,
    "requestBody" JSONB NOT NULL,
    "responseBody" JSONB NOT NULL,
    "success" BOOLEAN NOT NULL,
    "errors" JSONB,
    "durationMs" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NpRequestLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Ttn_ttnNumber_key" ON "Ttn"("ttnNumber");

-- CreateIndex
CREATE INDEX "Ttn_telegramUserId_idx" ON "Ttn"("telegramUserId");

-- CreateIndex
CREATE INDEX "Ttn_createdAt_idx" ON "Ttn"("createdAt");

-- CreateIndex
CREATE INDEX "NpRequestLog_createdAt_idx" ON "NpRequestLog"("createdAt");

-- CreateIndex
CREATE INDEX "NpRequestLog_calledMethod_idx" ON "NpRequestLog"("calledMethod");
