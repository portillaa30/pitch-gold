<<<<<<< HEAD
# pitch-gold
Aplicacion deportiva de estadisticas
=======
# Arena Dorada — Gestión de Torneos y Estadísticas de Fútbol

Aplicación web full-stack con tema oscuro/amarillo (`#0A0A0A` / `#141414` + `#FACC15` / `#EAB308`), interfaz en español, autenticación por roles (`COACH` / Técnico y `ORGANIZER` / Organizador), motor de ligas y eliminatorias, estadísticas individuales y constructor interactivo de alineaciones arrastrar-y-soltar.

## Stack Tecnológico
- **Framework Full-Stack:** Next.js 15 (App Router, TypeScript, React 19)
- **Estilos:** Tailwind CSS 3
- **Base de Datos y ORM:** Prisma ORM + SQLite (`prisma/schema.prisma`, compatible con PostgreSQL cambiando `provider`)
- **Autenticación y RBAC:** `crypto.scrypt` + JWT (`jose`) en cookies `HttpOnly`
- **Validación y Pruebas:** Zod + Vitest

## Ejecución Local
```bash
npm install
npx prisma db push
npm run db:seed
npm run dev
```

Pruebas unitarias:
```bash
npm test
```

## Cuentas de Demostración (Seed)
- **Organizador:** `organizador@arenadorada.com` / `demo1234`
- **Técnico 1:** `tecnico1@arenadorada.com` / `demo1234`
- **Técnico 2:** `tecnico2@arenadorada.com` / `demo1234`
>>>>>>> 571bc12 (Cambio inicial de arena dorada)
