/**
 * Deterministic client-side renderer cases for the 30 extended Godly Frames v3.1 blocks
 * plus extra GPU WebGL shaders (`cyber` synthwave 3D grid, `chrome` liquid metal) and
 * 3D Canvas wireframe polyhedron projection.
 */

export const EXTRA_SHADERS_JS = `
const fsCyber = \`
  precision mediump float;
  uniform vec2 u_res; uniform float u_t;
  void main() {
    vec2 uv = gl_FragCoord.xy / u_res;
    vec2 p = uv * 2.0 - 1.0; p.x *= u_res.x / u_res.y;
    vec3 sky = mix(vec3(0.05, 0.02, 0.16), vec3(0.28, 0.04, 0.34), clamp(1.0 - uv.y * 1.4, 0.0, 1.0));
    float sunD = length(p - vec2(0.0, 0.18));
    float sun = smoothstep(0.42, 0.39, sunD) * step(0.0, sin((uv.y - 0.5) * 90.0 - u_t * 2.0) + 0.55);
    vec3 sunCol = mix(vec3(1.0, 0.25, 0.55), vec3(1.0, 0.85, 0.25), clamp((uv.y - 0.42) * 3.0, 0.0, 1.0));
    vec3 col = mix(sky, sunCol, sun);
    if (uv.y < 0.48) {
      float z = 0.35 / max(0.015, 0.48 - uv.y);
      float gx = abs(fract(p.x * z * 0.55 + 0.5) - 0.5);
      float gz = abs(fract(z * 0.65 - u_t * 1.6) - 0.5);
      float line = smoothstep(0.06, 0.01, min(gx, gz));
      float fade = clamp((0.48 - uv.y) * 3.2, 0.0, 1.0);
      col = mix(vec3(0.03, 0.02, 0.09), vec3(0.18, 0.92, 1.0), line * fade * 0.85);
      col += vec3(0.95, 0.22, 0.68) * exp(-abs(uv.y - 0.48) * 18.0) * 0.6;
    }
    gl_FragColor = vec4(col, 1.0);
  }\`;
const fsChrome = \`
  precision mediump float;
  uniform vec2 u_res; uniform float u_t;
  void main() {
    vec2 uv = gl_FragCoord.xy / u_res;
    vec2 p = uv * 2.0 - 1.0; p.x *= u_res.x / u_res.y;
    for (int i = 1; i < 5; i++) {
      float fi = float(i);
      p.x += 0.35 / fi * sin(fi * 2.4 * p.y + u_t * 0.85 + fi);
      p.y += 0.35 / fi * cos(fi * 2.1 * p.x - u_t * 0.72 + fi);
    }
    float ridge = 0.5 + 0.5 * sin(p.x * 3.5 + p.y * 2.8);
    vec3 col = mix(vec3(0.04, 0.06, 0.14), vec3(0.86, 0.92, 1.0), pow(ridge, 3.0) * 0.65);
    col += vec3(0.22, 0.88, 1.0) * pow(1.0 - abs(ridge - 0.5) * 2.0, 4.0) * 0.4;
    col += vec3(0.68, 0.35, 1.0) * pow(ridge, 6.0) * 0.35;
    gl_FragColor = vec4(col, 1.0);
  }\`;
`;

