/* ══════════════════════════════════════════════
   Árbol de Navidad — app.js
   Deseos guardados en Supabase · decoración local
   ══════════════════════════════════════════════ */

'use strict';

/* ── Configuración ─────────────────────────── */
const SUPABASE_URL = 'https://oavqxmsyhmtnnwkyiycr.supabase.co';
const SUPABASE_KEY = 'sb_publishable_7HPsB-pyGivmU77P1cgk5A_XL7U6tEM';
const TABLE = 'arbol_deseos';
const REST = SUPABASE_URL + '/rest/v1/' + TABLE;

const HEADERS = {
  apikey: SUPABASE_KEY,
  Authorization: 'Bearer ' + SUPABASE_KEY,
  'Content-Type': 'application/json',
};

/* ── Referencias DOM ───────────────────────── */
const $ = (sel) => document.querySelector(sel);

const elOwner = $('#owner-name');
const elForName = $('#for-name');
const elCount = $('#count-deseos');
const elOrnaments = $('#ornaments');
const elTreeWrap = $('#tree-wrap');
const elWallGrid = $('#wall-grid');
const elWallEmpty = $('#wall-empty');
const elForm = $('#form-deseo');
const elFormMsg = $('#form-msg');
const elModal = $('#modal');
const elToast = $('#toast');
const elSnow = $('#snow');

/* ── Estado ────────────────────────────────── */
let ownerName = 'Johan';
let deseos = [];
let lastSignature = '';
let decorType = null;          // adorno elegido para decorar localmente
let wishType = 'bola';         // adorno elegido en el formulario
let lastPositions = new Map(); // id deseo → slot

/* ── Utilidades ────────────────────────────── */
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0);
}

function toast(msg) {
  elToast.textContent = msg;
  elToast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => elToast.classList.remove('show'), 2600);
}

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'long' });
  } catch { return ''; }
}

/* Mensajes dejados por modelos de IA */
const AI_MARKS = [
  '(Anthropic)', 'OpenAI', 'Google', 'Copilot', 'Grok', 'Manus', 'DeepSeek',
  'Meta AI', 'Mistral', 'Perplexity', 'Midjourney', 'Runway', 'Suno',
  'Qwen', 'Whisper', 'Claude', 'ChatGPT', 'Gemini',
];
const isAI = (n) => AI_MARKS.some((m) => (n || '').includes(m));

/* ── Nombre del árbol ──────────────────────── */
function setOwner(name, { persist = true } = {}) {
  const n = (name || '').trim().slice(0, 40);
  ownerName = (!n || n.toLowerCase() === 'navidad') ? 'Navidad' : n;
  const generic = ownerName === 'Navidad';
  elOwner.textContent = ownerName;
  elForName.textContent = generic ? '' : 'para ' + ownerName;
  elForName.classList.toggle('hidden', generic);
  document.title = generic
    ? 'Árbol de Navidad — deja tu mensaje lindo este 25 de diciembre'
    : 'Árbol de Navidad de ' + ownerName;
  if (persist) localStorage.setItem('arbol_owner', ownerName);
  const url = new URL(location.href);
  if (ownerName.toLowerCase() === 'johan') url.searchParams.delete('arbol');
  else url.searchParams.set('arbol', ownerName);
  history.replaceState(null, '', url);
  if (typeof updateShareLinks === 'function') updateShareLinks();
  loadDecorations();
}

$('#btn-edit-name').addEventListener('click', () => {
  const input = document.createElement('input');
  input.type = 'text';
  input.value = ownerName;
  input.maxLength = 40;
  input.className = 'title-input';
  input.setAttribute('aria-label', 'Nombre del árbol');
  elOwner.replaceWith(input);
  input.focus();
  input.select();

  const commit = () => {
    setOwner(input.value);
    input.replaceWith(elOwner);
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') commit();
    if (e.key === 'Escape') input.replaceWith(elOwner);
  });
  input.addEventListener('blur', commit);
});

$('#btn-share').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    toast('🔗 Enlace copiado: comparte este árbol');
  } catch {
    toast('Enlace: ' + location.href);
  }
});

/* ── Compartir en redes sociales ───────────── */
function shareUrl() {
  const base = location.origin + location.pathname;
  return ownerName === 'Navidad' ? base : base + '?arbol=' + encodeURIComponent(ownerName);
}

