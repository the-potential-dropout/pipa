// Renders a score to A4 pages on canvas, then to PNG images or a PDF. No dependencies.
import { DYNAMICS, HAIRPINS, PIPA_TECHNIQUES, decomposeDuration } from './theory.js';

const PAGE_W = 794;            // A4 at 96 dpi
const PAGE_H = 1123;
const MARGIN_X = 56;
const MARGIN_TOP = 56;
const MARGIN_BOTTOM = 60;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const SCALE = 2.5;             // 240 dpi, and still under the iOS canvas size limit

const INK = '#1c1917';
const SOFT = '#5e574f';
const FAINT = '#8f877d';
const RED = '#b83b2a';

const SANS = "'Inter', 'Helvetica Neue', Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif";
const CJK = "'Noto Serif SC', 'Songti SC', 'SimSun', serif";
const SERIF = "'Cormorant Garamond', 'Noto Serif SC', Georgia, serif";

const DIGIT_FONT = `600 21px ${SANS}`;
const LYRIC_FONT = `500 12px ${CJK}`;
const DYN_FONT = `italic 700 16px ${SERIF}`;
const EXPR_FONT = `italic 700 14px ${SERIF}`;
const TECH_FONT = `500 11px ${CJK}`;
const DASH_W = 11;
const DASH_GAP = 6;

function text(ctx, str, x, y, font, color = INK, align = 'center') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function width(ctx, str, font) {
  ctx.font = font;
  return ctx.measureText(str).width;
}

function dot(ctx, x, y, r = 1.9) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function stroke(ctx, points, w = 1.3, color = INK) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

function noteWidth(ctx, note, show) {
  const { dotted, dashes } = decomposeDuration(note.duration);
  // The digit is centred on its slot; dots and dashes hang to its right.
  let w = 22 + (dotted ? 7 : 0) + dashes * (DASH_W + DASH_GAP);
  if (note.accidental) w += 8;
  if (show.lyrics && note.lyric) w = Math.max(w, width(ctx, note.lyric, LYRIC_FONT) + 5);
  if (show.expr && note.dyn) w = Math.max(w, width(ctx, note.dyn, DYN_FONT) + 6);
  return w;
}

function breakIntoLines(ctx, score, show) {
  const lines = [];
  let cur = [];
  let curW = 0;
  const flush = () => { if (cur.length) lines.push({ items: cur, natural: curW }); cur = []; curW = 0; };
  score.measures.forEach((measure, idx) => {
    const notes = measure.notes.map(n => ({ note: n, w: noteWidth(ctx, n, show) }));
    const natural = notes.reduce((a, n) => a + n.w, 0) + 26;
    if (cur.length && curW + natural > CONTENT_W) flush();
    if (natural > CONTENT_W) {
      // A bar wider than the page continues on the next line, without a bar line at the break.
      const parts = [{ notes: [], natural: 26 }];
      notes.forEach(n => {
        let part = parts[parts.length - 1];
        if (part.notes.length && part.natural + n.w > CONTENT_W) parts.push(part = { notes: [], natural: 26 });
        part.notes.push(n);
        part.natural += n.w;
      });
      parts.forEach((part, i) => {
        cur.push({ measure, idx, ...part, continued: i > 0, open: i < parts.length - 1 });
        curW = part.natural;
        if (i < parts.length - 1) flush();
      });
    } else {
      cur.push({ measure, idx, notes, natural });
      curW += natural;
    }
    if (measure.breakAfter || cur.length >= 4) flush();
  });
  flush();
  return lines;
}

function rowMetrics(show) {
  // Vertical positions relative to the top of a line.
  let y = 6;
  const expr = y + 12; if (show.expr) y += 18; else y += 8;
  const tech = y + 11; if (show.tech) y += 14;
  const top = y;
  const digit = y + 27;
  y = digit + 24;                       // underlines + low dots
  const dyn = y + 10; if (show.expr) y += 18;
  const lyric = y + 12; if (show.lyrics) y += 18;
  return { expr, tech, top, digit, dyn, lyric, bottom: y + 2, height: y + 22 };
}

