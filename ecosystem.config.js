module.exports = {
  apps: [
    {
      name: 'the-desk-agent',
      script: 'npm',
      args: 'run dev',
      cwd: '/Users/claude/clawd/projects/the-desk',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production'
      },
      error_file: './logs/agent-error.log',
      out_file: './logs/agent-out.log',
      log_file: './logs/agent-combined.log',
      time: true
    },
    {
      name: 'the-desk-dashboard',
      script: 'npx',
      args: 'next start -p 3003 -H 0.0.0.0',
      cwd: '/Users/claude/clawd/projects/the-desk/dashboard',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '300M',
      env: {
        NODE_ENV: 'production'
      },
      error_file: './logs/next-error.log',
      out_file: './logs/next-out.log',
      log_file: './logs/next-combined.log',
      time: true
    }
  ]
};
