# Run from the repository root:
#   docker build -f deploy/discord-presence/Dockerfile -t ragatlive-presence .
# The worker needs no packages and opens no port.
FROM node:24-alpine

WORKDIR /app
COPY scripts/discord-presence.mjs ./discord-presence.mjs

USER node
CMD ["node", "discord-presence.mjs"]