function shareText() {
  return ownerName === 'Navidad'
    ? '🎄 Decora este árbol de Navidad y deja tu mensaje lindo para este 25 de diciembre ✨'
    : '🎄 Decora el árbol de ' + ownerName + ' y deja tu mensaje lindo para este 25 de diciembre ✨';
}

function updateShareLinks() {
  const url = encodeURIComponent(shareUrl());
  const txt = encodeURIComponent(shareText());
  $('#sh-wa').href = 'https://wa.me/?text=' + txt + '%20' + url;
  $('#sh-fb').href = 'https://www.facebook.com/sharer/sharer.php?u=' + url + '&quote=' + txt;
  $('#sh-x').href = 'https://twitter.com/intent/tweet?text=' + txt + '&url=' + url;
  $('#sh-tg').href = 'https://t.me/share/url?url=' + url + '&text=' + txt;
  $('#sh-mail').href = 'mailto:?subject=' + encodeURIComponent('🎄 El árbol de ' + ownerName) + '&body=' + txt + '%0A' + url;
}

$('#sh-native').addEventListener('click', async () => {
  const data = { title: '🎄 Árbol de Navidad de ' + ownerName, text: shareText(), url: shareUrl() };
  if (navigator.share) {
    try { await navigator.share(data); } catch { /* cancelado por el usuario */ }
  } else {
    try { await navigator.clipboard.writeText(data.url); toast('🔗 Enlace copiado'); }
    catch { toast('Enlace: ' + data.url); }
  }
});

$('#btn-copy-link').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(shareUrl());
    toast('🔗 Enlace copiado: comparte este árbol');
  } catch {
    toast('Enlace: ' + shareUrl());
  }
});

// Instagram: no admite enlaces directos, así que se comparte la imagen del árbol
$('#sh-ig').addEventListener('click', async () => {
  try {
    const resp = await fetch('og-image.png');
    const blob = await resp.blob();
    const file = new File([blob], 'arbol-de-navidad.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: '🎄 Árbol de Navidad',
        text: shareText() + ' ' + shareUrl(),
      });
      return;
    }
    throw new Error('share-archivos-no-disponible');
  } catch (err) {
    if (err && err.name === 'AbortError') return; // el usuario cerró la hoja
    // Alternativa: abrir la imagen para guardarla y subirla manualmente
    window.open('og-image.png', '_blank');
    toast('📸 Guarda la imagen, súbela a tu historia y deja el enlace en tu bio');
  }
});

/* ── Estrellas del cielo ───────────────────── */
(function makeStars() {
  const box = $('#stars');
  const n = 90;
  let html = '';
  for (let i = 0; i < n; i++) {
    const x = (hash('x' + i) % 1000) / 10;
    const y = (hash('y' + i) % 550) / 10;
    const dur = 2 + (hash('d' + i) % 30) / 10;
    const s = hash('s' + i) % 3 + 1;
    const colors = ['#ffffff', '#ffffff', '#ffe9a3', '#bcd8ff'];
    const c = colors[hash('c' + i) % colors.length];
    html += `<i class="star-dot" style="left:${x}%;top:${y}%;--dur:${dur}s;width:${s}px;height:${s}px;background:${c}"></i>`;
  }
  box.innerHTML = html;
})();

/* ── Nieve (canvas) ────────────────────────── */
(function snow() {
  const ctx = elSnow.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let flakes = [];
  let W, H;

  function resize() {
    W = elSnow.width = innerWidth;
    H = elSnow.height = innerHeight;
  }
  resize();
  addEventListener('resize', resize);

  const COUNT = Math.min(140, Math.floor(innerWidth / 9));
  for (let i = 0; i < COUNT; i++) {
    flakes.push({
      x: Math.random() * innerWidth,
      y: Math.random() * innerHeight,
      r: 1 + Math.random() * 2.6,
      v: 0.4 + Math.random() * 1.1,
      w: Math.random() * Math.PI * 2,
      ws: 0.002 + Math.random() * 0.006,
      o: 0.35 + Math.random() * 0.55,
    });
  }

  function frame() {
    ctx.clearRect(0, 0, W, H);
    for (const f of flakes) {
      f.y += f.v;
      f.w += f.ws;
      f.x += Math.sin(f.w) * 0.5;
      if (f.y > H + 8) { f.y = -8; f.x = Math.random() * W; }
      ctx.globalAlpha = f.o;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!reduced) requestAnimationFrame(frame);
  }
  frame();
})();

