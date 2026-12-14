

Laravel API, React frontend, PostgreSQL, queue worker, and a local mail inbox. Docker is the only prerequisite. Run commands from this directory, where `compose.yaml` lives.

## Start

```bash
docker compose up --build -d
docker compose ps
```

Open **http://localhost:3000**. The API health check is **http://localhost:3000/api/health**. Password reset emails arrive at **http://localhost:8025** (Mailpit). Register a new client or provider account in the app. Categories are created automatically on the first boot.

The first start creates the database, runs migrations, and generates one persistent Laravel application key shared by the API and queue worker. It can take a minute or two. Follow startup with `docker compose logs -f backend` if needed.

To stop containers while keeping data:

```bash
docker compose down
```

`docker compose down -v` **deletes the local PostgreSQL database, uploads, and application key**. Use it only when you intentionally want a fresh environment. The old MySQL Docker volume is separate and is not removed or imported automatically.

## Develop

This variant mounts PHP source and runs the React development server with reloads:

```bash
docker compose -f compose.yaml -f compose.dev.yaml up --build -d
```

Frontend edits under `src/` and `public/`, and backend edits under `app/`, `routes/`, `config/`, and `database/` appear in the running containers. After adding a migration, run:

```bash
docker compose exec backend php artisan migrate
```

After changing dependencies, a Dockerfile, or files outside those mounted directories, rerun `docker compose -f compose.yaml -f compose.dev.yaml up --build -d`. To switch back to the normal stack, run `docker compose -f compose.yaml -f compose.dev.yaml down` and then `docker compose up --build -d`.

## Configuration

Defaults work without an `.env` file. Copy `.env.example` to `.env` in this directory only when you need overrides. The backend's `.env.example` is for running Laravel outside Docker; Docker does not copy secrets into images.

| Setting | Default | Purpose |
| --- | --- | --- |
| `APP_PORT` | `3000` | Browser port for the app and API |
| `MAIL_PORT` | `8025` | Browser port for Mailpit |
| `APP_URL` | `http://localhost:3000` | URL used in password reset links and OAuth redirects |
| `DB_PASSWORD` | `localdevonly` | Local PostgreSQL password; set before the first boot |
| `DB_URL` | Empty | Optional PostgreSQL URL; set to a Neon URL in deployment |
| `DB_SSLMODE` | `prefer` | Use `require` for Neon |
| `RUN_SEED` | `false` | On an empty database, add sample users and requests |

For another device on the same network, use `http://<Docker-host-IP>:3000` and set `APP_URL` to that exact URL so password reset links work on that device. If port 3000 is busy, set `APP_PORT` and match it in `APP_URL`. The API is available through the same host and port at `/api`; local PostgreSQL is internal to Docker.

## Deploy with Neon

Create a PostgreSQL database in Neon and copy its **direct** connection URL from the Connect dialog. Set these environment variables on the backend and queue worker:

```text
DB_CONNECTION=pgsql
DB_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
DB_SSLMODE=require
APP_KEY=base64:YOUR_PERSISTENT_LARAVEL_KEY
```

Use the actual URL from Neon and keep it out of Git. Set `APP_URL` and `FRONTEND_URL` to your deployed URLs. Run `php artisan migrate --force` and `php artisan db:seed --class=CategorySeeder --force` once during deployment, then start the API and `php artisan queue:work`. The Docker backend entrypoint runs the migrations and category seeder automatically when used. Local uploads need persistent storage in the deployment environment.

The new PostgreSQL schema starts empty. Existing data in the old MySQL volume requires a separate data export/import; switching the connection does not transfer it.

Google sign in is optional. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` in `.env`, and authorize the callback URL in the Google console. The callback is `<APP_URL>/api/auth/google/callback`.

`RUN_SEED=true` creates demo accounts on a new database only. For example, `alice@example.com` and `hassan@example.com` use the password `password`. These accounts are for local development. Change `RUN_SEED` back to `false` after the first start if you no longer need it.

To use the admin panel, create an account with the interactive command below and then sign in normally:

```bash
docker compose exec backend php artisan app:create-admin
```

## Useful commands

```bash
docker compose ps
docker compose logs -f backend frontend queue
docker compose exec backend php artisan route:list --path=api
docker compose exec backend php artisan migrate:status
docker compose exec backend php artisan test
```

## Layout

- `compose.yaml`: full local PostgreSQL stack
- `compose.dev.yaml`: development reloads
- `Allo-Service-backend/`: Laravel API, migrations, seeders, PHP image
- `Allo-Service-frontend/`: React app, Nginx proxy, Node image
