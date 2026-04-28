#!/bin/bash
set -e

SERVER_IP="34.203.241.190"
KEY_PATH="/Users/engabdelrahmanmarzouk/.ssh/id_rsa"
REMOTE_USER="ubuntu"
REMOTE_DIR="/home/ubuntu/app"

echo "Step 1: Syncing code to server..."
rsync -avz -e "ssh -i '$KEY_PATH' -o StrictHostKeyChecking=no" \
    --exclude 'node_modules' \
    --exclude '.git' \
    --exclude 'dist' \
    --exclude '.env' \
    ./ $REMOTE_USER@$SERVER_IP:$REMOTE_DIR

echo "Step 2: Building on server..."
ssh -i "$KEY_PATH" -o StrictHostKeyChecking=no $REMOTE_USER@$SERVER_IP << 'REMOTE_COMMANDS'
cd ~/app
npm install --production=false
# Set up production environment variables
cat << 'ENV_EOF' > .env
DATABASE_URL=postgresql://mgsuser:MGSpanel2024!Secure@localhost:5432/mgs_panel
SESSION_SECRET=bPjcSNNqvGZrvVJQzc+kBwk5Qzj2M7u312k+w2wvxZc=
NODE_ENV=production
CORS_ORIGIN=https://mgspanel.online
PORT=3001
ENV_EOF

npm run build
pm2 delete express-sms || true
pm2 start ecosystem.config.cjs --env production
pm2 save
echo "Build and PM2 start complete!"
REMOTE_COMMANDS

echo "Deployment finished successfully!"
