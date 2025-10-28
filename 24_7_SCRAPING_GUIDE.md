# Running INEC Scraper 24/7 Without Interruption

## Option 1: Cloud VPS (Recommended) ✅

### 1. Get a VPS Server

**Providers** (choose one):
- **DigitalOcean**: $12/month (4GB RAM, 2 vCPUs)
- **Hetzner**: €5/month (4GB RAM, 2 vCPUs) - Cheapest
- **Linode**: $12/month (4GB RAM, 2 vCPUs)
- **AWS Lightsail**: $12/month (4GB RAM, 2 vCPUs)

**Recommended Specs**:
- 4GB RAM minimum (for 10 browser instances)
- 2 vCPUs
- 50GB SSD
- Ubuntu 22.04 LTS

---

### 2. Setup Server

```bash
# SSH into your server
ssh root@your-server-ip

# Run setup script
wget https://raw.githubusercontent.com/YOUR_REPO/main/scripts/setup-scraping-server.sh
chmod +x setup-scraping-server.sh
./setup-scraping-server.sh

# Clone your repository
git clone https://github.com/CredenceNG/credence-election-monitor.git
cd credence-election-monitor

# Install dependencies
npm install

# Start PostgreSQL
docker-compose up -d db

# Wait for DB to be ready
sleep 10

# Run migrations if needed
npm run migration:run
```

---

### 3. Start Scraping with Screen (Persistent Session)

**Screen** keeps your process running even when you disconnect.

```bash
# Create a new screen session called "harvest"
screen -S harvest

# Inside screen, start metadata harvest
npm run harvest:inec -- --all

# DETACH from screen: Press Ctrl+A, then D
# Your process continues running in background!
```

**Useful Screen Commands**:
```bash
# List all screen sessions
screen -ls

# Reattach to "harvest" session
screen -r harvest

# Create second screen for coordinate fetching
screen -S coords
npm run fetch:parallel -- --workers=10 --all
# Press Ctrl+A, then D to detach

# Kill a screen session
screen -X -S harvest quit
```

---

### 4. Monitor Progress Remotely

Create a monitoring script:

```bash
# Create monitor script
cat > monitor.sh << 'EOF'
#!/bin/bash
while true; do
  clear
  echo "=== INEC Scraping Progress ==="
  echo ""
  docker-compose exec -T db psql -U postgres elex -c "
    SELECT 
      COUNT(*) as total_pus,
      COUNT(*) FILTER (WHERE latitude IS NOT NULL) as with_coords,
      ROUND(100.0 * COUNT(*) FILTER (WHERE latitude IS NOT NULL) / COUNT(*), 2) as percent,
      COUNT(*) FILTER (WHERE scraped_at > NOW() - INTERVAL '1 hour' AND latitude IS NOT NULL) as last_hour_rate
    FROM inec_polling_units
    WHERE inec_code != '--SELECT--';" | head -5
  
  echo ""
  echo "Press Ctrl+C to exit monitor"
  sleep 60
done
EOF

chmod +x monitor.sh

# Run monitor in another screen session
screen -S monitor
./monitor.sh
```

---

### 5. Auto-Restart on Failure (Systemd Service)

Create a systemd service that auto-restarts if it crashes:

```bash
# Create service file
sudo nano /etc/systemd/system/inec-harvest.service
```

**Content**:
```ini
[Unit]
Description=INEC Metadata Harvester
After=network.target docker.service

[Service]
Type=simple
User=root
WorkingDirectory=/root/credence-election-monitor
ExecStart=/usr/bin/npm run harvest:inec -- --all
Restart=on-failure
RestartSec=10
StandardOutput=append:/var/log/inec-harvest.log
StandardError=append:/var/log/inec-harvest-error.log

[Install]
WantedBy=multi-user.target
```

**Start service**:
```bash
sudo systemctl daemon-reload
sudo systemctl enable inec-harvest
sudo systemctl start inec-harvest

# Check status
sudo systemctl status inec-harvest

# View logs
sudo tail -f /var/log/inec-harvest.log
```

---

### 6. Email Notifications on Completion

