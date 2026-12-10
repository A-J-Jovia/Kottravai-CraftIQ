// PM2 Process Manager Configuration for Kottravai CraftIQ Backend
// Usage: pm2 start deploy/ecosystem.config.cjs --env production

module.exports = {
  apps: [
    {
      name: 'kottravai-craftiq-api',
      script: 'server.js',
      cwd: './backend',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'development',
        PORT: 5000,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 5000,
      },
      error_file: '../logs/pm2-error.log',
      out_file: '../logs/pm2-out.log',
      merge_logs: true,
      time: true,
    },
  ],
};
