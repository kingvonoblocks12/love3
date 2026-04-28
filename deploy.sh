#!/bin/bash
echo "Waiting for SSH connection to become available..."
while true; do
  if ssh -o ConnectTimeout=10 -i "/Users/engabdelrahmanmarzouk/Desktop/mgs new.pem" ubuntu@44.223.45.4 "echo 'PING'"; then
    echo "Connection successful! Starting deployment..."
    ssh -i "/Users/engabdelrahmanmarzouk/Desktop/mgs new.pem" ubuntu@44.223.45.4 "cd ~/app && npm install esbuild --save-dev && npm run build && pm2 restart mx-panel || pm2 restart express-sms"
    echo "Deployment completed!"
    break
  else
    echo "Connection failed, retrying in 60 seconds..."
    sleep 60
  fi
done
