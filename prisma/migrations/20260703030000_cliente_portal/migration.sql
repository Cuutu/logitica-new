-- AlterEnum
ALTER TYPE "Rol" ADD VALUE 'CLIENTE';

-- AlterTable
ALTER TABLE "User" ADD COLUMN "clienteId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_clienteId_key" ON "User"("clienteId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE SET NULL ON UPDATE CASCADE;
