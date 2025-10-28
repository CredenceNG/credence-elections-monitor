#!/bin/bash
# Quick Start Script for Local Testing
# Uses tmux to run harvest + monitor in split panes

echo "🚀 Starting INEC Scraper in tmux..."

# Check if tmux is installed
if ! command -v tmux &> /dev/null; then
    echo "❌ tmux not found. Installing..."
    if [[ "$OSTYPE" == "darwin"* ]]; then
        brew install tmux
    else
        sudo apt-get install -y tmux
    fi
fi

# Create new tmux session with split panes
tmux new-session -d -s inec-scraping

# Split window horizontally
tmux split-window -h -t inec-scraping

# Run harvest in left pane
tmux send-keys -t inec-scraping:0.0 "cd $(pwd)" C-m
tmux send-keys -t inec-scraping:0.0 "echo '📦 Starting Metadata Harvest...'" C-m
tmux send-keys -t inec-scraping:0.0 "npm run harvest:inec -- --state=BAUCHI" C-m

# Run monitor in right pane
tmux send-keys -t inec-scraping:0.1 "cd $(pwd)" C-m
tmux send-keys -t inec-scraping:0.1 "sleep 5 && ./scripts/monitor-progress.sh" C-m

# Attach to session
echo ""
echo "✅ Scraper started in tmux session 'inec-scraping'"
echo ""
echo "📋 Useful commands:"
echo "   - Ctrl+B then D       : Detach from session"
echo "   - tmux attach -t inec-scraping : Reattach"
echo "   - Ctrl+B then ←/→     : Switch between panes"
echo "   - Ctrl+B then X       : Kill current pane"
echo "   - tmux kill-session -t inec-scraping : Kill session"
echo ""
echo "Attaching to session now..."
sleep 2

tmux attach -t inec-scraping
