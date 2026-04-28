module.exports = {
  apps: [
    {
      name: "express-sms",
      script: "dist/index.cjs",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
