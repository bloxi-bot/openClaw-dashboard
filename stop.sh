#!/bin/bash
# The Desk - Stop Script

echo "Stopping The Desk..."

pkill -f "tsx agents/index.ts" 2>/dev/null
pkill -f "next dev" 2>/dev/null
pkill -f "next-server" 2>/dev/null

sleep 1

echo "Stopped."
