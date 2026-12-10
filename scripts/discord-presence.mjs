#!/usr/bin/env node
/**
 * Keep the RagatLive bot's Discord activity fresh.
 *
 * Usage:
 *   DISCORD_BOT_TOKEN=... npm run discord:presence
 *
 * Optional:
 *   DISCORD_PRESENCE_TEXT="ragatlive.vercel.app · /help"
 *
 * This uses the gateway directly, so it needs no package. Discord only lets a
 * bot set an activity name; Rich Presence images stay a user-client feature.
 * The process must stay alive: a serverless function cannot hold the link.
 * Run it on a small always-on host, or not at all. Nothing else depends on it.
 */

const token = process.env.DISCORD_BOT_TOKEN?.trim();
const text = (
  process.env.DISCORD_PRESENCE_TEXT ?? "ragatlive.vercel.app · /help"
)
  .trim()
  .slice(0, 128);

if (!token) {
  console.error(
    "Set DISCORD_BOT_TOKEN before starting the presence worker.",
  );
  process.exit(1);
}

const GATEWAY = "wss://gateway.discord.gg/?v=10&encoding=json";
const ACTIVITY_TYPE_WATCHING = 3;
const STOP_CODES = new Set([4004, 4013, 4014]);

let socket = null;
let heartbeat = null;
let sequence = null;
let stopping = false;
let attempts = 0;

function log(...args) {
  console.log(`[discord-presence]`, ...args);
}

function send(payload) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

function identify() {
  send({
    op: 2,
    d: {
      token,
      intents: 0,
      properties: {
        os: process.platform,
        browser: "ragatlive-presence",
        device: "ragatlive-presence",
      },
      presence: {
        since: null,
        activities: [{ name: text, type: ACTIVITY_TYPE_WATCHING }],
        status: "online",
        afk: false,
      },
    },
  });
}

function startHeartbeat(interval) {
  clearInterval(heartbeat);
  // Jitter is recommended: the first beat lands inside the interval.
  heartbeat = setInterval(() => {
    send({ op: 1, d: sequence });
  }, Math.max(1000, interval * 0.9));
}

function stopHeartbeat() {
  clearInterval(heartbeat);
  heartbeat = null;
}

function scheduleReconnect(code) {
  if (stopping || STOP_CODES.has(code)) return;
  attempts += 1;
  const delay = Math.min(30_000, 2000 * 2 ** Math.min(attempts - 1, 4));
  log(`link closed (${code}); retrying in ${Math.round(delay / 1000)}s`);
  setTimeout(connect, delay);
}

function connect() {
  socket = new WebSocket(GATEWAY);

  socket.addEventListener("open", () => log("gateway open"));

  socket.addEventListener("message", (event) => {
    let payload;
    try {
      payload = JSON.parse(String(event.data));
    } catch {
      log("ignored a non-JSON gateway payload");
      return;
    }

    if (typeof payload.s === "number") sequence = payload.s;

    switch (payload.op) {
      case 10:
        attempts = 0;
        startHeartbeat(payload.d.heartbeat_interval);
        identify();
        break;
      case 11:
        break;
      case 1:
        send({ op: 1, d: sequence });
        break;
      case 7:
        log("Discord asked for a reconnect");
        socket.close(4000, "reconnect");
        break;
      case 9:
        log("Discord invalidated the session");
        sequence = null;
        socket.close(4000, "invalid session");
        break;
      case 0:
        if (payload.t === "READY") {
          const user = payload.d?.user;
          log(
            `connected as ${user?.username ?? "unknown"}#${user?.discriminator ?? "0"}`,
          );
          log(`activity set: Watching ${text}`);
        }
        break;
      default:
        break;
    }
  });

  socket.addEventListener("close", (event) => {
    stopHeartbeat();
    if (STOP_CODES.has(event.code)) {
      console.error(
        `[discord-presence] Discord rejected the bot token or intents (code ${event.code}).`,
      );
      process.exit(1);
    }
    scheduleReconnect(event.code);
  });

  socket.addEventListener("error", (error) => {
    console.error("[discord-presence] socket error", error?.message ?? error);
  });
}

function shutdown() {
  stopping = true;
  stopHeartbeat();
  try {
    socket?.close(1000, "shutdown");
  } finally {
    setTimeout(() => process.exit(0), 200);
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

log(`starting; activity: Watching ${text}`);
connect();