export const EXTRA_BLOCKS_CASES_JS = `
      case 'webgl-cyber-grid': {
        return '<canvas class="gf-webgl" data-shader="cyber" width="640" height="360"></canvas>' +
          '<div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:calc(24 * var(--u));text-align:center">' +
            '<div class="gf-pill" style="opacity:' + e1.toFixed(3) + '"><span class="gf-dot"></span>' + esc(p.eyebrow) + '</div>' +
            '<div class="gf-h1 gf-grad-text" style="opacity:' + e1.toFixed(3) + ';transform:scale(' + (0.9 + 0.1 * e1).toFixed(3) + ')">' + esc(p.headline) + '</div>' +
            '<div class="gf-sub" style="opacity:' + e2.toFixed(3) + ';color:#e2e8f0">' + esc(p.subtitle) + '</div></div>';
      }
      case 'webgl-liquid-chrome': {
        return '<canvas class="gf-webgl" data-shader="chrome" width="640" height="360"></canvas>' +
          '<div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:calc(24 * var(--u));text-align:center">' +
            '<div class="gf-pill" style="opacity:' + e1.toFixed(3) + '">' + esc(p.eyebrow) + '</div>' +
            '<div class="gf-h1" style="color:#fff;text-shadow:0 10px 40px rgba(0,0,0,0.7);opacity:' + e1.toFixed(3) + '">' + esc(p.headline) + '</div>' +
            '<div class="gf-sub" style="opacity:' + e2.toFixed(3) + ';color:#e2e8f0">' + esc(p.subtitle) + '</div></div>';
      }
      case 'threejs-3d-stage': {
        return '<canvas class="gf-canvas3d" width="960" height="540" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas>' +
          '<div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:calc(22 * var(--u));text-align:center">' +
            '<div class="gf-pill" style="opacity:' + e1.toFixed(3) + '"><span class="gf-dot"></span>' + esc(p.eyebrow) + '</div>' +
            '<div class="gf-h1 gf-grad-text" style="opacity:' + e1.toFixed(3) + '">' + esc(p.headline) + '</div>' +
            '<div class="gf-sub" style="opacity:' + e2.toFixed(3) + '">' + esc(p.subtitle) + '</div></div>';
      }
      case 'iphone-mobile-mockup': {
        const rotY = mix(-18, -6, outCubic(u));
        return '<div class="gf-split">' +
          '<div style="display:flex;flex-direction:column;gap:calc(22 * var(--u));opacity:' + e1.toFixed(3) + '">' +
            '<div class="gf-pill" style="align-self:flex-start"><span class="gf-dot"></span>' + esc(p.eyebrow) + '</div>' +
            '<div class="gf-h2 gf-grad-text">' + esc(p.headline) + '</div>' +
            '<div class="gf-sub" style="text-align:left">' + esc(p.subtitle) + '</div>' +
            '<div class="gf-pill" style="align-self:flex-start;color:var(--warm);border-color:color-mix(in srgb,var(--warm) 55%,transparent)">' + esc(p.stat) + '</div>' +
          '</div>' +
          '<div style="display:flex;justify-content:center">' +
            '<div class="gf-glass" style="width:calc(360 * var(--u));height:calc(700 * var(--u));border-radius:calc(52 * var(--u));padding:calc(20 * var(--u));border:calc(6 * var(--u)) solid rgba(255,255,255,0.22);transform:perspective(1200px) rotateY(' + rotY.toFixed(2) + 'deg) scale(' + (0.9 + 0.1 * e1).toFixed(3) + ');display:flex;flex-direction:column;gap:calc(18 * var(--u))">' +
              '<div style="width:calc(110 * var(--u));height:calc(26 * var(--u));border-radius:99px;background:#000;margin:0 auto"></div>' +
              '<div style="font-family:var(--font-display);font-weight:800;font-size:calc(28 * var(--u));text-align:center;margin-top:calc(16 * var(--u))">' + esc(p.appTitle) + '</div>' +
              '<div class="gf-glass" style="padding:calc(22 * var(--u));background:linear-gradient(135deg,color-mix(in srgb,var(--primary) 26%,transparent),color-mix(in srgb,var(--accent) 26%,transparent))"><div style="font-size:calc(16 * var(--u));color:var(--muted)">LIVE PREVIEW</div><div style="font-size:calc(34 * var(--u));font-weight:900;margin-top:6px">1080p60</div></div>' +
              '<div class="gf-glass" style="padding:calc(20 * var(--u))"><div style="font-size:calc(18 * var(--u));color:#4ade80;font-weight:700">✓ Captions Synced</div><div class="gf-bar-track" style="height:calc(10 * var(--u))"><div class="gf-bar-fill" style="width:' + (e2*100).toFixed(1) + '%"></div></div></div>' +
              '<div class="gf-glass" style="padding:calc(20 * var(--u))"><div style="font-size:calc(18 * var(--u));color:var(--primary);font-weight:700">✓ H.264 Ready</div></div>' +
            '</div>' +
          '</div></div>';
      }
      case 'notification-stack-pop': {
        const list = [[p.n1Title, p.n1Body, '#4ade80'], [p.n2Title, p.n2Body, 'var(--primary)'], [p.n3Title, p.n3Body, 'var(--warm)']];
        const cards = list.map((n, i) => {
          const np = outBack(clamp((lt - 0.18 - i * 0.28) / 0.55, 0, 1));
          return '<div class="gf-glass" style="padding:calc(26 * var(--u)) calc(34 * var(--u));display:flex;align-items:center;gap:calc(20 * var(--u));opacity:' + clamp(np,0,1).toFixed(3) + ';transform:translateY(' + ((1-np)*60).toFixed(1) + 'px) scale(' + (0.9 + 0.1 * clamp(np,0,1)).toFixed(3) + ');border-left:calc(6 * var(--u)) solid ' + n[2] + '">' +
            '<div style="width:calc(18 * var(--u));height:calc(18 * var(--u));border-radius:50%;background:' + n[2] + ';box-shadow:0 0 18px ' + n[2] + '"></div>' +
            '<div><div style="font-family:var(--font-display);font-weight:800;font-size:calc(26 * var(--u))">' + esc(n[0]) + '</div><div style="font-size:calc(21 * var(--u));color:var(--muted);margin-top:4px">' + esc(n[1]) + '</div></div>' +
          '</div>';
        }).join('');
        return '<div style="width:100%;max-width:calc(1120 * var(--u));display:flex;flex-direction:column;gap:calc(24 * var(--u))">' +
          '<div class="gf-h2 gf-grad-text" style="text-align:center;opacity:' + e1.toFixed(3) + '">' + esc(p.headline) + '</div>' + cards + '</div>';
      }
      case 'chat-ai-prompt-demo': {
        const up = String(p.userPrompt || '');
        const ar = String(p.agentReply || '');
        const uTyped = up.slice(0, Math.floor(clamp((lt - 0.1) / 1.0, 0, 1) * up.length));
        const aP = outCubic(clamp((lt - 1.2) / 0.7, 0, 1));
        const aTyped = ar.slice(0, Math.floor(clamp((lt - 1.35) / 1.2, 0, 1) * ar.length));
        return '<div class="gf-glass" style="width:100%;max-width:calc(1320 * var(--u));padding:calc(48 * var(--u));display:flex;flex-direction:column;gap:calc(28 * var(--u))">' +
          '<div style="align-self:flex-end;max-width:80%;background:linear-gradient(120deg,var(--primary),var(--accent));color:#050814;font-weight:700;font-size:calc(26 * var(--u));padding:calc(22 * var(--u)) calc(30 * var(--u));border-radius:calc(24 * var(--u)) calc(24 * var(--u)) 4px calc(24 * var(--u))">' + esc(uTyped) + '</div>' +
          '<div class="gf-glass" style="align-self:flex-start;max-width:88%;padding:calc(26 * var(--u)) calc(32 * var(--u));opacity:' + aP.toFixed(3) + ';transform:translateY(' + ((1-aP)*28).toFixed(1) + 'px);border-color:var(--primary)">' +
            '<div class="gf-pill" style="margin-bottom:calc(14 * var(--u));font-size:calc(15 * var(--u))"><span class="gf-dot"></span>' + esc(p.toolBadge) + '</div>' +
            '<div style="font-size:calc(26 * var(--u));line-height:1.45;color:var(--text)">' + esc(aTyped) + '</div>' +
          '</div></div>';
      }
      case 'code-diff-spotlight': {
        const gP = outCubic(clamp((lt - 0.75) / 0.7, 0, 1));
        return '<div class="gf-browser" style="max-width:calc(1480 * var(--u));opacity:' + e1.toFixed(3) + '">' +
          '<div class="gf-chrome-bar"><div class="gf-traffic"><span style="background:#f43f5e"></span><span style="background:#fbbf24"></span><span style="background:#10b981"></span></div><div class="gf-url">' + esc(p.fileName) + ' · diff</div></div>' +
          '<div class="gf-term-body" style="font-size:calc(24 * var(--u))">' +
            '<div style="background:rgba(244,63,94,0.16);color:#fda4af;padding:calc(10 * var(--u)) calc(18 * var(--u));border-radius:8px">' + esc(p.removed1) + '</div>' +
            '<div style="background:rgba(244,63,94,0.16);color:#fda4af;padding:calc(10 * var(--u)) calc(18 * var(--u));border-radius:8px;margin-top:8px">' + esc(p.removed2) + '</div>' +
            '<div style="background:rgba(52,211,153,0.18);color:#6ee7b7;padding:calc(12 * var(--u)) calc(18 * var(--u));border-radius:8px;margin-top:16px;opacity:' + gP.toFixed(3) + ';transform:translateX(' + ((1-gP)*30).toFixed(1) + 'px)">' + esc(p.added1) + '</div>' +
            '<div style="background:rgba(52,211,153,0.18);color:#6ee7b7;padding:calc(12 * var(--u)) calc(18 * var(--u));border-radius:8px;margin-top:8px;opacity:' + gP.toFixed(3) + ';transform:translateX(' + ((1-gP)*30).toFixed(1) + 'px)">' + esc(p.added2) + '</div>' +
          '</div></div>';
      }
      case 'feature-checklist-reveal': {
        const items = [p.item1, p.item2, p.item3, p.item4].map((it, i) => {
          const ip = outBack(clamp((lt - 0.16 - i * 0.2) / 0.55, 0, 1));
          return '<div class="gf-glass" style="padding:calc(22 * var(--u)) calc(30 * var(--u));display:flex;align-items:center;gap:calc(18 * var(--u));font-size:calc(26 * var(--u));font-weight:700;opacity:' + clamp(ip,0,1).toFixed(3) + ';transform:translateX(' + ((1-ip)*-40).toFixed(1) + 'px)">' +
            '<span style="color:#4ade80;font-size:calc(30 * var(--u))">✓</span><span>' + esc(it) + '</span></div>';
        }).join('');
        return '<div style="width:100%;max-width:calc(1320 * var(--u));display:flex;flex-direction:column;gap:calc(20 * var(--u))">' +
          '<div class="gf-h2 gf-grad-text" style="margin-bottom:calc(10 * var(--u));opacity:' + e1.toFixed(3) + '">' + esc(p.title) + '</div>' + items + '</div>';
      }
      case 'keyboard-shortcut-hud': {
        const q = String(p.query || '');
        const typed = q.slice(0, Math.floor(clamp((lt - 0.25) / 0.95, 0, 1) * q.length));
        const rows = [p.action1, p.action2, p.action3].map((a, i) =>
          '<div style="padding:calc(18 * var(--u)) calc(24 * var(--u));border-radius:12px;font-size:calc(24 * var(--u));font-weight:700;' + (i === 0 ? 'background:color-mix(in srgb,var(--primary) 18%,transparent);border:1px solid var(--primary);color:var(--primary)' : 'color:var(--muted)') + '">' + esc(a) + '</div>'
        ).join('');
        return '<div class="gf-glass" style="width:100%;max-width:calc(1120 * var(--u));padding:calc(36 * var(--u));display:flex;flex-direction:column;gap:calc(16 * var(--u));opacity:' + e1.toFixed(3) + ';transform:scale(' + (0.92 + 0.08 * e1).toFixed(3) + ')">' +
          '<div style="display:flex;align-items:center;gap:calc(16 * var(--u));padding-bottom:calc(20 * var(--u));border-bottom:1px solid rgba(255,255,255,0.12)">' +
            '<span class="gf-pill" style="border-radius:10px;padding:calc(8 * var(--u)) calc(14 * var(--u))">' + esc(p.shortcut) + '</span>' +
            '<span style="font-size:calc(28 * var(--u));font-weight:700">' + esc(typed) + '<span class="gf-cursor"></span></span>' +
          '</div>' + rows + '</div>';
      }
      case 'kanban-board-flow': {
        const cols = [[p.col1, p.card1, 'var(--muted)'], [p.col2, p.card2, 'var(--primary)'], [p.col3, p.card3, '#4ade80']].map((c, i) => {
          const cp = outBack(clamp((lt - 0.16 - i * 0.22) / 0.55, 0, 1));
          return '<div class="gf-glass gf-card" style="opacity:' + clamp(cp,0,1).toFixed(3) + ';transform:translateY(' + ((1-cp)*40).toFixed(1) + 'px)">' +
            '<div style="font-family:var(--font-mono);font-size:calc(18 * var(--u));color:' + c[2] + ';letter-spacing:0.15em">' + esc(c[0]) + '</div>' +
            '<div class="gf-glass" style="margin-top:calc(20 * var(--u));padding:calc(24 * var(--u));font-family:var(--font-display);font-weight:800;font-size:calc(26 * var(--u));border-color:' + c[2] + '">' + esc(c[1]) + '</div>' +
          '</div>';
        }).join('');
        return '<div style="width:100%;max-width:calc(1460 * var(--u));display:flex;flex-direction:column;gap:calc(28 * var(--u))">' +
          '<div class="gf-h2" style="text-align:center">' + esc(p.title) + '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:calc(24 * var(--u))">' + cols + '</div></div>';
      }
      case 'donut-ring-metrics': {
        const rings = [
          [p.m1Label, Number(p.m1Pct) || 100, null, 'var(--primary)'],
          [p.m2Label, Number(p.m2Pct) || 100, null, 'var(--accent)'],
          [p.m3Label, Number(p.m3Pct) || 0, p.m3Text || '0%', '#4ade80'],
        ].map((r, i) => {
          const rp = outCubic(clamp((lt - 0.18 - i * 0.16) / 0.9, 0, 1));
          const circ = 2 * Math.PI * 76;
          const pct = r[1] * rp;
          return '<div class="gf-glass" style="padding:calc(34 * var(--u));display:flex;flex-direction:column;align-items:center;gap:calc(18 * var(--u))">' +
            '<svg width="190" height="190" viewBox="0 0 190 190"><circle cx="95" cy="95" r="76" fill="none" stroke="rgba(148,163,184,0.18)" stroke-width="14"/>' +
            '<circle cx="95" cy="95" r="76" fill="none" stroke="' + r[3] + '" stroke-width="14" stroke-linecap="round" transform="rotate(-90 95 95)" stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + (circ * (1 - pct / 100)).toFixed(1) + '"/>' +
            '<text x="95" y="106" text-anchor="middle" fill="#fff" font-size="38" font-weight="900" font-family="sans-serif">' + (r[2] ? esc(r[2]) : Math.round(pct) + '%') + '</text></svg>' +
            '<div style="font-family:var(--font-mono);font-size:calc(20 * var(--u));letter-spacing:0.14em;color:var(--muted)">' + esc(r[0]) + '</div></div>';
        }).join('');
        return '<div style="width:100%;max-width:calc(1380 * var(--u));display:flex;flex-direction:column;gap:calc(30 * var(--u))">' +
          '<div class="gf-h2 gf-grad-text" style="text-align:center">' + esc(p.title) + '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:calc(26 * var(--u))">' + rings + '</div></div>';
      }
      case 'timeline-roadmap-steps': {
        const steps = [p.s1, p.s2, p.s3, p.s4];
        const lineP = outCubic(clamp(lt / 1.4, 0, 1));
        const nodes = steps.map((s, i) => {
          const active = lineP >= i / 3.4;
          return '<div style="display:flex;flex-direction:column;align-items:center;gap:calc(16 * var(--u));flex:1;opacity:' + (active ? 1 : 0.35) + '">' +
            '<div style="width:calc(56 * var(--u));height:calc(56 * var(--u));border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:calc(24 * var(--u));background:' + (active ? 'var(--primary)' : 'var(--surface)') + ';color:' + (active ? '#050814' : '#fff') + ';box-shadow:' + (active ? '0 0 28px var(--primary)' : 'none') + '">0' + (i+1) + '</div>' +
            '<div style="font-family:var(--font-display);font-weight:800;font-size:calc(24 * var(--u));text-align:center">' + esc(s) + '</div></div>';
        }).join('');
        return '<div style="width:100%;max-width:calc(1480 * var(--u));display:flex;flex-direction:column;gap:calc(44 * var(--u))">' +
          '<div class="gf-h2 gf-grad-text" style="text-align:center">' + esc(p.title) + '</div>' +
          '<div style="position:relative;display:flex;justify-content:space-between;align-items:flex-start">' +
            '<div style="position:absolute;top:calc(28 * var(--u));left:10%;right:10%;height:6px;background:rgba(148,163,184,0.2);border-radius:99px"><div style="height:100%;width:' + (lineP*100).toFixed(1) + '%;background:linear-gradient(90deg,var(--primary),var(--accent));border-radius:99px"></div></div>' +
            nodes + '</div></div>';
      }
      case 'world-latency-map': {
        const pulse = 1 + 0.35 * Math.sin(lt * 5);
        const pts = [[180,170,'SFO'],[330,190,'NYC'],[540,145,'LON'],[620,275,'JNB'],[820,175,'TYO'],[890,305,'SYD']];
        const svgNodes = pts.map(pt => '<circle cx="' + pt[0] + '" cy="' + pt[1] + '" r="' + (10*pulse).toFixed(1) + '" fill="var(--primary)" opacity="0.28"/><circle cx="' + pt[0] + '" cy="' + pt[1] + '" r="6" fill="var(--primary)"/><text x="' + pt[0] + '" y="' + (pt[1]+24) + '" text-anchor="middle" fill="#cbd5e1" font-size="14" font-family="monospace">' + pt[2] + '</text>').join('');
        return '<div class="gf-glass" style="width:100%;max-width:calc(1460 * var(--u));padding:calc(46 * var(--u));display:flex;flex-direction:column;gap:calc(22 * var(--u))">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px"><div class="gf-pill"><span class="gf-dot"></span>' + esc(p.eyebrow) + '</div><div class="gf-pill" style="color:#4ade80;border-color:rgba(74,222,128,0.45)">' + esc(p.metric) + '</div></div>' +
          '<div class="gf-h2 gf-grad-text">' + esc(p.title) + '</div><div class="gf-sub" style="text-align:left">' + esc(p.subtitle) + '</div>' +
          '<svg viewBox="0 0 1050 360" style="width:100%;height:auto"><path d="M180,170 Q255,110 330,190 T540,145 T620,275 T820,175 T890,305" fill="none" stroke="var(--primary)" stroke-width="3" stroke-dasharray="10 8" stroke-dashoffset="' + (-lt*80).toFixed(1) + '"/>' + svgNodes + '</svg></div>';
      }
      case 'live-ticker-ribbon': {
        const shift = -(lt * 220) % 1200;
        return '<div style="width:100%;display:flex;flex-direction:column;align-items:center;gap:calc(36 * var(--u));overflow:hidden">' +
          '<div class="gf-h1 gf-grad-text" style="opacity:' + e1.toFixed(3) + '">' + esc(p.headline) + '</div>' +
          '<div style="width:100%;background:rgba(56,232,255,0.12);border-top:2px solid var(--primary);border-bottom:2px solid var(--primary);padding:calc(22 * var(--u)) 0;overflow:hidden">' +
            '<div class="gf-marquee-row" style="transform:translateX(' + shift.toFixed(1) + 'px);font-family:var(--font-mono);font-size:calc(32 * var(--u));color:var(--primary)">' + esc(p.ticker) + ' · ' + esc(p.ticker) + '</div></div>' +
          '<div class="gf-sub" style="opacity:' + e2.toFixed(3) + '">' + esc(p.sub) + '</div></div>';
      }
      case 'funnel-conversion-bars': {
        const rows = [[p.f1Label,p.f1Val,100],[p.f2Label,p.f2Val,82],[p.f3Label,p.f3Val,64],[p.f4Label,p.f4Val,46]].map((f, i) => {
          const fp = outCubic(clamp((lt - 0.14 - i * 0.16) / 0.7, 0, 1));
          return '<div style="width:' + (f[2]*fp).toFixed(1) + '%;min-width:260px;margin:0 auto;padding:calc(20 * var(--u)) calc(32 * var(--u));border-radius:16px;background:linear-gradient(90deg,color-mix(in srgb,var(--primary) ' + (38-i*6) + '%,transparent),color-mix(in srgb,var(--accent) ' + (42-i*6) + '%,transparent));border:1px solid color-mix(in srgb,var(--primary) 50%,transparent);display:flex;justify-content:space-between;font-weight:800;font-size:calc(25 * var(--u));opacity:' + fp.toFixed(3) + '"><span>' + esc(f[0]) + '</span><span style="color:var(--primary)">' + esc(f[1]) + '</span></div>';
        }).join('');
        return '<div style="width:100%;max-width:calc(1320 * var(--u));display:flex;flex-direction:column;gap:calc(18 * var(--u))">' +
          '<div class="gf-h2 gf-grad-text" style="text-align:center;margin-bottom:calc(12 * var(--u))">' + esc(p.title) + '</div>' + rows + '</div>';
      }
      case 'scorecard-grade-a': {
        const scores = [p.g1, p.g2, p.g3, p.g4].map((g, i) => {
          const sp = outCubic(clamp((lt - 0.12 - i * 0.14) / 0.8, 0, 1));
          const val = Math.round(100 * sp);
          return '<div class="gf-glass" style="padding:calc(30 * var(--u));display:flex;flex-direction:column;align-items:center;gap:calc(14 * var(--u));border-color:rgba(74,222,128,0.45)">' +
            '<div style="width:calc(120 * var(--u));height:calc(120 * var(--u));border-radius:50%;border:calc(10 * var(--u)) solid #4ade80;display:flex;align-items:center;justify-content:center;font-size:calc(42 * var(--u));font-weight:900;color:#4ade80;box-shadow:0 0 36px rgba(74,222,128,0.28)">' + val + '</div>' +
            '<div style="font-family:var(--font-mono);font-weight:700;font-size:calc(20 * var(--u))">' + esc(g) + '</div></div>';
        }).join('');
        return '<div style="width:100%;max-width:calc(1440 * var(--u));display:flex;flex-direction:column;gap:calc(30 * var(--u))">' +
          '<div class="gf-h2" style="text-align:center">' + esc(p.title) + '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:calc(22 * var(--u))">' + scores + '</div></div>';
      }
      case 'word-slam-rhythm': {
        const words = String(p.words || 'CODE,CREATE,DOMINATE').split(',').map(s => s.trim()).filter(Boolean);
        const idx = Math.min(words.length - 1, Math.floor(u * words.length));
        const subU = (u * words.length) - idx;
        const sc = 0.82 + 0.22 * outBack(clamp(subU * 2.6, 0, 1));
        return '<div class="gf-h1 ' + (idx % 2 === 1 ? 'gf-grad-text' : '') + '" style="font-size:calc(168 * var(--u));transform:scale(' + sc.toFixed(3) + ')">' + esc(words[idx]) + '</div>';
      }
      case 'editorial-magazine-cover': {
        return '<div class="gf-split">' +
          '<div style="display:flex;flex-direction:column;gap:calc(20 * var(--u))">' +
            '<div style="font-family:var(--font-mono);letter-spacing:0.25em;color:var(--warm);font-size:calc(18 * var(--u))">' + esc(p.issue) + '</div>' +
            '<div class="gf-h1" style="text-align:left;font-size:calc(132 * var(--u));letter-spacing:0.06em;opacity:' + e1.toFixed(3) + '">' + esc(p.masthead) + '</div>' +
            '<div class="gf-h2 gf-grad-text" style="font-size:calc(46 * var(--u));opacity:' + e2.toFixed(3) + '">' + esc(p.headline) + '</div>' +
          '</div>' +
          '<div class="gf-media-box" style="aspect-ratio:4/5;max-height:calc(780 * var(--u));opacity:' + e1.toFixed(3) + '"><img src="' + esc(resolveMedia(p.mediaUrl)) + '" alt="Editorial cover"/></div></div>';
      }
      case 'typewriter-manifesto': {
        const body = String(p.body || '');
        const shown = body.slice(0, Math.floor(clamp(u * 1.15, 0, 1) * body.length));
        return '<div style="width:100%;max-width:calc(1280 * var(--u));display:flex;flex-direction:column;gap:calc(26 * var(--u))">' +
          '<div class="gf-pill" style="align-self:flex-start"><span class="gf-dot"></span>' + esc(p.eyebrow) + '</div>' +
          '<div class="gf-h2" style="font-size:calc(58 * var(--u));line-height:1.28">' + esc(shown) + '<span class="gf-cursor"></span></div></div>';
      }
      case 'highlight-marker-quote': {
        const hp = outExpo(clamp((lt - 0.35) / 0.85, 0, 1));
        return '<div class="gf-h2" style="max-width:calc(1360 * var(--u));text-align:center;line-height:1.35;font-size:calc(62 * var(--u))">' +
          esc(p.before) +
          '<span style="position:relative;display:inline-block;padding:0 calc(14 * var(--u));color:#050814;background:linear-gradient(90deg,var(--primary),var(--warm));background-size:' + (hp*100).toFixed(1) + '% 100%;background-repeat:no-repeat;border-radius:12px">' + esc(p.highlighted) + '</span>' +
          esc(p.after) + '</div>';
      }
      case 'countdown-launch-clock': {
        const steps = ['3', '2', '1', String(p.finalWord || 'LAUNCH')];
        const idx = Math.min(3, Math.floor(u * 4));
        const subU = (u * 4) - idx;
        const sc = 0.75 + 0.3 * outBack(clamp(subU * 2.5, 0, 1));
        return '<div style="display:flex;flex-direction:column;align-items:center;gap:calc(22 * var(--u))">' +
          '<div class="gf-h1 gf-grad-text" style="font-size:calc(' + (idx < 3 ? 240 : 150) + ' * var(--u));transform:scale(' + sc.toFixed(3) + ')">' + esc(steps[idx]) + '</div>' +
          '<div class="gf-pill" style="opacity:' + (idx === 3 ? 1 : 0.65) + '">' + esc(p.subtitle) + '</div></div>';
      }
      case 'youtube-subscribe-bell': {
        const clicked = lt > 1.1;
        return '<div class="gf-glass" style="padding:calc(36 * var(--u)) calc(48 * var(--u));display:flex;align-items:center;gap:calc(34 * var(--u));opacity:' + e1.toFixed(3) + ';transform:scale(' + (0.9 + 0.1 * e1).toFixed(3) + ')">' +
          '<div style="width:calc(88 * var(--u));height:calc(88 * var(--u));border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--accent));display:flex;align-items:center;justify-content:center;font-weight:900;font-size:calc(36 * var(--u));color:#050814">G</div>' +
          '<div><div style="font-family:var(--font-display);font-weight:800;font-size:calc(34 * var(--u))">' + esc(p.channel) + '</div><div style="font-family:var(--font-mono);font-size:calc(20 * var(--u));color:var(--muted)">' + esc(p.handle) + '</div></div>' +
          '<div style="padding:calc(18 * var(--u)) calc(34 * var(--u));border-radius:99px;font-weight:900;font-size:calc(22 * var(--u));background:' + (clicked ? '#22c55e' : '#ef4444') + ';color:#fff;transform:scale(' + (clicked ? 1.08 : 1) + ')">' + (clicked ? '✓ SUBSCRIBED 🔔' : esc(p.cta)) + '</div></div>';
      }
      case 'tweet-social-proof': {
        return '<div class="gf-glass" style="width:100%;max-width:calc(1140 * var(--u));padding:calc(48 * var(--u));display:flex;flex-direction:column;gap:calc(24 * var(--u));opacity:' + e1.toFixed(3) + ';transform:translateY(' + ((1-e1)*32).toFixed(1) + 'px)">' +
          '<div style="display:flex;align-items:center;gap:calc(18 * var(--u))"><div style="width:calc(64 * var(--u));height:calc(64 * var(--u));border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--accent))"></div><div><div style="font-weight:800;font-size:calc(28 * var(--u))">' + esc(p.author) + ' <span style="color:var(--primary)">✓</span></div><div style="color:var(--muted);font-size:calc(20 * var(--u))">' + esc(p.handle) + '</div></div></div>' +
          '<div style="font-size:calc(34 * var(--u));line-height:1.4">' + esc(p.body) + '</div>' +
          '<div style="display:flex;gap:calc(36 * var(--u));font-family:var(--font-mono);font-size:calc(22 * var(--u));color:var(--primary)"><span>♥ ' + esc(p.likes) + '</span><span>↻ ' + esc(p.reposts) + '</span></div></div>';
      }
      case 'before-after-slider': {
        const splitPct = 20 + 60 * (0.5 - 0.5 * Math.cos(u * Math.PI * 2));
        return '<div style="position:relative;width:100%;max-width:calc(1460 * var(--u));aspect-ratio:16/9;border-radius:calc(26 * var(--u));overflow:hidden;border:2px solid rgba(255,255,255,0.2)">' +
          '<img src="' + esc(resolveMedia(p.rightUrl)) + '" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"/>' +
          '<div style="position:absolute;inset:0;clip-path:inset(0 ' + (100 - splitPct).toFixed(2) + '% 0 0)"><img src="' + esc(resolveMedia(p.leftUrl)) + '" style="width:100%;height:100%;object-fit:cover"/></div>' +
          '<div style="position:absolute;top:0;bottom:0;left:' + splitPct.toFixed(2) + '%;width:4px;background:var(--primary);box-shadow:0 0 24px var(--primary)"></div>' +
          '<div class="gf-pill" style="position:absolute;top:24px;left:24px">' + esc(p.leftLabel) + '</div>' +
          '<div class="gf-pill" style="position:absolute;top:24px;right:24px">' + esc(p.rightLabel) + '</div></div>';
      }
      case 'pip-broll-explainer': {
        return '<div style="position:relative;width:100%;max-width:calc(1500 * var(--u));aspect-ratio:16/9;border-radius:calc(28 * var(--u));overflow:hidden;border:1.5px solid rgba(255,255,255,0.18)">' +
          '<img src="' + esc(resolveMedia(p.mainUrl)) + '" style="width:100%;height:100%;object-fit:cover"/>' +
          '<div class="gf-pill" style="position:absolute;top:24px;left:24px"><span class="gf-dot"></span>' + esc(p.badge) + '</div>' +
          '<div class="gf-glass" style="position:absolute;left:24px;bottom:24px;padding:calc(18 * var(--u)) calc(28 * var(--u));font-family:var(--font-display);font-weight:800;font-size:calc(30 * var(--u))">' + esc(p.title) + '</div>' +
          '<div style="position:absolute;right:28px;bottom:28px;width:28%;aspect-ratio:16/10;border-radius:20px;overflow:hidden;border:3px solid var(--primary);box-shadow:0 20px 60px rgba(0,0,0,0.75);transform:scale(' + (0.9 + 0.1 * e2).toFixed(3) + ')"><img src="' + esc(resolveMedia(p.pipUrl)) + '" style="width:100%;height:100%;object-fit:cover"/></div></div>';
      }
      case 'reel-listicle-top3': {
        const items = [p.n1, p.n2, p.n3].map((it, i) => {
          const ip = outBack(clamp((lt - 0.18 - i * 0.25) / 0.55, 0, 1));
          return '<div class="gf-glass" style="padding:calc(28 * var(--u)) calc(34 * var(--u));font-family:var(--font-display);font-weight:800;font-size:calc(32 * var(--u));opacity:' + clamp(ip,0,1).toFixed(3) + ';transform:translateY(' + ((1-ip)*44).toFixed(1) + 'px);border-left:calc(8 * var(--u)) solid var(--primary)">' + esc(it) + '</div>';
        }).join('');
        return '<div style="width:100%;max-width:calc(1120 * var(--u));display:flex;flex-direction:column;gap:calc(24 * var(--u))">' +
          '<div class="gf-h2 gf-grad-text" style="text-align:center">' + esc(p.title) + '</div>' + items + '</div>';
      }
      case 'gsap-timeline-slot': {
        return '<div style="display:flex;flex-direction:column;align-items:center;gap:calc(26 * var(--u));text-align:center">' +
          '<div class="gf-pill"><span class="gf-dot"></span>' + esc(p.badge) + '</div>' +
          '<div class="gf-h1 gf-grad-text" style="transform:translateY(' + ((1-outBack(clamp(lt/0.7,0,1)))*60).toFixed(1) + 'px)">' + esc(p.headline) + '</div>' +
          '<div class="gf-sub" style="opacity:' + e2.toFixed(3) + '">' + esc(p.subtitle) + '</div></div>';
      }
      case 'lottie-json-slot': {
        const rot = lt * 120;
        return '<div style="display:flex;flex-direction:column;align-items:center;gap:calc(24 * var(--u));text-align:center">' +
          '<div class="gf-pill"><span class="gf-dot"></span>' + esc(p.badge) + '</div>' +
          '<svg width="160" height="160" viewBox="0 0 160 160" style="transform:rotate(' + rot.toFixed(1) + 'deg)"><polygon points="80,10 145,48 145,112 80,150 15,112 15,48" fill="none" stroke="var(--primary)" stroke-width="6"/><polygon points="80,28 128,56 128,104 80,132 32,104 32,56" fill="none" stroke="var(--accent)" stroke-width="5"/></svg>' +
          '<div class="gf-h2 gf-grad-text">' + esc(p.headline) + '</div><div class="gf-sub">' + esc(p.subtitle) + '</div></div>';
      }
      case 'brand-logo-sting': {
        const draw = outExpo(clamp(lt / 0.9, 0, 1));
        return '<div style="display:flex;flex-direction:column;align-items:center;gap:calc(24 * var(--u));text-align:center">' +
          '<svg width="150" height="150" viewBox="0 0 150 150"><rect x="15" y="15" width="120" height="120" rx="30" fill="none" stroke="var(--primary)" stroke-width="8" pathLength="100" stroke-dasharray="100" stroke-dashoffset="' + ((1-draw)*100).toFixed(1) + '"/><polygon points="60,46 108,75 60,104" fill="var(--primary)" opacity="' + e2.toFixed(3) + '"/></svg>' +
          '<div class="gf-h1 gf-grad-text" style="opacity:' + e2.toFixed(3) + '">' + esc(p.brand) + '</div>' +
          '<div class="gf-pill" style="opacity:' + e3.toFixed(3) + '">' + esc(p.tagline) + '</div></div>';
      }
      case 'qr-code-cta-endcard': {
        let cells = '';
        for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
          const corner = (r < 3 && c < 3) || (r < 3 && c > 5) || (r > 5 && c < 3);
          const bit = corner || (((r * 13 + c * 7 + 5) % 3) !== 0);
          if (bit) cells += '<rect x="' + (12 + c * 16) + '" y="' + (12 + r * 16) + '" width="13" height="13" rx="2" fill="#050814"/>';
        }
        return '<div class="gf-glass" style="padding:calc(52 * var(--u));display:flex;align-items:center;gap:calc(48 * var(--u));opacity:' + e1.toFixed(3) + '">' +
          '<div style="background:#fff;padding:14px;border-radius:18px"><svg width="168" height="168" viewBox="0 0 168 168">' + cells + '</svg></div>' +
          '<div style="display:flex;flex-direction:column;gap:calc(18 * var(--u))"><div class="gf-pill" style="align-self:flex-start"><span class="gf-dot"></span>' + esc(p.badge) + '</div><div class="gf-h2 gf-grad-text">' + esc(p.headline) + '</div><div style="font-family:var(--font-mono);font-size:calc(24 * var(--u));color:var(--primary)">' + esc(p.url) + '</div></div></div>';
      }
      case 'video-broll-stage': {
        const vSrc = p.videoUrl ? resolveMedia(p.videoUrl) : '';
        const poster = resolveMedia(p.posterUrl || '/assets/godly-demo-3d-loop.png');
        const trimStart = Number(p.trimStart) || 0;
        const targetT = Math.max(0, trimStart + lt);
        const layout = String(p.layout || 'device-frame');
        const mediaEl = vSrc
          ? '<video class="gf-video" data-src="' + esc(vSrc) + '" data-target-time="' + targetT.toFixed(4) + '" src="' + esc(vSrc) + '" poster="' + esc(poster) + '" muted playsinline preload="auto" style="width:100%;height:100%;object-fit:cover;display:block"></video>'
          : '<img src="' + esc(poster) + '" alt="Video B-roll poster" style="width:100%;height:100%;object-fit:cover;display:block"/>';
        if (layout === 'full') {
          return '<div style="position:relative;width:100%;max-width:calc(1680 * var(--u));aspect-ratio:16/9;border-radius:calc(24 * var(--u));overflow:hidden;border:1.5px solid color-mix(in srgb,var(--primary) 40%,transparent)">' +
            mediaEl +
            '<div class="gf-pill" style="position:absolute;top:calc(24 * var(--u));left:calc(24 * var(--u));opacity:' + clamp(e1,0,1).toFixed(3) + '"><span class="gf-dot"></span>' + esc(p.badge) + '</div>' +
            '<div class="gf-glass" style="position:absolute;left:calc(24 * var(--u));right:calc(24 * var(--u));bottom:calc(24 * var(--u));padding:calc(22 * var(--u)) calc(30 * var(--u));opacity:' + clamp(e2,0,1).toFixed(3) + '"><div style="font-family:var(--font-display);font-weight:900;font-size:calc(32 * var(--u))">' + esc(p.headline) + '</div><div style="font-size:calc(20 * var(--u));color:var(--muted);margin-top:calc(6 * var(--u))">' + esc(p.caption) + '</div></div></div>';
        }
        return '<div style="width:100%;max-width:calc(1600 * var(--u));display:grid;grid-template-columns:' + (DATA.isVertical ? '1fr' : '1.35fr 0.9fr') + ';gap:calc(38 * var(--u));align-items:center">' +
          '<div class="gf-glass" style="padding:calc(16 * var(--u));border-radius:calc(28 * var(--u));opacity:' + clamp(e1,0,1).toFixed(3) + ';transform:scale(' + (0.94 + 0.06 * clamp(e1,0,1)).toFixed(3) + ')">' +
            '<div style="display:flex;align-items:center;gap:calc(8 * var(--u));padding:0 calc(8 * var(--u)) calc(12 * var(--u))"><span style="width:11px;height:11px;border-radius:50%;background:#ef4444"></span><span style="width:11px;height:11px;border-radius:50%;background:#f59e0b"></span><span style="width:11px;height:11px;border-radius:50%;background:#22c55e"></span><span style="margin-left:auto;font-family:var(--font-mono);font-size:calc(15 * var(--u));color:var(--muted)">t=' + targetT.toFixed(2) + 's</span></div>' +
            '<div style="aspect-ratio:16/9;border-radius:calc(18 * var(--u));overflow:hidden;background:#000">' + mediaEl + '</div>' +
          '</div>' +
          '<div style="display:flex;flex-direction:column;gap:calc(20 * var(--u));opacity:' + clamp(e2,0,1).toFixed(3) + '">' +
            '<div class="gf-pill" style="align-self:flex-start"><span class="gf-dot"></span>' + esc(p.badge) + '</div>' +
            '<div class="gf-h2">' + esc(p.headline) + '</div>' +
            '<div class="gf-sub" style="text-align:left">' + esc(p.caption) + '</div>' +
          '</div></div>';
      }
      case 'custom-html-scene': {
        const scopedCss = String(p.css || '').split('</style').join('<\\/style');
        const rawHtml = String(p.html || '');
        return (scopedCss ? '<style>' + scopedCss + '</style>' : '') +
          '<div class="gf-custom-root" data-clip-id="' + esc(clip.id) + '" style="width:100%;display:flex;justify-content:center;align-items:center">' + rawHtml + '</div>';
      }
`;