/* ── Adornos: SVG ──────────────────────────── */
const PALETTES = [
  ['#ff6b7d', '#c22437', '#ff97a3'],
  ['#7ec8ff', '#2f6fb3', '#b3ddff'],
  ['#ffd24a', '#c98f2b', '#ffe9a3'],
  ['#a68cff', '#5e48b3', '#c9b8ff'],
  ['#8ff0b5', '#2e8b57', '#c8ffe0'],
  ['#ff9d6b', '#c25b2e', '#ffc7a3'],
];

function svgOrnament(type, seedStr, size) {
  const h = hash(seedStr + type);
  const p = PALETTES[h % PALETTES.length];
  const dark = p[1], main = p[0], light = p[2];

  const thread = `<line class="thread" x1="22" y1="0" x2="22" y2="10" />`;
  let body = '';

  if (type === 'bola') {
    body = `
      <rect x="19" y="9" width="6" height="5" rx="1.5" fill="#f4c95d"/>
      <circle cx="22" cy="28" r="15" fill="${main}"/>
      <circle cx="22" cy="28" r="15" fill="none" stroke="${dark}" stroke-width="1.5"/>
      <ellipse cx="17" cy="22" rx="5" ry="7" fill="#ffffff" opacity=".45" transform="rotate(-25 17 22)"/>
      <line x1="22" y1="13" x2="22" y2="43" stroke="${dark}" stroke-width="1" opacity=".6"/>`;
  } else if (type === 'estrella') {
    body = `
      <rect x="19" y="9" width="6" height="4" rx="1.5" fill="#f4c95d"/>
      <path d="M22 12 L25.6 22 L36 22.6 L28 29 L31 39.5 L22 33.5 L13 39.5 L16 29 L8 22.6 L18.4 22 Z"
            fill="url(#gStar)" stroke="#b3771f" stroke-width="1.4" stroke-linejoin="round"/>`;
  } else if (type === 'campana') {
    body = `
      <line x1="22" y1="8" x2="22" y2="14" stroke="#f4c95d" stroke-width="2"/>
      <path d="M22 13 c-9 0 -11 9 -11.5 20 c-0.3 4 -2.5 6 -2.5 6 h28 c0 0 -2.2 -2 -2.5 -6 C33 22 31 13 22 13 Z"
            fill="${main}" stroke="${dark}" stroke-width="1.4"/>
      <ellipse cx="22" cy="41" rx="4" ry="3" fill="#f4c95d" stroke="#b3771f" stroke-width="1"/>
      <ellipse cx="17" cy="22" rx="2.4" ry="6" fill="#ffffff" opacity=".4" transform="rotate(-14 17 22)"/>`;
  } else if (type === 'regalo') {
    body = `
      <line x1="22" y1="0" x2="22" y2="16" stroke="rgba(255,255,255,.5)" stroke-width="1.4"/>
      <rect x="8" y="22" width="28" height="20" rx="3" fill="${main}" stroke="${dark}" stroke-width="1.4"/>
      <rect x="6" y="16" width="32" height="8" rx="2.5" fill="${dark}"/>
      <rect x="19.5" y="16" width="5" height="26" fill="#f4c95d"/>
      <path d="M22 16 c-5 -8 -12 -4 -7 0 Z M22 16 c5 -8 12 -4 7 0 Z" fill="#f4c95d" stroke="#b3771f" stroke-width=".8"/>`;
  } else if (type === 'luz') {
    body = `
      <line x1="22" y1="0" x2="22" y2="12" stroke="rgba(255,255,255,.45)" stroke-width="1.6"/>
      <rect x="19" y="11" width="6" height="5" rx="2" fill="#3b2f1d"/>
      <circle cx="22" cy="30" r="16" fill="${main}" opacity=".18"/>
      <circle cx="22" cy="30" r="10.5" fill="${main}"/>
      <ellipse cx="18.5" cy="25.5" rx="3" ry="4.5" fill="#ffffff" opacity=".55"/>`;
  }

  return `<svg viewBox="0 0 44 56" width="${size || 44}" height="${size ? size * (56 / 44) : 56}" aria-hidden="true">
    <defs>
      <linearGradient id="gStar" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffe9a3"/><stop offset="1" stop-color="#f4b942"/>
      </linearGradient>
    </defs>
    ${thread}${body}
  </svg>`;
}

