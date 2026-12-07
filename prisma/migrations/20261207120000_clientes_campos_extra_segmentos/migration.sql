-- AlterTable
ALTER TABLE "clientes" ADD COLUMN "pais" TEXT,
ADD COLUMN "nombreEmpresa" TEXT NOT NULL DEFAULT '',
ADD COLUMN "fotoUrl" TEXT NOT NULL DEFAULT '',
ADD COLUMN "etapaFunnel" TEXT,
ADD COLUMN "instagram" TEXT,
ADD COLUMN "facebook" TEXT,
ADD COLUMN "messenger" TEXT,
ADD COLUMN "origen" TEXT;

-- CreateTable
CREATE TABLE "segmentos" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "color" TEXT,
    "empresaId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "segmentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "segmento_clientes" (
    "clienteId" TEXT NOT NULL,
    "segmentoId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "segmento_clientes_pkey" PRIMARY KEY ("clienteId","segmentoId")
);

-- CreateIndex
CREATE UNIQUE INDEX "segmentos_empresaId_nombre_key" ON "segmentos"("empresaId", "nombre");

-- CreateIndex
CREATE INDEX "segmentos_empresaId_idx" ON "segmentos"("empresaId");

-- CreateIndex
CREATE INDEX "segmento_clientes_segmentoId_idx" ON "segmento_clientes"("segmentoId");

-- AddForeignKey
ALTER TABLE "segmento_clientes" ADD CONSTRAINT "segmento_clientes_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "segmento_clientes" ADD CONSTRAINT "segmento_clientes_segmentoId_fkey" FOREIGN KEY ("segmentoId") REFERENCES "segmentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
