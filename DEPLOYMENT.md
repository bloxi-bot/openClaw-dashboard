# Deployment Guide

## Problem: Dashboard Crashes with nohup

The dashboard was crashing periodically when run with `nohup npx next start`. This is because:

1. **No process supervision** — If Next.js crashes, nothing restarts it
2. **Resource limits** — System may kill the process under load
3. **No crash recovery** — Errors cause permanent downtime until manual restart

## Solution: Use PM2

PM2 is a production process manager that provides:
- **Auto-restart** on crash
- **Memory limit monitoring**
- **Log management**
- **Startup scripts** for reboot persistence

### Installation

```bash
npm install -g pm2
```

### Usage

Start both the agent and dashboard:

```bash
pm2 start ecosystem.config.js
```

Common commands:

```bash
pm2 status              # View running processes
pm2 logs                # Stream logs
pm2 restart all         # Restart everything
pm2 stop all            # Stop everything
pm2 delete all          # Remove from PM2
```

### Startup on Boot

Make PM2 auto-start on system reboot:

```bash
pm2 startup
pm2 save
```

### Monitoring

```bash
pm2 monit               # Real-time monitoring dashboard
pm2 logs the-desk-agent # View agent logs
pm2 logs the-desk-dashboard # View dashboard logs
```

## Configuration

See `ecosystem.config.js` for process configuration. Key settings:

- **max_memory_restart**: Auto-restart if process exceeds memory limit
- **autorestart**: Automatically restart on crash
- **log rotation**: Logs are timestamped and can be rotated with pm2-logrotate

## Migration from nohup

Old method:
```bash
nohup npm run dev > logs/nohup.out 2>&1 &
cd dashboard && nohup npx next start -p 3003 -H 0.0.0.0 > logs/next.out 2>&1 &
```

New method:
```bash
pm2 start ecosystem.config.js
```

That's it. PM2 handles everything automatically.
