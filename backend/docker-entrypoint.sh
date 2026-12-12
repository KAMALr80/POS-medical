#!/bin/sh
set -e

[ -f .env ] || cp .env.example .env
grep -q '^APP_KEY=base64' .env || php artisan key:generate --force

echo "Waiting for MySQL at $DB_HOST..."
until mysqladmin ping -h"$DB_HOST" -u"$DB_USERNAME" -p"$DB_PASSWORD" --silent; do sleep 2; done

php artisan migrate --force
# Seed demo data only on an empty database
USERS=$(mysql -h"$DB_HOST" -u"$DB_USERNAME" -p"$DB_PASSWORD" -N -e "SELECT COUNT(*) FROM users" "$DB_DATABASE")
if [ "$USERS" = "0" ]; then
  php artisan db:seed --force
fi

exec php artisan serve --host=0.0.0.0 --port=8000