/* Nota: los <defs> repetidos con el mismo id "gStar" son válidos en la práctica
   porque el navegador usa el primero; se define uno por si el primero está oculto. */

/* ── Posiciones de los adornos ─────────────── */
function buildSlots() {
  const rows = [
    { y: 16, n: 2, hw: 9 },
    { y: 24, n: 3, hw: 14 },
    { y: 33, n: 4, hw: 19 },
    { y: 42, n: 5, hw: 24 },
    { y: 51, n: 6, hw: 28 },
    { y: 60, n: 7, hw: 31 },
    { y: 69, n: 7, hw: 33 },
    { y: 78, n: 6, hw: 30 },
  ];
  const slots = [];
  rows.forEach((r, ri) => {
    for (let i = 0; i < r.n; i++) {
      const t = r.n === 1 ? 0 : i / (r.n - 1) - 0.5;
      const jitter = (hash('j' + ri + '-' + i) % 7) - 3;
      slots.push({
        x: 50 + t * 2 * r.hw + jitter * 0.6,
        y: r.y + ((hash('k' + ri + '-' + i) % 7) - 3) * 0.5,
      });
    }
  });
  return slots;
}
const SLOTS = buildSlots();

/* ── Decoración local (adornar el árbol) ───── */
const APEX = 10.5, BASE = 82.5, HALF_MAX = 36;

// Ajusta un punto (en % del contenedor) a la silueta de la conífera
function clampToTree(x, y) {
  if (y < 12) y = 12;
  if (y > 80) y = 80;
  let halfAt = ((y - APEX) / (BASE - APEX)) * HALF_MAX;
  if (halfAt < 5) halfAt = 5;
  const dx = x - 50;
  const limit = halfAt - 3;
  if (Math.abs(dx) > limit) x = 50 + Math.sign(dx || 1) * limit;
  return { x, y };
}
const decoCache = new Map();

function decoKey() { return 'arbol_deco_' + ownerName.toLowerCase(); }

function loadDecorations() {
  document.querySelectorAll('.orn.deco').forEach((n) => n.remove());
  if (decoCache.has(decoKey())) {
    renderDeco(decoCache.get(decoKey()));
    return;
  }
  let list = [];
  try { list = JSON.parse(localStorage.getItem(decoKey()) || '[]'); } catch { list = []; }
  decoCache.set(decoKey(), list);
  renderDeco(list);
}

function renderDeco(list) {
  list.forEach((d, i) => {
    const p = clampToTree(d.x, d.y);
    const node = document.createElement('span');
    node.className = 'orn deco';
    node.style.left = p.x + '%';
    node.style.top = p.y + '%';
    node.style.setProperty('--creak-delay', (i % 7) * 0.4 + 's');
    node.innerHTML = svgOrnament(d.t, 'deco' + i + d.t, 38);
    elOrnaments.appendChild(node);
  });
}

elTreeWrap.addEventListener('click', (e) => {
  if (!decorType) return;
  // No decorar al pulsar un deseo ya colgado
  if (e.target.closest('.orn.wish')) return;

  const rect = elTreeWrap.getBoundingClientRect();
  let x = ((e.clientX - rect.left) / rect.width) * 100;
  let y = ((e.clientY - rect.top) / rect.height) * 100;
  ({ x, y } = clampToTree(x, y));

  const list = decoCache.get(decoKey()) || [];
  if (list.length >= 150) { toast('El árbol está muy lleno de adornos ✨'); return; }
  list.push({ x: +x.toFixed(2), y: +y.toFixed(2), t: decorType });
  decoCache.set(decoKey(), list);
  localStorage.setItem(decoKey(), JSON.stringify(list));

  const node = document.createElement('span');
  node.className = 'orn deco';
  node.style.left = x + '%';
  node.style.top = y + '%';
  node.innerHTML = svgOrnament(decorType, 'deco' + list.length + decorType, 38);
  elOrnaments.appendChild(node);
  sparkle(x, y);
});

$('#btn-clear-decor').addEventListener('click', () => {
  decoCache.set(decoKey(), []);
  localStorage.removeItem(decoKey());
  document.querySelectorAll('.orn.deco').forEach((n) => n.remove());
  toast('🧹 Decoración retirada');
});

