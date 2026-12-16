/* ══════════════════════════════════════════════
   Árbol de Navidad — app.js
   · Un árbol por persona (su propia base en la nube)
   · Los mensajes llegan como REGALOS envueltos
   · Solo se abren el 25 de diciembre (bloqueo en el servidor)
   ══════════════════════════════════════════════ */

'use strict';

/* ── Configuración ─────────────────────────── */
const SUPABASE_URL = 'https://oavqxmsyhmtnnwkyiycr.supabase.co';
const SUPABASE_KEY = 'sb_publishable_7HPsB-pyGivmU77P1cgk5A_XL7U6tEM';
const REST = SUPABASE_URL + '/rest/v1';

const HEADERS = {
  apikey: SUPABASE_KEY,
  Authorization: 'Bearer ' + SUPABASE_KEY,
  'Content-Type': 'application/json',
};

const WRAPS = {
  rojo:     { main: '#ff6b7d', dark: '#c22437' },
  dorado:   { main: '#ffd24a', dark: '#c98f2b' },
  verde:    { main: '#8ff0b5', dark: '#2e8b57' },
  azul:     { main: '#7ec8ff', dark: '#2f6fb3' },
  morado:   { main: '#a68cff', dark: '#5e48b3' },
  plateado: { main: '#dfe7f2', dark: '#8fa0b8' },
};
const WRAP_KEYS = Object.keys(WRAPS);

/* ── Referencias DOM ───────────────────────── */
const $ = (sel) => document.querySelector(sel);

const elOwner = $('#owner-name');
const elForName = $('#for-name');
const elSubtitle = $('#subtitle');
const elCount = $('#count-deseos');
const elOrnaments = $('#ornaments');
const elTreeWrap = $('#tree-wrap');
const elWallGrid = $('#wall-grid');
const elWallEmpty = $('#wall-empty');
const elWallSub = $('#wall-sub');
const elModal = $('#modal');
const elToast = $('#toast');
const elSnow = $('#snow');
const elForm = $('#form-deseo');

/* ── Estado ────────────────────────────────── */
let ownerName = '';            // nombre visible ('' = árbol genérico "Navidad")
let slug = 'navidad';          // identificador del árbol en la nube
let regalos = [];              // metadatos: {id, nombre, ornamento, created_at}
let mensajesAbiertos = new Map(); // id → mensaje (solo el 25 de diciembre)
let mensajesAutor = new Map(); // id → nombre del remitente (solo el 25 de diciembre)
const misRegalos = new Set(JSON.parse(localStorage.getItem('mis_regalos') || '[]'));
function marcarRegaloMio(id) {
  misRegalos.add(id);
  localStorage.setItem('mis_regalos', JSON.stringify([...misRegalos]));
}
let decorType = null;
let decoraciones = [];
let lastSigRegalos = '';
let lastSigDecor = '';
let wishWrap = 'rojo';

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
  toast._t = setTimeout(() => elToast.classList.remove('show'), 3200);
}

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'long' });
  } catch { return ''; }
}

function slugify(name) {
  let s = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28);
  return s || 'mi-arbol';
}

function prettySlug(slugStr) {
  const t = slugStr.replace(/-/g, ' ').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'Navidad';
}

function isNavidad() {
  const now = new Date();
  return now.getMonth() === 11 && now.getDate() === 25;
}

/* ── Nombre del árbol / árbol propio ───────── */
function setOwner(name, { persist = false } = {}) {
  const n = (name || '').trim().slice(0, 40);
  ownerName = n;
  slug = n ? slugify(n) : 'navidad';

  const label = n || 'Navidad';
  elOwner.textContent = label;
  elForName.textContent = n ? 'para ' + n : '';
  elForName.classList.toggle('hidden', !n);
  document.title = n
    ? 'Árbol de Navidad de ' + n
    : 'Árbol de Navidad — deja tu mensaje lindo este 25 de diciembre';

  if (persist) {
    localStorage.setItem('mi_arbol', slug);
    localStorage.setItem('mi_arbol_nombre', n);
  }

  const url = new URL(location.href);
  url.search = n ? '?arbol=' + encodeURIComponent(slug) : '';
  history.replaceState(null, '', url);

  lastSigRegalos = '';
  lastSigDecor = '';
  ensureTree().then(() => refreshAll());
  updateShareLinks();
}

