#!/bin/bash
# The Desk - Startup Script
# Run this directly in your terminal to keep processes alive

cd "$(dirname "$0")"

echo "═══════════════════════════════════════"
echo "       THE DESK - Starting...          "
echo "═══════════════════════════════════════"

# Kill any existing processes
pkill -f "tsx agents/index.ts" 2>/dev/null
pkill -f "next dev" 2>/dev/null
sleep 1

# Create logs directory
mkdir -p logs

# Start agents in background
echo "Starting agents..."
nohup npx tsx agents/index.ts > logs/agents.log 2>&1 &
AGENTS_PID=$!
echo "Agents PID: $AGENTS_PID"

sleep 2

# Start dashboard in background  
echo "Starting dashboard..."
cd dashboard
nohup npm run dev > ../logs/dashboard.log 2>&1 &
DASHBOARD_PID=$!
echo "Dashboard PID: $DASHBOARD_PID"
cd ..

sleep 3

echo ""
echo "═══════════════════════════════════════"
echo "           THE DESK RUNNING            "
echo "═══════════════════════════════════════"
echo ""
echo "🤖 Agents:    http://localhost:3001"
echo "📊 Dashboard: http://localhost:3000"
echo ""
echo "Logs:"
echo "  tail -f logs/agents.log"
echo "  tail -f logs/dashboard.log"
echo ""
echo "To stop: ./stop.sh"
echo "═══════════════════════════════════════"