$('#decor-picker').addEventListener('click', (e) => {
  const btn = e.target.closest('.decor-btn');
  if (!btn) return;
  const t = btn.dataset.t;
  if (decorType === t) {
    decorType = null;
    btn.classList.remove('active');
    $('#decor-hint').textContent = 'Elige un adorno y toca el árbol para colgarlo';
  } else {
    decorType = t;
    document.querySelectorAll('.decor-btn').forEach((b) => b.classList.toggle('active', b === btn));
    $('#decor-hint').textContent = 'Ahora toca el árbol donde quieras colgarlo 🎯';
  }
});

/* ── Deseos: carga y render ────────────────── */
async function fetchDeseos() {
  const res = await fetch(REST + '?select=*&order=created_at.asc&limit=200', { headers: HEADERS });
  if (!res.ok) throw new Error('No se pudo leer el árbol (' + res.status + ')');
  return res.json();
}

function renderAll() {
  // Contador
  elCount.textContent = deseos.length;

  // Adornos en el árbol (máx. 48, los más recientes)
  elOrnaments.querySelectorAll('.orn.wish').forEach((n) => n.remove());
  const onTree = deseos.slice(-48);
  lastPositions.clear();
  onTree.forEach((d, i) => {
    const slot = SLOTS[i % SLOTS.length];
    lastPositions.set(d.id, slot);
    const node = document.createElement('button');
    node.className = 'orn wish';
    node.style.left = slot.x + '%';
    node.style.top = slot.y + '%';
    node.style.setProperty('--creak-delay', (i % 9) * 0.5 + 's');
    node.innerHTML = svgOrnament(d.ornamento, d.id, 40);
    node.setAttribute('aria-label', 'Deseo de ' + d.nombre);
    node.addEventListener('click', () => openTag(d));
    elOrnaments.appendChild(node);
  });

  // Muro
  elWallGrid.innerHTML = '';
  const wall = [...deseos].reverse();
  wall.forEach((d) => {
    const card = document.createElement('article');
    card.className = 'wish' + (isAI(d.nombre) ? ' ai' : '');

    const head = document.createElement('div');
    head.className = 'wish-head';

    const orn = document.createElement('span');
    orn.className = 'wish-orn';
    orn.innerHTML = svgOrnament(d.ornamento, d.id, 26);

    const name = document.createElement('span');
    name.className = 'wish-name';
    name.textContent = d.nombre;

    const date = document.createElement('span');
    date.className = 'wish-date';
    date.textContent = fmtDate(d.created_at);

    head.append(orn, name);
    if (isAI(d.nombre)) {
      const chip = document.createElement('span');
      chip.className = 'ai-chip';
      chip.textContent = '🤖 IA';
      head.append(chip);
    }
    head.append(date);

    const msg = document.createElement('p');
    msg.className = 'wish-msg';
    msg.textContent = d.mensaje;

    card.addEventListener('click', () => openTag(d));
    card.append(head, msg);
    elWallGrid.appendChild(card);
  });

  elWallEmpty.classList.toggle('hidden', deseos.length > 0);
}

async function refresh({ silent = true } = {}) {
  try {
    const data = await fetchDeseos();
    const sig = data.map((d) => d.id).join(',');
    if (sig === lastSignature) return;
    lastSignature = sig;
    deseos = data;
    renderAll();
  } catch (err) {
    if (!silent) toast('❌ ' + err.message);
  }
}

/* ── Etiqueta (modal) ──────────────────────── */
function openTag(d) {
  $('#tag-orn').innerHTML = svgOrnament(d.ornamento, d.id, 64);
  $('#tag-msg').textContent = d.mensaje;
  $('#tag-author').textContent = d.nombre;
  $('#tag-date').textContent = 'colgado el ' + fmtDate(d.created_at);
  $('#tag-ai').classList.toggle('hidden', !isAI(d.nombre));
  elModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

elModal.addEventListener('click', (e) => {
  if (e.target.hasAttribute('data-close')) closeTag();
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !elModal.classList.contains('hidden')) closeTag();
});
function closeTag() {
  elModal.classList.add('hidden');
  document.body.style.overflow = '';
}

