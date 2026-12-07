/*
  Warnings:

  - Added the required column `passwordHash` to the `Socio` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('SOCIO', 'BIBLIOTECARIO');

-- AlterTable
ALTER TABLE "Libro" ADD COLUMN     "portada" TEXT;

-- AlterTable
ALTER TABLE "Socio" ADD COLUMN     "passwordHash" TEXT NOT NULL,
ADD COLUMN     "rol" "Rol" NOT NULL DEFAULT 'SOCIO';
