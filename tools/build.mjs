// Generates every SVG in ../assets in dark + light variants.
// Usage: node tools/build.mjs            (uses cached stats in tools/stats.json)
//        node tools/build.mjs --stats    (refreshes language stats via `gh`, needs auth)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets');
mkdirSync(OUT, { recursive: true });

const font = (w) => readFileSync(join(ROOT, 'tools/fonts', `cascadia-${w}.woff2`)).toString('base64');
const FONT_CSS = `@font-face{font-family:'CM';font-weight:400;src:url(data:font/woff2;base64,${font(400)}) format('woff2')}` +
  `@font-face{font-family:'CM';font-weight:700;src:url(data:font/woff2;base64,${font(700)}) format('woff2')}`;
const FAMILY = `'CM','Cascadia Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`;
const CW = 0.586; // advance width / em for Cascadia Mono

const THEMES = {
  dark: { bg: '#0b0c0e', panel: '#111317', line: '#22262d', grid: '#1a1d22', text: '#ece8df', dim: '#8b9099', faint: '#4a4f57', accent: '#ffb020', accent2: '#ff6a1a', ok: '#3ddc84' },
  light: { bg: '#faf7f0', panel: '#ffffff', line: '#e3dccd', grid: '#ece6d8', text: '#191817', dim: '#66625b', faint: '#aaa397', accent: '#c46200', accent2: '#d9480f', ok: '#178a45' },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const svg = (w, h, body, t, extraCss = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${esc(FAMILY)}">
<style>${FONT_CSS}
text{font-family:${FAMILY}}
.blink{animation:blink 1.1s steps(1) infinite}@keyframes blink{50%{opacity:0}}
.pulse{animation:pulse 2s ease-in-out infinite}@keyframes pulse{0%,100%{opacity:1}50%{opacity:.25}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
${extraCss}</style>
${body}
</svg>
`;
const write = (name, t, content) => writeFileSync(join(OUT, `${name}-${t}.svg`), content);

// Typewriter: reveals `text` char by char starting at `begin` seconds.
let clipId = 0;
function typed(x, y, text, size, { fill, weight = 400, begin = 0, cps = 38 } = {}) {
  const id = `c${clipId++}`;
  const n = text.length, cw = size * CW, dur = n / cps;
  const values = Array.from({ length: n + 1 }, (_, i) => (i * cw).toFixed(1)).join(';');
  return `<clipPath id="${id}"><rect x="${x}" y="${y - size}" height="${size * 1.4}" width="0">
<animate attributeName="width" values="${values}" dur="${dur.toFixed(2)}s" begin="${begin}s" calcMode="discrete" fill="freeze"/></rect></clipPath>
<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" clip-path="url(#${id})" xml:space="preserve">${esc(text)}</text>`;
}

function corners(x, y, w, h, len, color, sw = 2) {
  const p = (d) => `<path d="${d}" stroke="${color}" stroke-width="${sw}" fill="none"/>`;
  return p(`M${x} ${y + len}V${y}H${x + len}`) + p(`M${x + w - len} ${y}H${x + w}V${y + len}`) +
    p(`M${x} ${y + h - len}V${y + h}H${x + len}`) + p(`M${x + w - len} ${y + h}H${x + w}V${y + h - len}`);
}

function dotGrid(w, h, color, step = 24) {
  return `<defs><pattern id="g" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="${color}"/></pattern></defs>
<rect width="${w}" height="${h}" fill="url(#g)"/>`;
}

// ---------------------------------------------------------------- header
const BLIPS = [
  ['NoHello', 28, 0.78], ['Mufus', 95, 0.5], ['AutoSSH', 150, 0.82], ['Fyle', 205, 0.42],
  ['PickaSticka', 250, 0.7], ['PUB2PDF', 300, 0.55], ['claude-meter', 335, 0.9],
];

function header(t) {
  const c = THEMES[t]; clipId = 0;
  const W = 1200, H = 460, cx = 930, cy = 238, R = 172, SWEEP = 6;
  const rings = [1, 0.72, 0.44, 0.16].map((k) => `<circle cx="${cx}" cy="${cy}" r="${R * k}" fill="none" stroke="${c.line}" stroke-width="1.2"/>`).join('');
  const ticks = Array.from({ length: 72 }, (_, i) => {
    const a = (i * 5 * Math.PI) / 180, l = i % 6 === 0 ? 10 : 4;
    const x1 = cx + Math.cos(a) * (R + 6), y1 = cy + Math.sin(a) * (R + 6);
    const x2 = cx + Math.cos(a) * (R + 6 + l), y2 = cy + Math.sin(a) * (R + 6 + l);
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${i % 6 === 0 ? c.dim : c.faint}" stroke-width="1"/>`;
  }).join('');
  // sweep wedge: 0deg = pointing right, rotates clockwise
  const wedge = (deg) => {
    const a = (-deg * Math.PI) / 180;
    return `M${cx} ${cy}L${cx + R} ${cy}A${R} ${R} 0 0 0 ${(cx + Math.cos(a) * R).toFixed(1)} ${(cy + Math.sin(a) * R).toFixed(1)}Z`;
  };
  const blips = BLIPS.map(([name, deg, r]) => {
    const a = (deg * Math.PI) / 180, x = cx + Math.cos(a) * R * r, y = cy + Math.sin(a) * R * r;
    const begin = ((deg / 360) * SWEEP).toFixed(2);
    const left = x > cx + 40;
    return `<g opacity="0.25"><animate attributeName="opacity" values="1;1;0.25" keyTimes="0;0.15;1" dur="${SWEEP}s" begin="${begin}s" repeatCount="indefinite"/>
<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${c.accent}"/>
<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="none" stroke="${c.accent}"><animate attributeName="r" values="4;16" dur="${SWEEP}s" begin="${begin}s" keyTimes="0;0.2" repeatCount="indefinite" calcMode="spline" keySplines="0 0 .2 1"/><animate attributeName="opacity" values="1;0;0" keyTimes="0;0.2;1" dur="${SWEEP}s" begin="${begin}s" repeatCount="indefinite"/></circle>
<text x="${(x + (left ? -10 : 10)).toFixed(1)}" y="${(y + 4).toFixed(1)}" font-size="12" fill="${c.text}" text-anchor="${left ? 'end' : 'start'}">${esc(name)}</text></g>`;
  }).join('\n');

  const lines = [
    ['$ whoami', c.dim, 0.4],
    ['✓ independent developer · united kingdom', c.text, 1.2],
    ['✓ websites · apps · automations', c.text, 2.4],
    ['✓ self-hosts everything, ships fast', c.text, 3.4],
  ];
  let y = 108;
  const boot = lines.map(([s, f, b]) => {
    const out = typed(64, y, s, 17, { fill: f, begin: b }) +
      (s.startsWith('✓') ? `<rect x="64" y="${y - 14}" width="11" height="18" fill="${c.bg}"><animate attributeName="opacity" values="1;0" dur="0.01s" begin="${b}s" fill="freeze"/></rect><text x="64" y="${y}" font-size="17" fill="${c.ok}" opacity="0">✓<animate attributeName="opacity" values="0;1" dur="0.01s" begin="${b}s" fill="freeze"/></text>` : '');
    y += 30; return out;
  }).join('\n');

  const body = `<rect width="${W}" height="${H}" rx="14" fill="${c.bg}"/>
${dotGrid(W, H, c.grid)}
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="none" stroke="${c.line}"/>
<text x="64" y="50" font-size="12" fill="${c.dim}" letter-spacing="2">EXECSAM // OPERATOR PROFILE</text>
<circle cx="${W - 158}" cy="46" r="4" fill="${c.ok}" class="pulse"/>
<text x="${W - 64}" y="50" font-size="12" fill="${c.dim}" letter-spacing="2" text-anchor="end">ONLINE</text>
<line x1="64" y1="66" x2="${W - 64}" y2="66" stroke="${c.line}"/>
${boot}
${typed(60, 302, 'SAM JACKAMAN', 76, { fill: c.text, weight: 700, begin: 4.6, cps: 16 })}
<g opacity="0"><animate attributeName="opacity" values="0;1" dur="0.01s" begin="4.6s" fill="freeze"/><rect x="${60 + 12 * 76 * CW + 10}" y="246" width="36" height="66" fill="${c.accent}" class="blink"/></g>
<text x="64" y="350" font-size="20" fill="${c.dim}" opacity="0">I build the software <tspan fill="${c.accent}">today's world demands.</tspan><animate attributeName="opacity" values="0;1" dur="0.6s" begin="5.6s" fill="freeze"/></text>
<g opacity="0"><animate attributeName="opacity" values="0;1" dur="0.6s" begin="6s" fill="freeze"/>
<text x="64" y="410" font-size="13" fill="${c.faint}" letter-spacing="1">TYPESCRIPT · SWIFT · LUA · RUST · C++ · C# · PYTHON · KOTLIN</text></g>
<g>
${rings}${ticks}
<line x1="${cx - R}" y1="${cy}" x2="${cx + R}" y2="${cy}" stroke="${c.line}"/><line x1="${cx}" y1="${cy - R}" x2="${cx}" y2="${cy + R}" stroke="${c.line}"/>
<defs><linearGradient id="sw" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="${c.accent}" stop-opacity="0"/><stop offset="1" stop-color="${c.accent}" stop-opacity="0.35"/></linearGradient></defs>
<g><animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="360 ${cx} ${cy}" dur="${SWEEP}s" repeatCount="indefinite"/>
<path d="${wedge(40)}" fill="url(#sw)" transform="rotate(40 ${cx} ${cy})"/>
<line x1="${cx}" y1="${cy}" x2="${cx + R}" y2="${cy}" stroke="${c.accent}" stroke-width="2" transform="rotate(40 ${cx} ${cy})"/></g>
<circle cx="${cx}" cy="${cy}" r="3" fill="${c.accent}"/>
${blips}
<text x="${cx}" y="${cy + R + 40}" font-size="11" fill="${c.dim}" letter-spacing="2" text-anchor="middle">PROJECTS IN RANGE: ${BLIPS.length}</text>
</g>`;
  return svg(W, H, body, t);
}

// ---------------------------------------------------------------- section titles
function section(t, num, title, note) {
  const c = THEMES[t], W = 1200, H = 56;
  const tw = (num.length + 3 + title.length) * 22 * CW;
  return svg(W, H, `<text x="0" y="36" font-size="22" font-weight="700" fill="${c.accent}">${esc(num)}<tspan fill="${c.faint}"> / </tspan><tspan fill="${c.text}">${esc(title)}</tspan></text>
<line x1="${tw + 20}" y1="29" x2="${W - 20 - (note ? note.length * 12 * CW + 16 : 0)}" y2="29" stroke="${c.line}" stroke-width="1.5"/>
${note ? `<text x="${W - 12}" y="33" font-size="12" fill="${c.dim}" text-anchor="end" letter-spacing="1">${esc(note)}</text>` : ''}
<rect x="${W - 8}" y="25" width="8" height="8" fill="${c.accent}" class="pulse"/>`, t);
}

// ---------------------------------------------------------------- project cards
const LANG = { 'C++': '#f34b7d', C: '#8a8a8a', TypeScript: '#3178c6', Shell: '#89e051', JavaScript: '#e8c32c', Python: '#3572A5' };
const PROJECTS = [
  { id: 'nohello', name: 'NoHello', repo: 'NoHello', lang: 'C++', tag: 'WINDOWS · CREDENTIAL PROVIDER', desc: "Face sign-in for Windows with the webcam you already own. No IR camera, no cloud, no account." },
  { id: 'mufus', name: 'Mufus', repo: 'Mufus', lang: 'C', tag: 'FORK · WINDOWS', desc: 'Rufus, with one addition: it flashes the same image to up to 10 USB drives at once.' },
  { id: 'claude-meter', name: 'Claude Usage Meter', repo: 'streamdeck-cc', lang: 'TypeScript', tag: 'STREAM DECK PLUGIN', desc: 'Claude & Claude Code limits, live on your Stream Deck. Burn-rate pace and reset countdowns.' },
  { id: 'autossh', name: 'AutoSSH', repo: 'Auto-SSH', lang: 'Shell', tag: 'AI AGENTS · INFRA', desc: 'One script on the target, one bundle to paste, and your AI agent can ssh in over Cloudflare Tunnels.' },
  { id: 'fyle', name: 'Fyle', repo: 'Fyle', lang: 'JavaScript', tag: 'SELF-HOSTED', desc: 'A file drop where the link is the file. Short links built to be typed on a Fire TV remote.' },
  { id: 'pickasticka', name: 'PickaSticka', repo: 'PickaSticka', lang: 'JavaScript', tag: 'SELF-HOSTED · LOCAL AI', desc: 'Sticker & GIF hub with on-device CLIP search. Click to copy into wherever chaos is required.' },
  { id: 'pub2pdf', name: 'PUB2PDF', repo: 'PUB2PDF', lang: 'Python', tag: 'DOCKER · BATCH', desc: 'Publisher is being retired. Batch-convert thousands of .pub files to PDFs that actually match.' },
  { id: 'elec', name: 'ELEC', repo: 'ELEC', lang: 'JavaScript', tag: 'DESKTOP · DOCKER', desc: "A local GUI for Let's Encrypt. Wildcards, DNS providers, PEM/PFX. Runs as an .exe or in Docker." },
];

function wrap(s, max) {
  const out = []; let cur = '';
  for (const w of s.split(' ')) {
    if ((cur + ' ' + w).trim().length > max) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
  }
  if (cur) out.push(cur);
  return out;
}

function card(t, p, i) {
  const c = THEMES[t], W = 580, H = 230;
  const lines = wrap(p.desc, 52);
  const delay = (i * 0.37).toFixed(2);
  return svg(W, H, `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="10" fill="${c.panel}" stroke="${c.line}"/>
${corners(10, 10, W - 20, H - 20, 14, c.accent, 2)}
<text x="34" y="50" font-size="12" fill="${c.dim}" letter-spacing="1.5">${String(i + 1).padStart(2, '0')} · ${esc(p.tag)}</text>
<circle cx="${W - 40}" cy="46" r="4" fill="${c.ok}"><animate attributeName="opacity" values="1;.2;1" dur="2.4s" begin="${delay}s" repeatCount="indefinite"/></circle>
<text x="${W - 52}" y="50" font-size="12" fill="${c.dim}" text-anchor="end" letter-spacing="1">LIVE</text>
<text x="32" y="96" font-size="32" font-weight="700" fill="${c.text}">${esc(p.name)}</text>
${lines.map((l, k) => `<text x="34" y="${130 + k * 22}" font-size="15" fill="${c.dim}">${esc(l)}</text>`).join('\n')}
<line x1="34" y1="${H - 50}" x2="${W - 34}" y2="${H - 50}" stroke="${c.line}"/>
<circle cx="40" cy="${H - 29}" r="6" fill="${LANG[p.lang]}"/>
<text x="54" y="${H - 24}" font-size="13" fill="${c.text}">${esc(p.lang)}</text>
<text x="${W - 34}" y="${H - 24}" font-size="13" fill="${c.accent}" text-anchor="end">github.com/ExecSam/${esc(p.repo)} →</text>`, t);
}

// ---------------------------------------------------------------- stack
const STACK = [
  ['LANGUAGES', ['TypeScript', 'Swift', 'Lua', 'Rust', 'JavaScript', 'Python', 'Kotlin', 'C++', 'C#', 'PowerShell', 'Bash']],
  ['PLATFORMS', ['Windows', 'macOS', 'iOS', 'Linux', 'Web', 'Chrome', 'Stream Deck', 'Discord', 'Roblox']],
  ['INFRA', ['Docker', 'Proxmox', 'Cloudflare', 'Tunnels', 'UniFi', 'Pterodactyl', 'Supabase', 'Let\'s Encrypt']],
  ['AI', ['Claude Code', 'MCP servers', 'Agents', 'Local models', 'CLIP']],
];
function stack(t) {
  const c = THEMES[t], W = 1200, rowH = 54, H = STACK.length * rowH + 20;
  let body = '';
  STACK.forEach(([label, items], r) => {
    const y = 18 + r * rowH;
    body += `<text x="0" y="${y + 24}" font-size="12" fill="${c.dim}" letter-spacing="2">${label}</text>`;
    let x = 140;
    items.forEach((it, k) => {
      const w = it.length * 14 * CW + 28;
      const hot = k < 3;
      body += `<g opacity="0"><animate attributeName="opacity" values="0;1" dur="0.3s" begin="${(r * 0.25 + k * 0.06).toFixed(2)}s" fill="freeze"/>
<rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="36" rx="6" fill="${hot ? c.accent : c.panel}" fill-opacity="${hot ? 0.12 : 1}" stroke="${hot ? c.accent : c.line}"/>
<text x="${(x + w / 2).toFixed(1)}" y="${y + 23}" font-size="14" fill="${hot ? c.accent : c.text}" text-anchor="middle">${esc(it)}</text></g>`;
      x += w + 10;
    });
  });
  return svg(W, H, body, t);
}

// ---------------------------------------------------------------- language bar
function langStats() {
  const cache = join(ROOT, 'tools/stats.json');
  if (!process.argv.includes('--stats') && existsSync(cache)) return JSON.parse(readFileSync(cache, 'utf8'));
  // Aggregated across all owned, non-fork repos (private included). Only totals are stored.
  const repos = JSON.parse(execSync('gh repo list ExecSam --limit 200 --json name,isFork', { encoding: 'utf8' }))
    .filter((r) => !r.isFork).map((r) => r.name);
  const tot = {};
  for (const r of repos) {
    try {
      const l = JSON.parse(execSync(`gh api repos/ExecSam/${r}/languages`, { encoding: 'utf8' }));
      for (const [k, v] of Object.entries(l)) tot[k] = (tot[k] || 0) + v;
    } catch {}
  }
  const ignore = new Set(['HTML', 'CSS', 'Dockerfile', 'Batchfile', 'Makefile', 'Procfile', 'Inno Setup', 'NSIS', 'CMake']);
  const rows = Object.entries(tot).filter(([k]) => !ignore.has(k)).sort((a, b) => b[1] - a[1]);
  const sum = rows.reduce((s, [, v]) => s + v, 0);
  const top = rows.slice(0, 7).map(([k, v]) => [k, +(v / sum * 100).toFixed(1)]);
  const other = +(100 - top.reduce((s, [, v]) => s + v, 0)).toFixed(1);
  const data = { repos: repos.length, langs: [...top, ['Other', other]], at: new Date().toISOString().slice(0, 10) };
  writeFileSync(cache, JSON.stringify(data, null, 2));
  return data;
}
const LCOL = { ...LANG, 'C#': '#178600', Swift: '#F05138', Rust: '#dea584', Kotlin: '#A97BFF', Lua: '#6b6bd6', PHP: '#4F5D95', Java: '#b07219', Go: '#00ADD8', PowerShell: '#5391FE', Other: '#7a7a7a' };
function langs(t, d) {
  const c = THEMES[t], W = 1200, H = 170, bw = W - 2;
  let x = 1, bar = '', legend = '';
  d.langs.forEach(([k, p], i) => {
    const w = (p / 100) * bw;
    bar += `<rect x="${x.toFixed(1)}" y="40" width="0" height="18" fill="${LCOL[k] || c.dim}"><animate attributeName="width" from="0" to="${Math.max(w - 2, 1).toFixed(1)}" dur="0.6s" begin="${(i * 0.12).toFixed(2)}s" fill="freeze" calcMode="spline" keySplines="0 0 .2 1"/></rect>`;
    x += w;
    const col = i % 4, row = Math.floor(i / 4);
    const lx = col * 300, ly = 98 + row * 32;
    legend += `<rect x="${lx}" y="${ly - 11}" width="12" height="12" rx="2" fill="${LCOL[k] || c.dim}"/><text x="${lx + 22}" y="${ly}" font-size="15" fill="${c.text}">${esc(k)} <tspan fill="${c.dim}">${p}%</tspan></text>`;
  });
  return svg(W, H, `<text x="0" y="22" font-size="12" fill="${c.dim}" letter-spacing="2">BYTES WRITTEN ACROSS ${d.repos} REPOS, PUBLIC + PRIVATE</text>
<rect x="0.5" y="39.5" width="${W - 1}" height="19" rx="3" fill="${c.panel}" stroke="${c.line}"/>${bar}${legend}`, t);
}

// ---------------------------------------------------------------- footer
function footer(t) {
  const c = THEMES[t], W = 1200, H = 120;
  const pts = Array.from({ length: 121 }, (_, i) => `${i * 10},${60 + Math.sin(i / 4) * 14 * Math.sin(i / 19)}`).join(' ');
  return svg(W, H, `<mask id="m"><rect width="${W}" height="${H}" fill="#fff"/><rect x="420" y="0" width="360" height="${H}" fill="#000"/></mask>
<g mask="url(#m)"><polyline points="${pts}" fill="none" stroke="${c.line}" stroke-width="1.5"/>
<polyline points="${pts}" fill="none" stroke="${c.accent}" stroke-width="2" stroke-dasharray="120 1200" ><animate attributeName="stroke-dashoffset" from="1320" to="0" dur="5s" repeatCount="indefinite"/></polyline></g>
<text x="600" y="66" font-size="14" fill="${c.dim}" text-anchor="middle" letter-spacing="2">END OF TRANSMISSION<tspan fill="${c.accent}" class="blink"> █</tspan></text>`, t);
}

// ---------------------------------------------------------------- build
const stats = langStats();
for (const t of Object.keys(THEMES)) {
  write('header', t, header(t));
  write('sec-about', t, section(t, '01', 'ABOUT', ''));
  write('sec-shipped', t, section(t, '02', 'SHIPPED', 'OPEN SOURCE'));
  write('sec-stack', t, section(t, '03', 'STACK', ''));
  write('sec-activity', t, section(t, '04', 'LATELY', 'AUTO-UPDATED'));
  write('sec-contact', t, section(t, '05', 'SAY HELLO', ''));
  PROJECTS.forEach((p, i) => write(`card-${p.id}`, t, card(t, p, i)));
  write('stack', t, stack(t));
  write('langs', t, langs(t, stats));
  write('footer', t, footer(t));
}
console.log('built', stats);