/* ── Destellos ─────────────────────────────── */
function sparkle(xPct, yPct) {
  for (let i = 0; i < 7; i++) {
    const s = document.createElement('i');
    s.className = 'sparkle';
    const a = (i / 7) * Math.PI * 2;
    s.style.left = `calc(${xPct}% + ${Math.cos(a) * 26}px)`;
    s.style.top = `calc(${yPct}% + ${Math.sin(a) * 20}px)`;
    s.style.animationDelay = i * 0.04 + 's';
    elOrnaments.appendChild(s);
    setTimeout(() => s.remove(), 1100);
  }
}

/* ── Formulario ────────────────────────────── */
const elMensaje = $('#f-mensaje');
const elCharLeft = $('#char-left');
elMensaje.addEventListener('input', () => {
  elCharLeft.textContent = 500 - elMensaje.value.length;
});

const elOrnPicker = $('#orn-picker');
elOrnPicker.addEventListener('click', (e) => {
  const btn = e.target.closest('.orn-opt');
  if (!btn) return;
  wishType = btn.dataset.t;
  elOrnPicker.querySelectorAll('.orn-opt').forEach((b) => b.classList.toggle('active', b === btn));
});
elOrnPicker.querySelector('[data-t="bola"]').classList.add('active');

// Recordar el nombre entre visitas
$('#f-nombre').value = localStorage.getItem('arbol_visitante') || '';
$('#f-nombre').addEventListener('input', () => {
  localStorage.setItem('arbol_visitante', $('#f-nombre').value.trim());
});

elForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const nombre = $('#f-nombre').value.trim() || 'Anónimo';
  const mensaje = elMensaje.value.trim();

  if (mensaje.length < 2) {
    formFeedback('Escribe al menos unas palabras lindas 💛', 'err');
    return;
  }

  const btn = $('#btn-send');
  btn.disabled = true;
  btn.querySelector('.btn-label').textContent = 'Colgando tu deseo… ✨';

  try {
    const res = await fetch(REST, {
      method: 'POST',
      headers: { ...HEADERS, Prefer: 'return=representation' },
      body: JSON.stringify([{ nombre, mensaje, ornamento: wishType }]),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      throw new Error(detail.message || 'No se pudo colgar el deseo (' + res.status + ')');
    }
    const [row] = await res.json();

    deseos.push(row);
    lastSignature = deseos.map((d) => d.id).join(',');
    renderAll();

    const slot = lastPositions.get(row.id) || { x: 50, y: 40 };
    sparkle(slot.x, slot.y);
    openTag(row);
    formFeedback('¡Tu deseo ya brilla en el árbol! 🌟', 'ok');
    elMensaje.value = '';
    elCharLeft.textContent = '500';
  } catch (err) {
    formFeedback('❌ ' + err.message, 'err');
  } finally {
    btn.disabled = false;
    btn.querySelector('.btn-label').textContent = 'Colgar mi deseo en el árbol 🌟';
  }
});

function formFeedback(text, cls) {
  elFormMsg.textContent = text;
  elFormMsg.className = 'form-msg ' + (cls || '');
}

/* ── Cuenta regresiva ──────────────────────── */
function updateCountdown() {
  const now = new Date();
  const year = now.getFullYear();
  let target = new Date(year, 11, 25, 0, 0, 0);
  if (now > new Date(year, 11, 25, 23, 59, 59)) target = new Date(year + 1, 11, 25);
  const isToday = now.getMonth() === 11 && now.getDate() === 25;
  const el = $('#countdown');
  if (isToday) {
    el.textContent = '¡Hoy es Navidad!';
  } else {
    const days = Math.ceil((target - now) / 86400000);
    el.textContent = days === 1 ? 'mañana es Navidad' : 'faltan ' + days + ' días';
  }
}
updateCountdown();
setInterval(updateCountdown, 60000);

/* ── Inicio ────────────────────────────────── */
$('#foot-year').textContent = new Date().getFullYear();

(function init() {
  const param = new URLSearchParams(location.search).get('arbol');
  if (param) setOwner(param, { persist: true });
  else {
    const saved = localStorage.getItem('arbol_owner');
    // Los árboles ya no pertenecen a nadie por defecto: cualquiera puede nombrar el suyo
    setOwner(saved && saved !== 'Johan' ? saved : 'Navidad', { persist: false });
  }

  refresh({ silent: true });
  setInterval(refresh, 30000); // nuevos deseos aparecen solos
})();
