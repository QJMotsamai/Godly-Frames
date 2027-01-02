#!/usr/bin/env node
/**
 * Publishes a compact JPEG preview of a rendered CI contact sheet to a GitHub Check Run
 * via `api.github.com` so both humans and automated visual-critique agents can inspect
 * real headless-Chromium rendered frames without committing binary artifacts to Git.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [nameArg, imgArg] = process.argv.slice(2);
const token = process.env.GITHUB_TOKEN;
const repo = process.env.GITHUB_REPOSITORY;
const sha = process.env.GITHUB_PR_HEAD_SHA || process.env.GITHUB_SHA;

if (!nameArg || !imgArg || !existsSync(resolve(imgArg))) {
  console.log('publish-visual-check: missing image, skipping');
  process.exit(0);
}
if (!token || !repo || !sha) {
  console.log('publish-visual-check: missing GitHub env, skipping');
  process.exit(0);
}

const outJpg = join(tmpdir(), `godly-preview-${process.pid}.jpg`);
let b64 = '';
try {
  // Fit comfortably under GitHub Check Run 65,535-char output.text limit
  for (const [w, q] of [[960, 5], [840, 6], [720, 7], [600, 9]]) {
    spawnSync('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-i', resolve(imgArg),
      '-vf', `scale=${w}:-2:flags=lanczos`,
      '-q:v', String(q), '-frames:v', '1', outJpg,
    ], { encoding: 'utf8', timeout: 20000 });
    if (existsSync(outJpg)) {
      const candidate = readFileSync(outJpg).toString('base64');
      if (candidate.length < 58000) {
        b64 = candidate;
        break;
      }
    }
  }
  if (!b64) throw new Error('Could not compress preview under 58KB base64');
  const bytes = statSync(outJpg).size;
  const payload = {
    name: nameArg,
    head_sha: sha,
    status: 'completed',
    conclusion: 'success',
    output: {
      title: `${nameArg} (${bytes} bytes JPEG preview)`,
      summary: `Rendered in real headless Chromium + FFmpeg. Original artifact uploaded to workflow run.`,
      text: `B64_JPEG_START:${b64}:B64_JPEG_END`,
    },
  };
  const res = await fetch(`https://api.github.com/repos/${repo}/check-runs`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    console.warn(`publish-visual-check: HTTP ${res.status} ${await res.text()}`);
  } else {
    const json = await res.json();
    console.log(`publish-visual-check: published check-run ${json.id} (${bytes}B JPEG, ${b64.length} b64 chars)`);
  }
} finally {
  try { if (existsSync(outJpg)) unlinkSync(outJpg); } catch {}
}
