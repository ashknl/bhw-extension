module.exports = {
  apps: [{
    script: './server.js',
    log_file:"../../logs/server.log",
  },
  {
    script: './worker.js',
    log_file:"../../logs/worker.log",
  },
  {
    script: './cronjob.js',
    log_file:"../../logs/cronjob.log",
  }],

  deploy: {
    production: {
      user: 'SSH_USERNAME',
      host: 'SSH_HOSTMACHINE',
      ref: 'origin/master',
      repo: 'GIT_REPOSITORY',
      path: 'DESTINATION_PATH',
      'pre-deploy-local': '',
      'post-deploy': 'npm install && pm2 reload ecosystem.config.js --env production',
      'pre-setup': ''
    }
  }
};