export const CANVAS3D_HELPER_JS = `
  function renderCanvas3D(canvas, localTime) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const verts = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
    const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    const ay = localTime * 0.9, ax = 0.45 + Math.sin(localTime * 0.7) * 0.25;
    const cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
    const proj = verts.map(([x, y, z]) => {
      const rx = x * cy - z * sy, rz0 = x * sy + z * cy;
      const ry = y * cx - rz0 * sx, rz = y * sx + rz0 * cx + 4.2;
      const s = 340 / rz;
      return [w * 0.5 + rx * s, h * 0.5 + ry * s];
    });
    // Deterministic orbiting particles
    for (let i = 0; i < 40; i++) {
      const ang = i * 0.618 * Math.PI * 2 + localTime * (0.3 + (i % 5) * 0.12);
      const rad = 140 + (i % 7) * 42;
      const px = w * 0.5 + Math.cos(ang) * rad * 1.4;
      const py = h * 0.5 + Math.sin(ang * 1.3) * rad * 0.7;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(56,232,255,0.55)' : 'rgba(139,92,246,0.55)';
      ctx.beginPath(); ctx.arc(px, py, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(56,232,255,0.75)';
    ctx.lineWidth = 2.5;
    for (const [a, b] of edges) {
      ctx.beginPath(); ctx.moveTo(proj[a][0], proj[a][1]); ctx.lineTo(proj[b][0], proj[b][1]); ctx.stroke();
    }
  }
`;
