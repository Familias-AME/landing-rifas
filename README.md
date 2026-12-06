# landing-rifas

## Desarrollo local

### Requisitos

- Node.js y npm.
- Docker con Docker Compose.

### Levantar PostgreSQL

Definí `POSTGRES_USER`, `POSTGRES_PASSWORD` y `POSTGRES_DB` en el archivo `.env`.
La aplicación debe usar la misma base en `.env.local` mediante una URL como esta:

```env
DATABASE_URL=postgres://usuario:password@localhost:5433/rifas_db
```

Iniciá solamente PostgreSQL:

```bash
docker compose up -d db-rifas
```

Comprobá que esté listo antes de ejecutar las migraciones:

```bash
docker compose ps db-rifas
```

El servicio queda disponible en `localhost:5433`. Para detenerlo, ejecutá:

```bash
docker compose stop db-rifas
```

### Levantar la aplicación

Instalá las dependencias y aplicá las migraciones:

```bash
npm install
npm run db:migrate
```

Para iniciar el frontend y el servidor en modo desarrollo:

```bash
npm run dev
```

El servidor de API, sin Vite, se puede iniciar con `npm run server`.

## Base de datos y campañas

El esquema se gestiona con migraciones; iniciar el servidor no crea ni modifica tablas.

```bash
npm run db:migrate
npm run db:seed-users
npm run campaign:create -- navidad 2026-12-01T03:00:00Z 2026-12-31T02:59:00Z "Rifa Navidad 2026"
npm run campaign:activate -- navidad_2026
```

El servidor obtiene la campaña activa directamente desde la base. PostgreSQL impide que exista más de una campaña con estado `active`. Cada campaña tiene su propio catálogo de 10.000 tickets, órdenes y reservas dentro de la misma base.

`campaign:create` es idempotente: podés volver a ejecutarlo para el mismo código sin duplicar tickets. El código identifica la campaña, por ejemplo `navidad_2026` o `solidaria_2_2026`.
