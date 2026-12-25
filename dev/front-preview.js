// Makes the small pictures on the Front screen page of the app, with the drawing code of the front
// screen itself (helper/front/Draw.js):  node dev/front-preview.js
// Also the letters for the city's name there: letters.png, one dot a pixel, 6 dots a letter,
// and docs/front.png for the README, twice as big.
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'assets/front');
const D = new Function(fs.readFileSync(path.join(root, 'helper/front/Draw.js'), 'utf8').replace('.pragma library', '') +
  ';return { news, newsLines, face, board, dotsMid, bigClock, weather, word, music, musicLines, alarm, clear, clearLines, dots, dot, wide, clock, glow, BIG, BOLT, YELLOW, SMALL, WHITE, BLUE, ' +
  'setTheme, colors, THEMES, hexToRgb }')();

function png(file, w, h, at) { // at(x, y) = colour as 0xRRGGBB, or -1 for none
  const seen = new Map(), rows = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(x, y);
    if (!seen.has(c)) seen.set(c, seen.size);
    rows[y * (w + 1) + 1 + x] = seen.get(c);
  }
  const chunk = (type, data) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length); b.write(type, 4, 'latin1'); data.copy(b, 8);
    b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
    return b;
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 3;
  const colours = [...seen.keys()];
  fs.writeFileSync(file, Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head),
    chunk('PLTE', Buffer.from(colours.flatMap(c => [c >> 16 & 255, c >> 8 & 255, c & 255]))), chunk('tRNS', Buffer.from(colours.map(c => c < 0 ? 0 : 255))),
    chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}

function pixels(draw) {
  const px = new Array(128 * 160).fill(0);
  draw({ fillStyle: '#000000', fillRect(x, y, w, h) {
    const c = parseInt(this.fillStyle.slice(1), 16);
    for (let j = Math.max(0, y); j < Math.min(160, y + h); j++) for (let i = Math.max(0, x); i < Math.min(128, x + w); i++) px[j * 128 + i] = c;
  } });
  return px;
}
let dir = out; // Classic here, every other theme in a folder of its own name
function page(name, draw) { const px = pixels(draw); png(path.join(dir, name + '.png'), 128, 160, (x, y) => px[y * 128 + x]); }

fs.mkdirSync(out, { recursive: true });
const t = new Date(2026, 11, 22, 18, 40);
const clock = c => D.face(c, t, 79, true, { mobile: 'bars', bars: 4, kind: 'LTE', wifi: 3 });
const message = (who, app, colour, many) => c => D.news(c, 'message', t, D.newsLines('message', who, app), 0, many, colour, true, app);
const mia = message('Mia', 'WhatsApp', '#22c55e', '3');
const call = c => D.news(c, 'call', t, D.newsLines('call', 'Mia', 'WhatsApp'), 0, '', '#22c55e', true, 'WhatsApp');
const music = c => D.music(c, t, D.musicLines('Last Ninja 2', 'Matt Gray'), 0, 0);
function pages() {
  page('clock', clock);
  page('plain', c => D.face(c, t, 79, true, null));
  page('message', mia);
  page('call', call);
  page('music', music);
  page('alarm', c => D.alarm(c, 7, 0, 'ALARM', true));
  page('charge', c => { // as in DotsCharge.qml
    D.board(c); D.dotsMid(c, D.BIG, '79', 8, D.colors().WHITE, 23.5); D.dotsMid(c, D.SMALL, '%', 22, D.colors().WHITE, 23.5); D.dotsMid(c, D.SMALL, '18:40', 32, D.colors().WHITE);
    D.BOLT.forEach((row, r) => { c.fillStyle = D.BOLT.length - 1 - r < Math.round(0.79 * D.BOLT.length) ? D.colors().YELLOW : '#3a3a3a'; [...row].forEach((x, i) => x === '#' && D.dot(c, i + 1, r + 2)); });
  });
  page('hidden', message('New messages', 'WhatsApp', '#22c55e', '3'));
  page('news', message('Daily News', 'Daily News', '#a8a8a8', ''));
  page('weather', c => D.weather(c, { city: '', now: 8, code: 3, day: true, high: 9, low: 6 }, 0));
}
pages();
// The app's picture of each theme. Ambience is the phone's own colour there; here a sample stands in.
for (const id of Object.keys(D.THEMES).filter(id => id !== 'classic').concat('ambience')) {
  D.setTheme(id, id === 'ambience' ? '#7c3aed' : undefined);
  dir = path.join(out, id); fs.mkdirSync(dir, { recursive: true });
  pages();
}
D.setTheme('classic');

