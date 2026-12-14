#!/bin/sh
set -e

cd /var/www/html

# ── Storage structure + permissions ───────────────────────────
# The storage directory is a named volume and may start out empty.
mkdir -p \
    storage/framework/cache \
    storage/framework/sessions \
    storage/framework/views \
    storage/logs \
    storage/app/public \
    bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache
chmod -R 775 storage bootstrap/cache

# Keep one application key across the API and queue containers, including
# after image rebuilds. The queue starts only after the API is healthy.
if [ -z "${APP_KEY:-}" ]; then
    key_file=storage/app-key
    if [ ! -s "$key_file" ]; then
        umask 077
        php -r 'echo "base64:", base64_encode(random_bytes(32)), PHP_EOL;' > "$key_file.tmp"
        mv "$key_file.tmp" "$key_file"
    fi
    APP_KEY=$(cat "$key_file")
    export APP_KEY
fi

# `docker compose exec` starts a separate process, so it also needs the key
# on disk. This file is created only inside the running container, never in
# the build context or image.
cp .env.example .env
sed -i "s|^APP_KEY=.*|APP_KEY=$APP_KEY|" .env
chmod 600 .env

# The queue worker (and any other side-car) skips the one-time init below.
if [ "${SKIP_INIT}" = "true" ]; then
    echo "SKIP_INIT=true — waiting for database, then running: $*"
fi

# ── Wait for Laravel's configured PostgreSQL connection ────────
# DB_URL may point at Neon instead of the local Compose database.
echo "Waiting for PostgreSQL..."
attempt=0
until php -r '
    require "vendor/autoload.php";
    $app = require "bootstrap/app.php";
    $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
    Illuminate\Support\Facades\DB::connection()->getPdo();
' >/dev/null 2>&1; do
    attempt=$((attempt + 1))
    if [ "$attempt" -ge 60 ]; then
        echo "PostgreSQL did not become available." >&2
        exit 1
    fi
    sleep 2
done
echo "Database is up."

if [ "${SKIP_INIT}" != "true" ]; then
    # ── Migrations ─────────────────────────────────────────────
    php artisan migrate --force

    # The app needs categories even on an otherwise empty database.
    php artisan db:seed --class=CategorySeeder --force

    # ── Seed only when the database is empty (idempotent) ──────
    if [ "${RUN_SEED}" = "true" ]; then
        HAS_USERS=$(php -r '
            require "vendor/autoload.php";
            $app = require "bootstrap/app.php";
            $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
            echo Illuminate\Support\Facades\DB::table("users")->exists() ? "1" : "0";
        ')
        if [ "$HAS_USERS" = "0" ]; then
            echo "Seeding database (empty)..."
            php artisan db:seed --force
        else
            echo "Database already populated — skipping seed."
        fi
    fi

    # ── Public storage symlink (avatars / uploads) ─────────────
    php artisan storage:link 2>/dev/null || true
fi

exec "$@"