function noteCenter(note, x, w) {
  const { dotted, dashes } = decomposeDuration(note.duration);
  const tail = (dotted ? 7 : 0) + dashes * (DASH_W + DASH_GAP);
  return x + (w - tail) / 2 + (note.accidental ? 3 : 0);
}

/** `swellEnd` is where the next dynamic mark starts, so a hairpin never runs into it. */
function drawNote(ctx, note, cx, m, show, swellEnd) {
  const { underlines, dotted, dashes } = decomposeDuration(note.duration);
  const pitched = note.degree !== 0;

  if (show.expr && note.expr) text(ctx, note.expr, cx - 7, m.expr, EXPR_FONT, INK, 'left');
  if (show.tech && note.tech) {
    const tech = PIPA_TECHNIQUES.find(t => t.id === note.tech);
    if (tech) text(ctx, tech.symbol, cx, m.tech, TECH_FONT, RED);
  }

  text(ctx, String(note.degree), cx, m.digit, DIGIT_FONT, pitched ? INK : FAINT);
  if (pitched && note.accidental) {
    text(ctx, note.accidental === '#' ? '♯' : '♭', cx - 11, m.digit - 8, `600 12px ${SANS}`);
  }

  ctx.fillStyle = INK;
  const octave = pitched ? note.octave || 0 : 0;
  for (let i = 0; i < octave; i++) dot(ctx, cx, m.digit - 20 - i * 5);
  for (let i = 0; i < underlines; i++) ctx.fillRect(cx - 7.5, m.digit + 4 + i * 4, 15, 1.6);
  for (let i = 0; i < -octave; i++) dot(ctx, cx, m.digit + 7 + underlines * 4 + i * 5);
  if (dotted) dot(ctx, cx + 11, m.digit - 7);
  for (let i = 0; i < dashes; i++) {
    ctx.fillRect(cx + 13 + (dotted ? 7 : 0) + i * (DASH_W + DASH_GAP), m.digit - 8, DASH_W, 1.8);
  }

  if (show.expr) {
    let hx = cx + 4;
    if (note.dyn) {
      const sym = DYNAMICS.find(d => d.id === note.dyn)?.symbol || note.dyn;
      text(ctx, sym, cx, m.dyn, DYN_FONT, note.dyn === 'sfz' ? RED : INK);
      hx = cx + width(ctx, sym, DYN_FONT) / 2 + 4;
    }
    if (note.hairpin === 'cresc' || note.hairpin === 'dim') {
      const y = m.dyn - 5;
      const len = Math.max(12, Math.min(44, swellEnd - hx));
      const [open, tip] = note.hairpin === 'cresc' ? [hx + len, hx] : [hx, hx + len];
      stroke(ctx, [[open, y - 4.5], [tip, y], [open, y + 4.5]], 1.2, SOFT);
    } else if (note.hairpin) {
      const label = HAIRPINS.find(h => h.id === note.hairpin)?.label || note.hairpin;
      text(ctx, label, note.dyn ? hx : cx - 7, m.dyn, `italic 600 13px ${SERIF}`, SOFT, 'left');
    }
  }
  if (show.lyrics && note.lyric) text(ctx, note.lyric, cx, m.lyric, LYRIC_FONT, SOFT);
}