const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZČĆŠŽĐ0123456789-.' ", glyphs = [...letters].map(l => D.word(l));
png(path.join(out, 'letters.png'), letters.length * 6, 8, (x, y) => glyphs[Math.floor(x / 6)].cells.some(c => c[0] === x % 6 && c[1] + 3 === y) ? 0xffffff : -1);
console.log('LETTERS = "' + letters + '", WIDTHS = "' + glyphs.map((g, i) => letters[i] === ' ' ? 2 : g.width).join('') + '"');

// For the README: eight pages in two rows.
const ask = c => { D.clear(c, D.clearLines('message', 'Mia', 'WhatsApp'), false); c.fillStyle = '#a8a8a8'; for (let i = 0; i < 24; i++) c.fillRect(4 + i * 4, 153, 3, 3); };
const eight = [clock, mia, ask, c => D.news(c, 'missed', t, D.newsLines('missed', 'Marko', ''), 0, '', '#e5484d', true, ''),
  music, c => D.weather(c, { city: 'Zagreb', now: 8, code: 61, day: true, high: 9, low: 5 }, 3),
  c => D.alarm(c, 7, 0, 'SNOOZE', false), call].map(pixels);
const W = 4 * 256 + 3 * 24, H = 2 * 320 + 24;
png(path.join(root, 'docs/front.png'), W, H, (x, y) => {
  const i = x % 280, j = y % 344;
  return i < 256 && j < 320 ? eight[Math.floor(y / 344) * 4 + Math.floor(x / 280)][(j >> 1) * 128 + (i >> 1)] : -1;
});

// Theme previews, for review only: one picture per Theme setting, several pages each, the real
// drawing code of the front screen.  node dev/front-preview.js --themes <output-dir>
const themeArg = process.argv.indexOf('--themes');
if (themeArg >= 0) {
  const outDir = process.argv[themeArg + 1] || path.join(root, 'theme-previews');
  fs.mkdirSync(outDir, { recursive: true });
  // Ambience is shown for a sample accent colour; on the phone it comes from Theme.highlightColor.
  const ids = Object.keys(D.THEMES).concat('ambience'), ambienceSample = '#7c3aed';
  for (const id of ids) {
    D.setTheme(id, id === 'ambience' ? ambienceSample : undefined);
    const charge = c => {
      D.board(c); D.dotsMid(c, D.BIG, '79', 8, D.colors().WHITE, 23.5); D.dotsMid(c, D.SMALL, '%', 22, D.colors().WHITE, 23.5); D.dotsMid(c, D.SMALL, '18:40', 32, D.colors().WHITE)
      D.BOLT.forEach((row, r) => { c.fillStyle = D.BOLT.length - 1 - r < Math.round(0.79 * D.BOLT.length) ? D.colors().YELLOW : '#3a3a3a'; [...row].forEach((x, i) => x === '#' && D.dot(c, i + 1, r + 2)); })
    };
    const missed = c => D.news(c, 'missed', t, D.newsLines('missed', 'Marko', ''), 0, '', '#e5484d', true, '')
    const weather = c => D.weather(c, { city: 'Zagreb', now: 8, code: 61, day: true, high: 9, low: 5 }, 3)
    const frames = [clock, mia, missed, music, charge, weather, c => D.alarm(c, 7, 0, 'ALARM', true), call].map(pixels)
    const cols = 4, pw = 256 + 8, ph = 320 + 8, W2 = cols * pw, H2 = Math.ceil(frames.length / cols) * ph
    png(path.join(outDir, 'theme-' + id + '.png'), W2, H2, (x, y) => {
      const col = Math.floor(x / pw), row = Math.floor(y / ph), i = row * cols + col
      const ix = x % pw, iy = y % ph
      if (ix >= 256 || iy >= 320) return -1
      return frames[i] ? frames[i][(iy >> 1) * 128 + (ix >> 1)] : -1
    })
  }
  D.setTheme('classic') // leave the module as the rest of this script expects
  console.log('Theme previews written to ' + outDir + ' for: ' + ids.join(', '))
}