Install `mailutils`:
```bash
sudo apt-get install -y mailutils

# Add to end of harvest script
echo "INEC harvest completed" | mail -s "Scraping Complete" your-email@example.com
```

Or use a webhook:
```bash
# Add to package.json script
"harvest:inec:notify": "npm run harvest:inec && curl -X POST https://hooks.slack.com/YOUR_WEBHOOK -d '{\"text\":\"Harvest complete!\"}'"
```

---

## Option 2: Use Your Laptop with Anti-Sleep ⚠️

**macOS**:
```bash
# Install caffeinate wrapper
brew install wakeonlan

# Start scraping with caffeinate (prevents sleep)
caffeinate -i npm run harvest:inec -- --all
```

**Keep laptop plugged in and disable sleep**:
- System Settings → Lock Screen → Turn display off: Never
- System Settings → Battery → Prevent automatic sleeping when display is off

**Run in tmux** (better than terminal):
```bash
# Install tmux
brew install tmux

# Start tmux session
tmux new -s scraping

# Run harvest
npm run harvest:inec -- --all

# Detach: Press Ctrl+B, then D
# Reattach: tmux attach -t scraping
```

---

## Option 3: Docker Container (Portable) 🐳

Run everything in Docker so it's portable:

```bash
# Build scraper image
docker build -t inec-scraper -f Dockerfile.scraper .

# Run in detached mode
docker run -d \
  --name inec-harvest \
  --restart unless-stopped \
  -e DATABASE_URL=postgresql://postgres:postgres@host.docker.internal:5432/elex \
  inec-scraper \
  npm run harvest:inec -- --all

# Check logs
docker logs -f inec-harvest

# Stop
docker stop inec-harvest
```

---

## Recommended Setup for 170K PUs

### Week 1: Metadata Harvest
```bash
# On VPS via screen
screen -S harvest
npm run harvest:inec -- --all
# Detach: Ctrl+A, D

# Monitor in another terminal
screen -S monitor
watch -n 60 'docker-compose exec -T db psql -U postgres elex -c "SELECT COUNT(*) FROM inec_polling_units"'
```

### Week 2+: Coordinate Extraction
```bash
# Start parallel fetching
screen -S coords
npm run fetch:parallel -- --workers=10 --all
# Detach: Ctrl+A, D

# Monitor rate
screen -S stats
./monitor.sh
```

---

## Cost Breakdown

**VPS Server** (Hetzner):
- €5/month × 1 month = €5 (~$5.50)

**Data Transfer**:
- Included in VPS plan

**Total Cost**: **~$6 for entire 170K dataset** 🎉

vs Google Geocoding API: $850 💸

---

## Quick Start Commands

```bash
# 1. Setup server (one time)
./scripts/setup-scraping-server.sh

# 2. Start database
docker-compose up -d db

# 3. Start harvest in screen
screen -S harvest
npm run harvest:inec -- --all
# Press Ctrl+A, D to detach

# 4. Start coord fetching (after harvest completes)
screen -S coords  
npm run fetch:parallel -- --workers=10 --all
# Press Ctrl+A, D to detach

# 5. Check progress anytime
screen -r harvest  # or 'screen -r coords'

# 6. Monitor from another terminal
docker-compose exec -T db psql -U postgres elex -c "
  SELECT COUNT(*) as total, 
         COUNT(*) FILTER (WHERE latitude IS NOT NULL) as complete 
  FROM inec_polling_units;"
```

---

## Troubleshooting

**If VPS runs out of memory**:
```bash
# Add swap space
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

**If scraper hangs**:
```bash
# Kill and restart
screen -X -S coords quit
screen -S coords
npm run fetch:parallel -- --workers=5 --all  # Try with fewer workers
```

**If database connection fails**:
```bash
# Check database is running
docker-compose ps

# Restart database
docker-compose restart db
```

---

## 🎯 Recommended: VPS + Screen + Systemd

This gives you:
- ✅ 24/7 uptime
- ✅ Auto-restart on failure
- ✅ Remote monitoring
- ✅ Only $6 total cost
- ✅ Detachable sessions
- ✅ No laptop required

**Start here**: Get a Hetzner VPS, run `setup-scraping-server.sh`, then start scraping in `screen`!