function drawBar(ctx, item, x0, x1, m, isFirst, isFinal, show) {
  const { measure, continued, open } = item;
  const top = m.top + 2;
  const bottom = m.digit + 20;
  const mid = (top + bottom) / 2;
  const line = (x, w) => { ctx.fillStyle = INK; ctx.fillRect(x - w / 2, top, w, bottom - top); };
  const dots = x => { ctx.fillStyle = INK; dot(ctx, x, mid - 5); dot(ctx, x, mid + 5); };

  if (continued) { /* no bar line in the middle of a bar */ }
  else if (measure.repeatStart) { line(x0 + 1.5, 3); line(x0 + 6, 1.1); dots(x0 + 10.5); }
  else if (isFirst) line(x0, 1.2);

  if (open) { /* carries on below */ }
  else if (measure.repeatEnd) { line(x1 - 1.5, 3); line(x1 - 6, 1.1); dots(x1 - 10.5); }
  else if (isFinal) { line(x1 - 1.5, 3); line(x1 - 6, 1.1); }
  else line(x1, 1.2);

  if (show.measureNums && !continued) text(ctx, String(item.idx + 1), x0 + 3, m.top - (show.tech ? 12 : 2), `400 8.5px ${SANS}`, FAINT, 'left');
}

function drawLine(ctx, line, y, m, show, isLastLine, totalMeasures) {
  ctx.save();
  ctx.translate(MARGIN_X, y);
  const target = isLastLine ? Math.min(CONTENT_W, line.natural * 1.7) : CONTENT_W;
  const stretch = target / line.natural;

  let x = 0;
  const centers = [];
  line.items.forEach((item, i) => {
    const w = item.natural * stretch;
    drawBar(ctx, item, x, x + w, m, i === 0, item.idx === totalMeasures - 1, show);
    const inner = w - 26;
    const natural = item.natural - 26;
    const extra = item.notes.length ? (inner - natural) / item.notes.length : 0;
    let nx = x + 13;
    item.notes.forEach(({ note, w: nw }) => {
      centers.push({ note, cx: noteCenter(note, nx, nw + extra) });
      nx += nw + extra;
    });
    x += w;
  });

  centers.forEach(({ note, cx }, i) => {
    const next = centers.slice(i + 1).find(c => c.note.dyn);
    drawNote(ctx, note, cx, m, show, next ? next.cx - width(ctx, next.note.dyn, DYN_FONT) / 2 - 5 : target);
  });

  centers.forEach(({ note, cx }, i) => {
    if (!note.tie || note.degree === 0) return;
    const end = centers[i + 1] ? centers[i + 1].cx : target - 4;
    const ty = m.digit - 21;
    ctx.strokeStyle = SOFT;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + 3, ty);
    ctx.quadraticCurveTo((cx + end) / 2, ty - 10, end - 3, ty);
    ctx.stroke();
  });
  ctx.restore();
}

function fitFont(ctx, str, make, size, max) {
  let s = size;
  while (s > 9 && width(ctx, str, make(s)) > max) s -= 1;
  return make(s);
}

function drawHeader(ctx, score, untitled) {
  let y = MARGIN_TOP + 30;
  const title = score.title || untitled;
  text(ctx, title, PAGE_W / 2, y, fitFont(ctx, title, s => `700 ${s}px ${CJK}`, 32, CONTENT_W));
  if (score.subtitle) {
    y += 26;
    text(ctx, score.subtitle, PAGE_W / 2, y, fitFont(ctx, score.subtitle, s => `500 ${s}px ${CJK}`, 13, CONTENT_W), SOFT);
  }
  y += 34;
  text(ctx, `1 = ${score.key}    ${score.timeSignature}    ♩ = ${score.bpm}`, MARGIN_X, y, `600 14px ${SANS}`, INK, 'left');
  if (score.composer) {
    text(ctx, score.composer, PAGE_W - MARGIN_X, y, fitFont(ctx, score.composer, s => `500 ${s}px ${CJK}`, 13, CONTENT_W / 2), SOFT, 'right');
  }
  return y + 22;
}

async function loadFonts(score) {
  if (!document.fonts?.load) return;
  const words = [score.title, score.subtitle, score.composer]
    .concat(score.measures.flatMap(m => m.notes.flatMap(n => [n.lyric, n.expr])))
    .filter(Boolean).join('') + '0123456789彡彳';
  const fonts = [`700 32px 'Noto Serif SC'`, `500 12px 'Noto Serif SC'`, `600 21px 'Inter'`, `400 9px 'Inter'`,
    `italic 700 16px 'Cormorant Garamond'`, `italic 600 13px 'Cormorant Garamond'`];
  // Offline or slow font servers must not block exporting.
  await Promise.race([
    Promise.allSettled(fonts.map(f => document.fonts.load(f, words))),
    new Promise(r => setTimeout(r, 4000)),
  ]);
}

