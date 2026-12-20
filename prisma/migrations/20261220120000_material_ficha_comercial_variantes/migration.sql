-- Ficha comercial ampliada de productos (marca, impuesto, stock máximo,
-- comercialización y galería) + variantes por producto.
-- No destructiva: solo agrega columnas con default y una tabla nueva.

ALTER TABLE "materiales"
ADD COLUMN "marca" TEXT,
ADD COLUMN "impuestoPct" DOUBLE PRECISION,
ADD COLUMN "stockMaximo" DOUBLE PRECISION,
ADD COLUMN "visible" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "disponible" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "galeriaUrls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "material_variants" (
    "id" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "sku" TEXT,
    "talla" TEXT,
    "color" TEXT,
    "presentacion" TEXT,
    "precio" DOUBLE PRECISION,
    "stock" DOUBLE PRECISION,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "material_variants_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "uq_material_variants_material_nombre" ON "material_variants"("materialId", "nombre");
CREATE INDEX "idx_material_variants_material" ON "material_variants"("materialId");

ALTER TABLE "material_variants"
ADD CONSTRAINT "material_variants_materialId_fkey"
FOREIGN KEY ("materialId") REFERENCES "materiales"("id") ON DELETE CASCADE ON UPDATE CASCADE;
