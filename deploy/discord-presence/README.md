# Discord presence worker

`scripts/discord-presence.mjs` keeps the bot activity live:

> Watching ragatlive.vercel.app · /help

It opens a gateway WebSocket with `DISCORD_BOT_TOKEN`. Vercel functions cannot
hold that link, so it needs a small always-on host. It opens no port and uses
very little CPU and memory.

A bot can set an activity name only. Discord does not allow bots to set Rich
Presence images.

## Free host options (checked December 2026)

| Host | Always on for free? | Limits |
|---|---|---|
| **Oracle Cloud Always Free** | Yes | Card and phone for sign-up. AMD micro VM or Arm. Idle VMs can be reclaimed after 7 days under 20% CPU/network use. |
| **Google Cloud e2-micro** | Yes | Card required. Only `us-west1`, `us-central1` and `us-east1`. 30 GB disk and 1 GB outbound per month. |
| Render (free) | No | Sleeps after 15 minutes without traffic. Background workers need paid compute. |
| Koyeb (free) | No | Scales to zero after 1 hour. No free background workers. |
| Railway (free) | No | $1 credit per month; sleeps after 5–10 minutes. |
| Fly.io | No | Trial credit only; trial machines stop after 5 minutes. |

Both free VMs can be reclaimed or limited, but they are the only options that
keep one small process running at no cost. Use a paid host if the presence must
never drop.

## Option A: free VM with systemd (no Docker)

Target OS: Ubuntu 24.04. These steps were not run in this workspace; check each command on your VM. Run them as a user with `sudo`.

1. Create the VM in the Oracle or Google console. The smallest shape is enough.
2. Install Node.js 24 and Git:

   ```bash
   curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
   sudo apt-get install -y nodejs git
   node -v
   ```

3. Create a service user and clone the repository:

   ```bash
   sudo useradd --system --home /opt/ragatlive --shell /usr/sbin/nologin ragatlive
   sudo git clone https://github.com/ashokrimal/ragatlive.git /opt/ragatlive
   sudo chown -R ragatlive:ragatlive /opt/ragatlive
   ```

4. Save the token outside the repository:

   ```bash
   sudo install -d -m 750 /etc/ragatlive
   sudo install -m 600 /dev/null /etc/ragatlive/discord-presence.env
   sudo nano /etc/ragatlive/discord-presence.env
   ```

   ```dotenv
   DISCORD_BOT_TOKEN=your-bot-token
   DISCORD_PRESENCE_TEXT=ragatlive.vercel.app · /help
   ```

5. Install and start the unit:

   ```bash
   sudo cp /opt/ragatlive/deploy/discord-presence/ragatlive-presence.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now ragatlive-presence
   sudo journalctl -u ragatlive-presence -n 20 --no-pager
   ```

   A good start shows:

   ```text
   [discord-presence] gateway open
   [discord-presence] connected as RagatLive#...
   [discord-presence] activity set: Watching ...
   ```

6. To update later:

   ```bash
   sudo -u ragatlive git -C /opt/ragatlive pull
   sudo systemctl restart ragatlive-presence
   ```

The unit restarts the worker after a crash and on reboot. The token stays in
`/etc/ragatlive/discord-presence.env`, not in the repository.

## Option B: Docker on an always-on host

Build from the repository root:

```bash
docker build -f deploy/discord-presence/Dockerfile -t ragatlive-presence .
```

Run it with an env file that contains the token:

```bash
docker run -d \
  --name ragatlive-presence \
  --restart unless-stopped \
  --env-file /etc/ragatlive/discord-presence.env \
  ragatlive-presence
```

Logs:

```bash
docker logs -f ragatlive-presence
```

## Check the result

1. `journalctl` or `docker logs` shows `connected as` and `activity set`.
2. In Discord, open the server member list. The bot shows the activity text.
3. If the log shows code `4004`, the token is wrong. Generate a new one in the
   Discord Developer Portal and replace it in the env file.

Do not put the token in a file that Git tracks, in a shell history line, or in
chat.