/** Draws every page and returns [{ png: Blob, jpeg: Blob, width, height }]. */
export async function renderPages(score, show, untitled = '') {
  await loadFonts(score);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(PAGE_W * SCALE);
  canvas.height = Math.round(PAGE_H * SCALE);
  const ctx = canvas.getContext('2d');
  ctx.scale(SCALE, SCALE);

  const lines = breakIntoLines(ctx, score, show);
  const m = rowMetrics(show);

  // Paginate first so each page can show "1 / 3".
  const pages = [[]];
  let y = drawHeader(ctx, score, untitled);
  const headerBottom = y;
  lines.forEach(line => {
    if (y + m.height > PAGE_H - MARGIN_BOTTOM && pages[pages.length - 1].length) {
      pages.push([]);
      y = MARGIN_TOP;
    }
    pages[pages.length - 1].push({ line, y });
    y += m.height;
  });

  const toBlob = (type, q) => new Promise((res, rej) =>
    canvas.toBlob(b => (b ? res(b) : rej(new Error('Canvas export failed'))), type, q));
  const out = [];
  for (let p = 0; p < pages.length; p++) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_W + 1, PAGE_H + 1);
    if (p === 0) {
      drawHeader(ctx, score, untitled);
      ctx.fillStyle = '#d9d2c6';
      ctx.fillRect(MARGIN_X, headerBottom - 11, CONTENT_W, 0.8);
    }
    pages[p].forEach(({ line, y: ly }) =>
      drawLine(ctx, line, ly, m, show, line === lines[lines.length - 1], score.measures.length));
    if (pages.length > 1) {
      text(ctx, `${p + 1} / ${pages.length}`, PAGE_W / 2, PAGE_H - 30, `400 10px ${SANS}`, FAINT);
    }
    // toBlob copies the canvas immediately but encodes when the browser is idle,
    // so queue every page and wait once.
    const { width: w, height: h } = canvas;
    out.push(Promise.all([toBlob('image/png'), toBlob('image/jpeg', 0.93)])
      .then(([png, jpeg]) => ({ png, jpeg, width: w, height: h })));
  }
  const done = await Promise.all(out);
  canvas.width = canvas.height = 0;   // release memory on phones
  return done;
}

/** Wraps rendered pages in a PDF, one A4 page each. */
export async function pagesToPdf(pages, title = '') {
  const enc = new TextEncoder();
  const chunks = [];
  const offsets = [];
  let pos = 0;
  const push = data => {
    const bytes = typeof data === 'string' ? enc.encode(data) : data;
    chunks.push(bytes);
    pos += bytes.length;
  };
  const obj = (n, body) => { offsets[n] = pos; push(`${n} 0 obj\n${body}\nendobj\n`); };

  const W = 595.28;
  const H = 841.89;
  const utf16 = 'FEFF' + Array.from({ length: title.length }, (_, i) =>
    title.charCodeAt(i).toString(16).padStart(4, '0')).join('');

  push('%PDF-1.4\n');
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`);
  obj(3, `<< /Title <${utf16}> /Producer (pipa) >>`);
  for (let i = 0; i < pages.length; i++) {
    const n = 4 + i * 3;
    const img = new Uint8Array(await pages[i].jpeg.arrayBuffer());
    const draw = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${n + 1} 0 R /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> >>`);
    obj(n + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    offsets[n + 2] = pos;
    push(`${n + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pages[i].width} /Height ${pages[i].height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`);
    push(img);
    push('\nendstream\nendobj\n');
  }
  const count = 4 + pages.length * 3;
  const xref = pos;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let i = 1; i < count; i++) push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: 'application/pdf' });
}
