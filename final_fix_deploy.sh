#!/bin/bash
set -e

SERVER_IP="44.223.45.4"
KEY_PATH="/Users/engabdelrahmanmarzouk/Desktop/mgs new.pem"
REMOTE_USER="ubuntu"
REMOTE_DIR="/home/ubuntu/app"

echo "Syncing final fix production files..."
rsync -avz -e "ssh -i '$KEY_PATH' -o StrictHostKeyChecking=no" \
    --include='dist/***' \
    --include='package.json' \
    --include='package-lock.json' \
    --include='ecosystem.config.js' \
    --exclude='*' \
    ./ $REMOTE_USER@$SERVER_IP:$REMOTE_DIR

echo "Finalizing site on server..."
ssh -i "$KEY_PATH" -o StrictHostKeyChecking=no $REMOTE_USER@$SERVER_IP << 'REMOTE_COMMANDS'
cd ~/app
# Correct DB user for Supabase pooler
cat << 'ENV_EOF' > .env
DATABASE_URL=postgresql://postgres.lsluvqefiwpjvpihelrx:WFfwwf6565%2463fwWFW%24%25@aws-1-eu-west-2.pooler.supabase.com:6543/postgres
SESSION_SECRET=bPjcSNNqvGZrvVJQzc+kBwk5Qzj2M7u312k+w2wvxZc=
NODE_ENV=production
CORS_ORIGIN=https://mgspanel.online
PORT=3001
ENV_EOF

npm install --omit=dev
pm2 delete express-sms || true
pm2 start dist/index.cjs --name express-sms --env production
pm2 save
echo "Fixed and Live!"
REMOTE_COMMANDS