async function ensureTree() {
  try {
    const res = await fetch(REST + '/arboles?slug=eq.' + encodeURIComponent(slug) + '&select=slug', { headers: HEADERS });
    const rows = await res.json();
    if (rows.length > 0) return;
    await fetch(REST + '/arboles', {
      method: 'POST', headers: HEADERS,
      body: JSON.stringify({ slug, nombre: ownerName || 'Navidad' }),
    });
  } catch { /* sin conexión: se reintentará al refrescar */ }
}

async function resolveDisplayName(slugStr) {
  try {
    const res = await fetch(REST + '/arboles?slug=eq.' + encodeURIComponent(slugStr) + '&select=nombre', { headers: HEADERS });
    const rows = await res.json();
    if (rows.length > 0) return rows[0].nombre;
  } catch { /* abajo se usa el respaldo */ }
  return prettySlug(slugStr);
}

$('#btn-edit-name').addEventListener('click', () => {
  const input = document.createElement('input');
  input.type = 'text';
  input.value = ownerName;
  input.maxLength = 40;
  input.className = 'title-input';
  input.placeholder = 'Tu nombre…';
  input.setAttribute('aria-label', 'Nombre del árbol');
  elOwner.replaceWith(input);
  input.focus();
  input.select();

  const commit = () => {
    setOwner(input.value, { persist: true });
    input.replaceWith(elOwner);
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') commit();
    if (e.key === 'Escape') input.replaceWith(elOwner);
  });
  input.addEventListener('blur', commit);
});

