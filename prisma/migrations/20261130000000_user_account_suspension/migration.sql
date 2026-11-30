-- Soporte de suspensión temporal de cuenta (self-service desde /dashboard/perfil).
-- No borra datos: solo marca la cuenta como suspendida.
ALTER TABLE "users" ADD COLUMN "suspendedAt" TIMESTAMP(3);
