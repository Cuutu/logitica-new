-- CreateTable
CREATE TABLE "ChoferPushSubscription" (
    "id" TEXT NOT NULL,
    "choferId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChoferPushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChoferPushSubscription_endpoint_key" ON "ChoferPushSubscription"("endpoint");

-- CreateIndex
CREATE INDEX "ChoferPushSubscription_choferId_idx" ON "ChoferPushSubscription"("choferId");

-- AddForeignKey
ALTER TABLE "ChoferPushSubscription" ADD CONSTRAINT "ChoferPushSubscription_choferId_fkey" FOREIGN KEY ("choferId") REFERENCES "Chofer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
