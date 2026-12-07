# Dockerfile — la imagen del core (Parte 4)
# Node 24 sobre Alpine, un Linux mínimo
FROM node:24-alpine

WORKDIR /app

# 1. Primero SOLO lo que define las dependencias: si cambia el código pero no esto,
#    Docker reutiliza la capa del npm ci. prisma/ y prisma7.config.ts van aquí porque
#    el postinstall corre "prisma generate" (el cliente de Prisma se genera dentro de la imagen)
COPY package.json package-lock.json prisma7.config.ts ./
COPY prisma ./prisma
RUN npm ci

# 2. Ahora sí, el código
COPY . .

EXPOSE 4001

# 3. Al arrancar: aplica las migraciones pendientes y levanta el servidor
CMD ["sh", "-c", "npx prisma migrate deploy && node src/server.js"]
