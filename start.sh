#!/bin/bash

# Gotty Tmux Manager Startup Script
# Usage: ./start.sh [dev|prod]

set -e

# Get script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Check environment
MODE=${1:-dev}

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}Starting Gotty Tmux Manager...${NC}"

# Check dependencies
echo -e "${YELLOW}Checking dependencies...${NC}"

if ! command -v node &> /dev/null; then
    echo -e "${RED}Error: Node.js is not installed${NC}"
    exit 1
fi

if ! command -v tmux &> /dev/null; then
    echo -e "${RED}Error: tmux is not installed${NC}"
    exit 1
fi

if ! command -v gotty &> /dev/null; then
    echo -e "${RED}Error: gotty is not installed${NC}"
    exit 1
fi

echo -e "${GREEN}✓ All dependencies found${NC}"

# Create necessary directories
mkdir -p logs data

# Check if data files exist
if [ ! -f data/sessions.json ]; then
    echo "{}" > data/sessions.json
fi

# Install dependencies if needed
if [ ! -d node_modules ]; then
    echo -e "${YELLOW}Installing dependencies...${NC}"
    npm install
fi

# Start server
if [ "$MODE" = "dev" ]; then
    echo -e "${GREEN}Starting in development mode...${NC}"
    npm run dev
else
    echo -e "${GREEN}Starting in production mode...${NC}"
    npm start
fi
