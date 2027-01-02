# Godly Frames v3.2 — Pre-Warmed 1080p60 / 4K30 Studio & Cloud Render Container
# Bundles Node.js 22 + Playwright + Chromium + FFmpeg (libx264/AAC) + system fonts
# so deploys on Fly.io, Railway, Render, Hetzner, or Docker start rendering instantly.
FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    ffmpeg \
    fonts-inter \
    fonts-dejavu-core \
    fonts-noto-color-emoji \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV GODLY_BROWSER_PATH=/usr/bin/chromium \
    CHROME_PATH=/usr/bin/chromium \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    GODLY_NO_SANDBOX=1 \
    PORT=3333

WORKDIR /app
COPY package.json ./
RUN npm install --no-save playwright-core playwright
COPY src ./src
COPY scripts ./scripts
COPY examples ./examples
COPY docs ./docs
COPY SKILL.md LICENSE README.md ./

EXPOSE 3333 8124

# Default: launch the free local-first NLE Studio on 0.0.0.0:3333
CMD ["node", "src/cli/godly.mjs", "studio", "--host", "0.0.0.0", "--port", "3333"]