/* ── Creador de árboles ────────────────────── */
$('#btn-create').addEventListener('click', async () => {
  const name = $('#c-nombre').value.trim();
  const msg = $('#create-msg');
  if (!name) { msg.textContent = 'Escribe un nombre para tu árbol 🌱'; msg.className = 'form-msg err'; return; }

  const btn = $('#btn-create');
  btn.disabled = true;
  btn.textContent = 'Plantando tu árbol… 🌱';

  try {
    let candidate = slugify(name);
    for (let i = 0; i < 8; i++) {
      const res = await fetch(REST + '/arboles?slug=eq.' + encodeURIComponent(candidate) + '&select=slug', { headers: HEADERS });
      const rows = await res.json();
      if (rows.length === 0) break;
      candidate = slugify(name) + '-' + (i + 2);
    }

    const res = await fetch(REST + '/arboles', {
      method: 'POST', headers: { ...HEADERS, Prefer: 'return=representation' },
      body: JSON.stringify({ slug: candidate, nombre: name }),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      if (res.status === 409) {
        msg.textContent = 'Ese nombre ya tiene dueño 🌲 prueba con otro.';
        msg.className = 'form-msg err';
        return;
      }
      throw new Error(detail.message || 'No se pudo crear el árbol (' + res.status + ')');
    }

    localStorage.setItem('mi_arbol', candidate);
    localStorage.setItem('mi_arbol_nombre', name);

    const link = location.origin + location.pathname + '?arbol=' + encodeURIComponent(candidate);
    $('#create-link').value = link;
    $('#sh-wa-create').href = 'https://wa.me/?text=' +
      encodeURIComponent('🎄 Decora mi árbol de Navidad y déjame un regalo con tu mensaje lindo: se abrirá el 25 de diciembre ✨ ') + encodeURIComponent(link);
    $('#create-result').classList.remove('hidden');
    msg.textContent = '¡Tu árbol está plantado! Compártelo para que te dejen regalos. 🎁';
    msg.className = 'form-msg ok';
  } catch (err) {
    msg.textContent = '❌ ' + err.message;
    msg.className = 'form-msg err';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Crear mi árbol 🌟';
  }
});

$('#btn-copy-create').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('#create-link').value);
    toast('🔗 Enlace de tu árbol copiado');
  } catch {
    toast('Enlace: ' + $('#create-link').value);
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
  const ctx = elSnow ? elSnow.getContext('2d') : null;
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flakes = [];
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

/* ── SVG: regalos (mensajes) y adornos ─────── */
function svgGift(wrapKey, seedStr, sender, size) {
  const p = WRAPS[wrapKey] || WRAPS.rojo;
  const tag = (sender || '').trim();
  const tagSvg = tag
    ? `<circle cx="22" cy="37" r="7.5" fill="#fdf6e3" stroke="${p.dark}" stroke-width="1"/>
       <text x="22" y="40.5" text-anchor="middle" font-size="9" font-weight="bold" fill="${p.dark}" font-family="sans-serif">${tag.charAt(0).toUpperCase()}</text>`
    : `<path d="M22 41.5 c-4.6 -4.2 -7.6 -6.8 -7.6 -9.9 a4.1 4.1 0 0 1 7.6 -2.1 a4.1 4.1 0 0 1 7.6 2.1 c0 3.1 -3 5.7 -7.6 9.9 Z" fill="#e25555" opacity=".85"/>`;
  return `<svg viewBox="0 0 44 56" width="${size || 44}" height="${size ? size * (56 / 44) : 56}" aria-hidden="true">
    <line class="thread" x1="22" y1="0" x2="22" y2="9" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/>
    <rect x="7" y="26" width="30" height="22" rx="3" fill="${p.main}" stroke="${p.dark}" stroke-width="1.4"/>
    <rect x="4" y="18" width="36" height="9" rx="2.5" fill="${p.dark}"/>
    <rect x="19.5" y="18" width="5" height="30" fill="#f4c95d"/>
    <path d="M22 18 c-6 -9 -14 -4 -8 0 Z M22 18 c6 -9 14 -4 8 0 Z" fill="#f4c95d" stroke="#b3771f" stroke-width=".8"/>
    <ellipse cx="14" cy="24" rx="4" ry="2" fill="#ffffff" opacity=".35"/>
    ${tagSvg}
  </svg>`;
}

function svgOrnament(type, seedStr, size) {
  const h = hash(seedStr + type);
  const PALETTES = [
    ['#ff6b7d', '#c22437', '#ff97a3'],
    ['#7ec8ff', '#2f6fb3', '#b3ddff'],
    ['#ffd24a', '#c98f2b', '#ffe9a3'],
    ['#a68cff', '#5e48b3', '#c9b8ff'],
    ['#8ff0b5', '#2e8b57', '#c8ffe0'],
    ['#ff9d6b', '#c25b2e', '#ffc7a3'],
  ];
  const p = PALETTES[h % PALETTES.length];
  const dark = p[1], main = p[0];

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
            fill="#ffe9a3" stroke="#b3771f" stroke-width="1.4" stroke-linejoin="round"/>`;
  } else if (type === 'campana') {
    body = `
      <line x1="22" y1="8" x2="22" y2="14" stroke="#f4c95d" stroke-width="2"/>
      <path d="M22 13 c-9 0 -11 9 -11.5 20 c-0.3 4 -2.5 6 -2.5 6 h28 c0 0 -2.2 -2 -2.5 -6 C33 22 31 13 22 13 Z"
            fill="${main}" stroke="${dark}" stroke-width="1.4"/>
      <ellipse cx="22" cy="41" rx="4" ry="3" fill="#f4c95d" stroke="#b3771f" stroke-width="1"/>`;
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

  return `<svg viewBox="0 0 44 56" width="${size || 44}" height="${size ? size * (56 / 44) : 56}" aria-hidden="true">${thread}${body}</svg>`;
}

/* ── Posiciones de los regalos ─────────────── */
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

/* ── Silueta del árbol para decorar ────────── */
const APEX = 10.5, BASE = 82.5, HALF_MAX = 36;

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

/* ── Decoración del árbol (guardada en la nube) ── */
elTreeWrap.addEventListener('click', async (e) => {
  if (!decorType) return;
  if (e.target.closest('.orn.wish')) return;

  const rect = elTreeWrap.getBoundingClientRect();
  const raw = {
    x: ((e.clientX - rect.left) / rect.width) * 100,
    y: ((e.clientY - rect.top) / rect.height) * 100,
  };
  const p = clampToTree(raw.x, raw.y);

  if (decoraciones.length >= 150) { toast('Este árbol ya está muy adornado ✨'); return; }

  const temp = { tipo: decorType, x: p.x, y: p.y };
  decoraciones.push(temp);
  appendDecoNode(temp, decoraciones.length - 1);
  sparkle(p.x, p.y);

  try {
    const res = await fetch(REST + '/decoraciones', {
      method: 'POST', headers: { ...HEADERS, Prefer: 'return=representation' },
      body: JSON.stringify([{ arbol: slug, tipo: decorType, x: +p.x.toFixed(2), y: +p.y.toFixed(2) }]),
    });
    if (res.ok) {
      const [row] = await res.json();
      const idx = decoraciones.indexOf(temp);
      if (idx >= 0) decoraciones[idx] = row;
    }
  } catch { toast('⚠️ No se pudo guardar el adorno (sin conexión)'); }
});

function appendDecoNode(d, i) {
  const node = document.createElement('span');
  node.className = 'orn deco';
  node.style.left = d.x + '%';
  node.style.top = d.y + '%';
  node.style.setProperty('--creak-delay', (i % 7) * 0.4 + 's');
  node.innerHTML = svgOrnament(d.tipo, d.id || 'tmp' + i + d.tipo, 38);
  elOrnaments.appendChild(node);
}

function renderDecorations() {
  elOrnaments.querySelectorAll('.orn.deco').forEach((n) => n.remove());
  decoraciones.forEach((d, i) => appendDecoNode(d, i));
}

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

/* ── Datos: regalos y mensajes ─────────────── */
async function fetchRegalos() {
  const res = await fetch(REST + '/regalos_meta?arbol=eq.' + encodeURIComponent(slug) + '&select=id,ornamento,created_at&order=created_at.asc&limit=200', { headers: HEADERS });
  if (!res.ok) throw new Error('No se pudo leer el árbol (' + res.status + ')');
  return res.json();
}

async function fetchMensajes() {
  // El servidor solo responde con contenido el 25 de diciembre (RLS)
  const res = await fetch(REST + '/arbol_deseos?arbol=eq.' + encodeURIComponent(slug) + '&select=id,mensaje,nombre&limit=200', { headers: HEADERS });
  if (!res.ok) return { mensajes: new Map(), autores: new Map() };
  const rows = await res.json();
  return {
    mensajes: new Map(rows.map((r) => [r.id, r.mensaje])),
    autores: new Map(rows.map((r) => [r.id, r.nombre])),
  };
}

async function fetchDecoraciones() {
  const res = await fetch(REST + '/decoraciones?arbol=eq.' + encodeURIComponent(slug) + '&select=*&order=creada_en.asc&limit=200', { headers: HEADERS });
  if (!res.ok) return [];
  return res.json();
}

async function refreshAll() {
  try {
    const [reg, dec] = await Promise.all([fetchRegalos(), fetchDecoraciones()]);
    decoraciones = dec;
    lastSigDecor = decoraciones.map((d) => d.id || '').join(',');

    const sig = reg.map((r) => r.id).join(',');
    if (sig !== lastSigRegalos) {
      lastSigRegalos = sig;
      regalos = reg;
    }
    if (isNavidad()) {
      const abiertos = await fetchMensajes();
      mensajesAbiertos = abiertos.mensajes;
      mensajesAutor = abiertos.autores;
    }
    renderAll();
  } catch (err) {
    /* silencioso: se reintenta en el próximo ciclo */
  }
}

/* ── Render ────────────────────────────────── */
function renderAll() {
  const unlocked = isNavidad();

  // Textos según el estado
  const n = regalos.length;
  elCount.textContent = n;
  if (elSubtitle) {
    elSubtitle.textContent = unlocked
      ? (n === 1 ? 'Se abrió 1 regalo esta Navidad. ¡Tócalo para leerlo! ✨'
                 : `Se abrieron ${n} regalos esta Navidad. ¡Tócalos para leerlos! ✨`)
      : (n === 1 ? 'Hay 1 regalo guardado bajo este árbol. Se abrirá el 25 de diciembre. 🎁'
                 : `Hay ${n} regalos guardados bajo este árbol. Se abrirán el 25 de diciembre. 🎁`);
  }
  elWallSub.textContent = unlocked
    ? 'Todos los regalos abiertos esta Navidad, del más reciente al primero.'
      : 'Cada tarjeta es un regalo envuelto por alguien especial: quién lo trajo se descubre el 25 de diciembre. 🤫';

  // Regalos colgados en el árbol (máx. 48, los más recientes)
  elOrnaments.querySelectorAll('.orn.wish').forEach((nd) => nd.remove());
  const onTree = regalos.slice(-48);
  onTree.forEach((r, i) => {
    const slot = SLOTS[i % SLOTS.length];
    const mio = misRegalos.has(r.id);
    const node = document.createElement('button');
    node.className = 'orn wish';
    node.style.left = slot.x + '%';
    node.style.top = slot.y + '%';
    node.style.setProperty('--creak-delay', (i % 9) * 0.5 + 's');
    node.innerHTML = svgGift(r.ornamento, r.id, mio ? ownerName : '', 40);
    node.setAttribute('aria-label', mio ? 'Tu regalo' : 'Un regalo escondido en el árbol');
    node.addEventListener('click', () => openGift(r));
    elOrnaments.appendChild(node);
  });

  // Muro
  elWallGrid.innerHTML = '';
  const wall = [...regalos].reverse();
  wall.forEach((r) => {
    const card = document.createElement('article');
    card.className = 'wish';

    const head = document.createElement('div');
    head.className = 'wish-head';

    const orn = document.createElement('span');
    orn.className = 'wish-orn';
    orn.innerHTML = svgGift(r.ornamento, r.id, misRegalos.has(r.id) ? ownerName : '', 26);

    const name = document.createElement('span');
    name.className = 'wish-name';
    name.textContent = unlocked
      ? (mensajesAutor.get(r.id) || (misRegalos.has(r.id) ? 'Tu regalo 💛' : 'Alguien que te quiere'))
      : (misRegalos.has(r.id) ? 'Tu regalo 💛' : '¿Quién será? 🤫');

    const date = document.createElement('span');
    date.className = 'wish-date';
    date.textContent = fmtDate(r.created_at);

    head.append(orn, name, date);

    const msg = document.createElement('p');
    msg.className = 'wish-msg';
    const mensaje = mensajesAbiertos.get(r.id);
    msg.textContent = mensaje !== undefined
      ? mensaje
      : '🔒 Este regalo se abre el 25 de diciembre…';

    card.addEventListener('click', () => openGift(r));
    card.append(head, msg);
    elWallGrid.appendChild(card);
  });

  elWallEmpty.classList.toggle('hidden', regalos.length > 0);
}

/* ── Etiqueta / modal ──────────────────────── */
function openGift(r) {
  const unlocked = isNavidad();
  const mensaje = mensajesAbiertos.get(r.id);
  const mio = misRegalos.has(r.id);

  $('#tag-orn').innerHTML = svgGift(r.ornamento, r.id, mio ? ownerName : '', 64);
  $('#tag-ai').classList.add('hidden');

  if (unlocked && mensaje !== undefined) {
    $('#tag-msg').textContent = mensaje;
    $('#tag-author').textContent = mensajesAutor.get(r.id) || (mio ? ownerName : 'Alguien que te quiere 💛');
    $('#tag-date').textContent = 'abierto el ' + fmtDate(r.created_at);
    $('#tag-lock').classList.add('hidden');
  } else {
    $('#tag-msg').textContent = 'Este regalo todavía está envuelto. Vuelve el 25 de diciembre para abrirlo. 🎄';
    $('#tag-author').textContent = mio ? 'Tu regalo 💛' : '¿Quién será? 🤫';
    $('#tag-date').textContent = 'colgado el ' + fmtDate(r.created_at);
    $('#tag-lock').classList.remove('hidden');
  }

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

/* ── Formulario: empaquetar un regalo ──────── */
const elMensaje = $('#f-mensaje');
const elCharLeft = $('#char-left');
elMensaje.addEventListener('input', () => {
  elCharLeft.textContent = 500 - elMensaje.value.length;
});

const elOrnPicker = $('#orn-picker');
elOrnPicker.addEventListener('click', (e) => {
  const btn = e.target.closest('.orn-opt');
  if (!btn) return;
  wishWrap = btn.dataset.t;
  elOrnPicker.querySelectorAll('.orn-opt').forEach((b) => b.classList.toggle('active', b === btn));
});
elOrnPicker.querySelector('[data-t="rojo"]').classList.add('active');

$('#f-nombre').value = localStorage.getItem('mi_nombre') || '';
$('#f-nombre').addEventListener('input', () => {
  localStorage.setItem('mi_nombre', $('#f-nombre').value.trim());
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
  btn.querySelector('.btn-label').textContent = 'Empaquetando tu regalo… 🎁';

  try {
    const res = await fetch(REST + '/arbol_deseos', {
      method: 'POST', headers: { ...HEADERS, Prefer: 'return=minimal' },
      body: JSON.stringify([{ arbol: slug, nombre, mensaje, ornamento: wishWrap }]),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      throw new Error(detail.message || 'No se pudo colgar el regalo (' + res.status + ')');
    }
    // La fila no se puede releer hasta el 25 (bloqueo del servidor), así que
    // recuperamos sus metadatos por la vista regalos_meta, que siempre es legible.
    let giftId = 'tmp-' + Date.now();
    let giftDate = new Date().toISOString();
    try {
      const metaRes = await fetch(REST + '/regalos_meta?arbol=eq.' + encodeURIComponent(slug)
        + '&select=id,created_at&order=created_at.desc&limit=1', { headers: HEADERS });
      if (metaRes.ok) {
        const [meta] = await metaRes.json();
        if (meta) { giftId = meta.id; giftDate = meta.created_at; }
      }
    } catch { /* se usa el respaldo temporal */ }

    marcarRegaloMio(giftId);
    regalos.push({ id: giftId, arbol: slug, nombre, ornamento: wishWrap, created_at: giftDate });
    lastSigRegalos = regalos.map((r) => r.id).join(',');
    renderAll();

    const idx = regalos.length - 1;
    const slot = SLOTS[(idx) % SLOTS.length];
    sparkle(slot.x, slot.y);

    // Confirmación: el regalo quedó guardado y se abrirá el 25
    $('#tag-orn').innerHTML = svgGift(wishWrap, giftId, nombre, 64);
    $('#tag-msg').textContent = isNavidad()
      ? mensaje
      : 'Tu regalo quedó guardado bajo el árbol. Se abrirá el 25 de diciembre. 🎄';
    $('#tag-author').textContent = 'Tu regalo 💛';
    $('#tag-date').textContent = 'empaquetado el ' + fmtDate(giftDate);
    $('#tag-lock').classList.toggle('hidden', isNavidad());
    $('#tag-ai').classList.add('hidden');
    elModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    formFeedback('🎁 Tu mensaje viajó envuelto como regalo.', 'ok');
    elMensaje.value = '';
    elCharLeft.textContent = '500';
  } catch (err) {
    formFeedback('❌ ' + err.message, 'err');
  } finally {
    btn.disabled = false;
    btn.querySelector('.btn-label').textContent = 'Dejar mi regalo bajo el árbol 🎁';
  }
});

function formFeedback(text, cls) {
  const el = $('#form-msg');
  el.textContent = text;
  el.className = 'form-msg ' + (cls || '');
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
    el.textContent = '¡Hoy se abren los regalos!';
  } else {
    const days = Math.ceil((target - now) / 86400000);
    el.textContent = days === 1 ? 'mañana se abren' : 'faltan ' + days + ' días';
  }
}
updateCountdown();
setInterval(updateCountdown, 60000);

/* ── Compartir en redes sociales ───────────── */
function shareUrl() {
  const base = location.origin + location.pathname;
  return ownerName ? base + '?arbol=' + encodeURIComponent(slug) : base;
}

function shareText() {
  const de = ownerName ? ' el árbol de ' + ownerName : ' este árbol de Navidad';
  return '🎄 Decora' + de + ' y déjame un regalo con tu mensaje lindo: se abrirá el 25 de diciembre ✨';
}

function updateShareLinks() {
  const url = encodeURIComponent(shareUrl());
  const txt = encodeURIComponent(shareText());
  $('#sh-wa').href = 'https://wa.me/?text=' + txt + '%20' + url;
  $('#sh-fb').href = 'https://www.facebook.com/sharer/sharer.php?u=' + url + '&quote=' + txt;
  $('#sh-x').href = 'https://twitter.com/intent/tweet?text=' + txt + '&url=' + url;
  $('#sh-tg').href = 'https://t.me/share/url?url=' + url + '&text=' + txt;
  $('#sh-mail').href = 'mailto:?subject=' + encodeURIComponent('🎄 Árbol de Navidad') + '&body=' + txt + '%0A' + url;
}

$('#sh-native').addEventListener('click', async () => {
  const data = { title: '🎄 Árbol de Navidad', text: shareText(), url: shareUrl() };
  if (navigator.share) {
    try { await navigator.share(data); } catch { /* cancelado por el usuario */ }
  } else {
    try { await navigator.clipboard.writeText(data.url); toast('🔗 Enlace copiado'); }
    catch { toast('Enlace: ' + data.url); }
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
    if (err && err.name === 'AbortError') return;
    window.open('og-image.png', '_blank');
    toast('📸 Guarda la imagen, súbela a tu historia y deja el enlace en tu bio');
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

$('#btn-share').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(shareUrl());
    toast('🔗 Enlace copiado: comparte este árbol');
  } catch {
    toast('Enlace: ' + shareUrl());
  }
});

/* ── Inicio ────────────────────────────────── */
$('#foot-year').textContent = new Date().getFullYear();

/* ── Autodestrucción: 25 dic 2026, 12:05 p.m. (Bogotá) ── */
const DESTRUCCION = new Date('2026-12-25T12:05:00-05:00');
function haLlegadoElFinal() { return Date.now() >= DESTRUCCION.getTime(); }

function showDestruccion() {
  try {
    ['mi_arbol', 'mi_arbol_nombre', 'mi_nombre', 'mis_regalos'].forEach((k) => localStorage.removeItem(k));
  } catch { /* nada que borrar */ }
  document.title = 'El árbol se ha despedido 🎄';
  document.body.innerHTML = `
    <div style="min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;background:radial-gradient(1200px 600px at 50% -10%,#1b2a55,#0b1126);color:#f4ecd8;font-family:Georgia,'Times New Roman',serif">
      <div style="font-size:64px;line-height:1">🎄✨</div>
      <h1 style="color:#f4c95d;font-size:2rem;margin:18px 0 10px">El árbol de Navidad se ha despedido</h1>
      <p style="max-width:520px;line-height:1.6;opacity:.85">Como toda la Navidad, este árbol existió solo por un tiempo.<br/>Sus regalos y sus mensajes ya volvieron estrellas.</p>
      <p style="margin-top:18px;color:#f4c95d;font-weight:bold">Gracias por cada regalo. 🎁❤️</p>
      <p style="margin-top:26px;font-size:.8rem;opacity:.5">25 de diciembre de 2026 · 12:05 p.m.</p>
    </div>`;
}

(function init() {
  if (haLlegadoElFinal()) { showDestruccion(); return; }
  const param = new URLSearchParams(location.search).get('arbol');
  if (param) {
    resolveDisplayName(param).then((nombre) => setOwner(nombre, { persist: false }));
  } else {
    const savedSlug = localStorage.getItem('mi_arbol');
    const savedName = localStorage.getItem('mi_arbol_nombre');
    if (savedSlug && savedName) setOwner(savedName, { persist: false });
    else setOwner('', { persist: false });
  }

  refreshAll();
  setInterval(refreshAll, 30000); // nuevos regalos aparecen solos
  setInterval(() => { if (haLlegadoElFinal()) showDestruccion(); }, 30000);
})();
