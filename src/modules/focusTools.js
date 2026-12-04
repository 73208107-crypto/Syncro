/**
 * SYNCRO — Suite de Herramientas Flotantes para Modo Enfoque (Solo Laptops y PCs)
 * Ventanas flotantes múltiples (máx. 3 activas, arrastrables, redimensionables y
 * minimizables al dock) para trabajar dentro de pantalla completa sin disparar
 * falsas alertas del Escudo de Pestaña:
 *   - Google Docs, Sheets (.xlsx) y Slides (enlace + historial + conector Drive Picker)
 *   - Buscador solo de imágenes (Wikimedia Commons nativo + soporte opcional Google CSE)
 *   - Visor local de PDFs e imágenes (Drag & Drop + selector con pausa de gracia)
 */

import { CONFIG } from '../config.js';
import { $, toast } from '../ui/modals.js';
import { T, fsEl, enterFullscreen, grantShieldGrace, clearShieldGrace } from './timer.js';

const RECENTS_KEY = 'syncro_focus_docs_v1';
const MAX_ACTIVE_WINDOWS = 3;
const MAX_RECENTS = 12;

const TOOL_META = {
  docs: { id: 'docs', label: 'Google Docs', short: 'Docs', icon: '📄', badge: 'Documento' },
  sheets: { id: 'sheets', label: 'Google Sheets', short: 'Sheets', icon: '📊', badge: 'Hoja .xlsx' },
  slides: { id: 'slides', label: 'Google Slides', short: 'Slides', icon: '📽️', badge: 'Presentación' },
  images: { id: 'images', label: 'Solo Imágenes', short: 'Imágenes', icon: '🖼️', badge: 'Buscador visual' },
  pdf: { id: 'pdf', label: 'Visor PDF', short: 'PDF', icon: '📑', badge: 'Archivo local' },
};

function isDesktopWorkspaceSupported() {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  const isSmall = window.matchMedia('(max-width: 1024px)').matches;
  const isTouchOnly = window.matchMedia('(pointer: coarse) and (hover: none)').matches;
  return !isSmall && !isTouchOnly;
}

const WORKSPACE_PATTERNS = [
  {
    type: 'docs',
    label: 'Google Docs',
    re: /docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/i,
    edit: (id) => `https://docs.google.com/document/d/${id}/edit?embedded=true`,
    preview: (id) => `https://docs.google.com/document/d/${id}/preview`,
  },
  {
    type: 'sheets',
    label: 'Google Sheets',
    re: /docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/i,
    edit: (id) => `https://docs.google.com/spreadsheets/d/${id}/edit?embedded=true`,
    preview: (id) => `https://docs.google.com/spreadsheets/d/${id}/preview`,
  },
  {
    type: 'slides',
    label: 'Google Slides',
    re: /docs\.google\.com\/presentation\/d\/([a-zA-Z0-9_-]+)/i,
    edit: (id) => `https://docs.google.com/presentation/d/${id}/edit?embedded=true`,
    preview: (id) => `https://docs.google.com/presentation/d/${id}/embed?start=false&loop=false&delayms=3000`,
  },
  {
    type: 'forms',
    label: 'Google Forms',
    re: /docs\.google\.com\/forms\/d\/(e\/[a-zA-Z0-9_-]+|[a-zA-Z0-9_-]+)/i,
    edit: (id) => `https://docs.google.com/forms/d/${id}/viewform?embedded=true`,
    preview: (id) => `https://docs.google.com/forms/d/${id}/viewform?embedded=true`,
  },
];

function createEl(tag, attrs = {}, text = '') {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null) continue;
    if (k === 'class') node.className = v;
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else node.setAttribute(k, v);
  }
  if (text) node.textContent = text;
  return node;
}

export function parseGoogleWorkspaceUrl(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url) return null;
  for (const spec of WORKSPACE_PATTERNS) {
    const match = url.match(spec.re);
    if (match) {
      const id = match[1];
      return {
        id,
        type: spec.type,
        label: spec.label,
        rawUrl: url,
        editUrl: spec.edit(id),
        previewUrl: spec.preview(id),
      };
    }
  }
  return null;
}

function loadJson(key, fallback) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || 'null');
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

// ============ GESTOR DE VENTANAS FLOTANTES ============
const WM = {
  layer: null,
  dock: null,
  windows: new Map(), // id -> { id, el, body, badgeEl, titleEl, minimized, maximized, zOrder, cleanup }
  zCounter: 161,
  focusSeq: 0,
};

function ensureContainers() {
  if (!WM.layer) {
    WM.layer = document.getElementById('focusWorkspaceLayer');
    if (!WM.layer) {
      WM.layer = createEl('div', { id: 'focusWorkspaceLayer', class: 'fw-layer', 'aria-live': 'polite' });
      document.body.appendChild(WM.layer);
    }
  }
  if (!WM.dock) {
    WM.dock = document.getElementById('focusWorkspaceDock');
    if (!WM.dock) {
      WM.dock = createEl('div', { id: 'focusWorkspaceDock', class: 'fw-dock hidden', role: 'toolbar', 'aria-label': 'Ventanas abiertas' });
      document.body.appendChild(WM.dock);
    }
  }
}

function syncLauncherBadges() {
  document.querySelectorAll('[data-focus-tool]').forEach((btn) => {
    const id = btn.dataset.focusTool;
    const win = WM.windows.get(id);
    btn.classList.toggle('active', Boolean(win && !win.minimized));
  });
}

function renderDock() {
  ensureContainers();
  WM.dock.replaceChildren();
  if (WM.windows.size === 0) {
    WM.dock.classList.add('hidden');
    syncLauncherBadges();
    return;
  }
  WM.dock.classList.remove('hidden');
  for (const win of WM.windows.values()) {
    const meta = TOOL_META[win.id];
    const item = createEl('button', {
      type: 'button',
      class: `fw-dock-item ${win.minimized ? 'minimized' : 'active'}`,
      title: win.minimized ? `Restaurar ${meta.label}` : `Traer al frente ${meta.label}`,
    });
    item.append(createEl('span', {}, meta.icon), createEl('span', {}, meta.short));
    item.addEventListener('click', () => {
      if (win.minimized) restoreWindow(win.id);
      else focusWindow(win.id);
    });
    WM.dock.appendChild(item);
  }
  syncLauncherBadges();
}

function focusWindow(id) {
  const win = WM.windows.get(id);
  if (!win) return;
  WM.zCounter += 1;
  WM.focusSeq += 1;
  win.zOrder = WM.focusSeq;
  win.el.style.zIndex = String(WM.zCounter);
  for (const w of WM.windows.values()) {
    w.el.classList.toggle('fw-focused', w.id === id);
  }
}

function enforceActiveLimit(incomingId) {
  const active = Array.from(WM.windows.values()).filter((w) => !w.minimized && w.id !== incomingId);
  if (active.length < MAX_ACTIVE_WINDOWS) return;
  active.sort((a, b) => a.zOrder - b.zOrder);
  const oldest = active[0];
  if (oldest) {
    minimizeWindow(oldest.id);
    toast(`Se minimizó ${TOOL_META[oldest.id].short} al dock (máx. ${MAX_ACTIVE_WINDOWS} ventanas visibles).`);
  }
}

function minimizeWindow(id) {
  const win = WM.windows.get(id);
  if (!win) return;
  win.minimized = true;
  win.el.classList.add('fw-minimized');
  renderDock();
}

function restoreWindow(id) {
  const win = WM.windows.get(id);
  if (!win) return;
  enforceActiveLimit(id);
  win.minimized = false;
  win.el.classList.remove('fw-minimized');
  focusWindow(id);
  renderDock();
}

function closeWindow(id) {
  const win = WM.windows.get(id);
  if (!win) return;
  if (typeof win.cleanup === 'function') win.cleanup();
  win.el.remove();
  WM.windows.delete(id);
  renderDock();
}

function attachDragBehavior(winEl, headerEl) {
  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;

  const setIframePointerEvents = (value) => {
    winEl.querySelectorAll('iframe').forEach((f) => {
      f.style.pointerEvents = value;
    });
  };

  headerEl.addEventListener('mousedown', (e) => {
    if (e.target.closest('button') || winEl.classList.contains('fw-maximized')) return;
    if (window.matchMedia && window.matchMedia('(max-width: 768px)').matches) return;
    dragging = true;
    const rect = winEl.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    winEl.style.right = 'auto';
    winEl.style.left = `${rect.left}px`;
    winEl.style.top = `${rect.top}px`;
    setIframePointerEvents('none');
  });

  const onMove = (e) => {
    if (!dragging) return;
    const maxLeft = Math.max(8, window.innerWidth - 140);
    const maxTop = Math.max(8, window.innerHeight - 64);
    const nextLeft = Math.min(maxLeft, Math.max(8, e.clientX - offsetX));
    const nextTop = Math.min(maxTop, Math.max(8, e.clientY - offsetY));
    winEl.style.left = `${nextLeft}px`;
    winEl.style.top = `${nextTop}px`;
  };

  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    setIframePointerEvents('auto');
  };

  document.addEventListener('mousemove', onMove);
  document.addEventListener('mouseup', onUp);

  return () => {
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
  };
}

function openFloatingWindow(id, buildContent) {
  ensureContainers();
  const existing = WM.windows.get(id);
  if (existing) {
    if (existing.minimized) restoreWindow(id);
    else focusWindow(id);
    return existing;
  }

  enforceActiveLimit(id);

  const meta = TOOL_META[id];
  const openCount = WM.windows.size;
  const winEl = createEl('section', {
    class: 'fw-window',
    role: 'dialog',
    'aria-label': meta.label,
    dataset: { windowId: id },
  });

  // Posicionamiento en cascada dentro del viewport
  const topPx = Math.min(110, 48 + (openCount % 3) * 24);
  const rightPx = 20 + (openCount % 3) * 28;
  winEl.style.top = `${topPx}px`;
  winEl.style.right = `${rightPx}px`;
  if (id === 'images') {
    winEl.style.width = '470px';
  }

  const header = createEl('header', { class: 'fw-header' });
  const titleWrap = createEl('div', { class: 'fw-header-title' });
  const iconSpan = createEl('span', {}, meta.icon);
  const titleEl = createEl('strong', {}, meta.label);
  const badgeEl = createEl('span', { class: 'fw-badge' }, meta.badge);
  titleWrap.append(iconSpan, titleEl, badgeEl);

  const btns = createEl('div', { class: 'fw-header-btns' });
  const minBtn = createEl('button', { type: 'button', class: 'fw-win-btn', title: 'Minimizar al dock', 'aria-label': 'Minimizar' }, '—');
  const maxBtn = createEl('button', { type: 'button', class: 'fw-win-btn', title: 'Maximizar / Restaurar', 'aria-label': 'Maximizar' }, '⛶');
  const closeBtn = createEl('button', { type: 'button', class: 'fw-win-btn close', title: 'Cerrar ventana', 'aria-label': 'Cerrar' }, '✕');
  btns.append(minBtn, maxBtn, closeBtn);
  header.append(titleWrap, btns);

  const body = createEl('div', { class: 'fw-body' });
  winEl.append(header, body);
  WM.layer.appendChild(winEl);

  const detachDrag = attachDragBehavior(winEl, header);
  let extraCleanup = null;
  const winRecord = {
    id,
    el: winEl,
    body,
    titleEl,
    badgeEl,
    minimized: false,
    maximized: false,
    zOrder: 0,
    cleanup: () => {
      detachDrag();
      if (typeof extraCleanup === 'function') extraCleanup();
    },
  };

  winEl.addEventListener('mousedown', () => focusWindow(id));
  minBtn.addEventListener('click', () => minimizeWindow(id));
  maxBtn.addEventListener('click', () => {
    winRecord.maximized = !winRecord.maximized;
    winEl.classList.toggle('fw-maximized', winRecord.maximized);
    maxBtn.textContent = winRecord.maximized ? '🗗' : '⛶';
    focusWindow(id);
  });
  closeBtn.addEventListener('click', () => closeWindow(id));

  WM.windows.set(id, winRecord);
  focusWindow(id);
  renderDock();

  extraCleanup = buildContent(winRecord);
  return winRecord;
}

// ============ 1. GOOGLE DOCS / SHEETS / SLIDES ============
function buildGoogleWorkspaceView(win, defaultToolId) {
  const placeholders = {
    docs: 'Pega enlace de Google Docs (docs.google.com/document/d/...)',
    sheets: 'Pega enlace de Google Sheets (docs.google.com/spreadsheets/d/...)',
    slides: 'Pega enlace de Google Slides (docs.google.com/presentation/d/...)',
  };

  let viewMode = 'edit'; // 'edit' | 'preview'
  let currentParsed = null;

  const toolbar = createEl('div', { class: 'fw-toolbar' });
  const urlInput = createEl('input', {
    type: 'url',
    class: 'fw-input',
    placeholder: placeholders[defaultToolId] || placeholders.docs,
    autocomplete: 'off',
    'aria-label': 'Enlace de Google Workspace',
  });
  const titleInput = createEl('input', {
    type: 'text',
    class: 'fw-input',
    placeholder: 'Nombre corto (opcional)',
    maxlength: '36',
    style: 'max-width:165px',
    'aria-label': 'Nombre del documento',
  });
  const loadBtn = createEl('button', { type: 'button', class: 'btn primary sm' }, 'Cargar');
  toolbar.append(urlInput, titleInput, loadBtn);

  const subbar = createEl('div', { class: 'fw-subbar' });
  const modeTabs = createEl('div', { class: 'fw-mode-tabs', role: 'group', 'aria-label': 'Modo de visualización' });
  const editTab = createEl('button', { type: 'button', class: 'fw-tab-btn active' }, 'Editar');
  const prevTab = createEl('button', { type: 'button', class: 'fw-tab-btn' }, 'Vista previa');
  modeTabs.append(editTab, prevTab);

  const pickerBtn = createEl('button', { type: 'button', class: 'btn ghost sm' }, '📁 Google Drive (Picker)');
  subbar.append(modeTabs, pickerBtn);

  const errorEl = createEl('p', { class: 'fw-error hidden', role: 'alert' });
  const recentsEl = createEl('div', { class: 'fw-recents' });

  const frameWrap = createEl('div', { class: 'fw-frame-wrap fw-empty-dark' });
  const emptyState = createEl('div', { class: 'fw-empty-state' });
  emptyState.append(
    createEl('div', { class: 'fw-empty-ico' }, TOOL_META[defaultToolId].icon),
    createEl('strong', {}, `Abre tu ${TOOL_META[defaultToolId].label} sin salir del enfoque`),
    createEl(
      'p',
      {},
      'Pega el enlace de Docs, Sheets (.xlsx) o Slides arriba. Si ves pantalla de acceso, activa "Cualquier persona con el enlace" o inicia sesión en Google en este navegador.'
    )
  );
  const iframe = createEl('iframe', {
    title: TOOL_META[defaultToolId].label,
    allowfullscreen: 'true',
    referrerpolicy: 'no-referrer-when-downgrade',
  });
  iframe.style.display = 'none';
  frameWrap.append(emptyState, iframe);

  win.body.append(toolbar, subbar, errorEl, recentsEl, frameWrap);

  const renderRecents = () => {
    const items = loadJson(RECENTS_KEY, []);
    recentsEl.replaceChildren();
    if (!items.length) {
      recentsEl.style.display = 'none';
      return;
    }
    recentsEl.style.display = 'flex';
    const label = createEl('span', { class: 'muted', style: 'font-size:11px;white-space:nowrap;' }, 'Recientes:');
    recentsEl.appendChild(label);

    items.slice(0, MAX_RECENTS).forEach((item) => {
      const pill = createEl('span', { class: 'fw-recent-pill' });
      const ico = TOOL_META[item.type]?.icon || '📄';
      const openSpan = createEl('span', {}, `${ico} ${item.title}`);
      openSpan.addEventListener('click', () => {
        urlInput.value = item.rawUrl;
        titleInput.value = item.title;
        loadDocument(item.rawUrl, item.title);
      });
      const delBtn = createEl('button', { type: 'button', class: 'fw-recent-del', title: 'Quitar de recientes', 'aria-label': 'Quitar' }, '✕');
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const next = loadJson(RECENTS_KEY, []).filter((r) => !(r.id === item.id && r.type === item.type));
        saveJson(RECENTS_KEY, next);
        renderRecents();
      });
      pill.append(openSpan, delBtn);
      recentsEl.appendChild(pill);
    });
  };

  const applyIframeUrl = () => {
    if (!currentParsed) return;
    const targetUrl = viewMode === 'preview' ? currentParsed.previewUrl : currentParsed.editUrl;
    iframe.src = targetUrl;
    iframe.style.display = 'block';
    emptyState.style.display = 'none';
    frameWrap.classList.remove('fw-empty-dark');
  };

  const saveRecent = (parsed, customTitle) => {
    const cleanTitle = (customTitle || '').trim() || `${parsed.label} (${parsed.id.slice(0, 6)})`;
    const list = loadJson(RECENTS_KEY, []).filter((r) => !(r.id === parsed.id && r.type === parsed.type));
    list.unshift({
      id: parsed.id,
      type: parsed.type,
      title: cleanTitle,
      rawUrl: parsed.rawUrl,
      updatedAt: Date.now(),
    });
    saveJson(RECENTS_KEY, list.slice(0, MAX_RECENTS));
    renderRecents();
  };

  const loadDocument = (rawUrl, customTitle) => {
    const parsed = parseGoogleWorkspaceUrl(rawUrl);
    if (!parsed) {
      errorEl.textContent = 'Enlace no reconocido. Pega una URL válida de Google Docs, Sheets, Slides o Forms.';
      errorEl.classList.remove('hidden');
      return;
    }
    errorEl.classList.add('hidden');
    currentParsed = parsed;
    win.badgeEl.textContent = parsed.label;
    applyIframeUrl();
    saveRecent(parsed, customTitle);
  };

  loadBtn.addEventListener('click', () => loadDocument(urlInput.value, titleInput.value));
  urlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadDocument(urlInput.value, titleInput.value);
  });

  editTab.addEventListener('click', () => {
    viewMode = 'edit';
    editTab.classList.add('active');
    prevTab.classList.remove('active');
    applyIframeUrl();
  });
  prevTab.addEventListener('click', () => {
    viewMode = 'preview';
    prevTab.classList.add('active');
    editTab.classList.remove('active');
    applyIframeUrl();
  });

  // Conector preparado para Google Drive Picker API
  pickerBtn.addEventListener('click', () => {
    const gw = CONFIG.googleWorkspace || {};
    if (!gw.apiKey || !gw.clientId) {
      toast('Conector listo: agrega GOOGLE_API_KEY y GOOGLE_CLIENT_ID en env-config.js para activar Google Drive Picker.');
      return;
    }
    openGoogleDrivePicker(gw, (pickedUrl, pickedName) => {
      urlInput.value = pickedUrl;
      titleInput.value = pickedName || '';
      loadDocument(pickedUrl, pickedName);
    });
  });

  renderRecents();
  setTimeout(() => urlInput.focus(), 40);
}

function openGoogleDrivePicker(gw, onSelect) {
  if (typeof window.gapi === 'undefined' || typeof window.google?.picker === 'undefined') {
    toast('Cargando SDK de Google Picker… asegúrate de habilitar apis.google.com y OAuth en Google Cloud.');
    return;
  }
  window.gapi.load('picker', () => {
    const picker = new window.google.picker.PickerBuilder()
      .setDeveloperKey(gw.apiKey)
      .setAppId(gw.clientId)
      .addView(window.google.picker.ViewId.DOCS)
      .setCallback((data) => {
        if (data.action === window.google.picker.Action.PICKED && data.docs?.[0]) {
          const doc = data.docs[0];
          onSelect(doc.url, doc.name);
        }
      })
      .build();
    picker.setVisible(true);
  });
}

// ============ 2. BUSCADOR SOLO DE IMÁGENES ============
async function searchWikimediaImages(query) {
  const endpoint =
    'https://commons.wikimedia.org/w/api.php' +
    `?action=query&generator=search&gsrnamespace=6&gsrlimit=24&gsrsearch=${encodeURIComponent(query)}` +
    '&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=480&format=json&origin=*';

  const res = await fetch(endpoint);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const pages = Object.values(data?.query?.pages || {});
  return pages
    .map((p) => {
      const info = p.imageinfo?.[0];
      if (!info) return null;
      const mime = String(info.mime || '').toLowerCase();
      if (!/^image\/(jpeg|png|webp|svg\+xml|gif)$/.test(mime)) return null;
      const rawTitle = String(p.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, '');
      const license = info.extmetadata?.LicenseShortName?.value || 'Wikimedia Commons';
      return {
        title: rawTitle,
        thumb: info.thumburl || info.url,
        fullUrl: info.url,
        license: String(license).replace(/<[^>]*>/g, ''),
      };
    })
    .filter(Boolean);
}

function buildImageSearchView(win) {
  let engine = 'wikimedia'; // 'wikimedia' | 'cse'

  const toolbar = createEl('div', { class: 'fw-toolbar' });
  const queryInput = createEl('input', {
    type: 'search',
    class: 'fw-input',
    placeholder: 'Buscar solo imágenes (ej. célula vegetal, mapa del Perú, diagrama ADN)…',
    autocomplete: 'off',
  });
  const searchBtn = createEl('button', { type: 'submit', class: 'btn primary sm' }, 'Buscar');
  const form = createEl('form', { style: 'display:flex;gap:8px;flex:1;min-width:0;' });
  form.append(queryInput, searchBtn);
  toolbar.appendChild(form);

  const subbar = createEl('div', { class: 'fw-subbar' });
  const modeTabs = createEl('div', { class: 'fw-mode-tabs' });
  const wikiTab = createEl('button', { type: 'button', class: 'fw-tab-btn active' }, 'Wikimedia (Gratis)');
  const cseTab = createEl('button', { type: 'button', class: 'fw-tab-btn' }, 'Google CSE');
  modeTabs.append(wikiTab, cseTab);
  const statusEl = createEl('span', {}, 'Sin web ni redes: solo resultados visuales');
  subbar.append(modeTabs, statusEl);

  const scrollArea = createEl('div', { class: 'fw-img-scroll' });
  const grid = createEl('div', { class: 'fw-img-grid' });
  const emptyHint = createEl('div', { class: 'fw-empty-state', style: 'position:static;min-height:220px;' });
  emptyHint.append(
    createEl('div', { class: 'fw-empty-ico' }, '🖼️'),
    createEl('strong', {}, 'Buscador visual libre de distracciones'),
    createEl('p', {}, 'Escribe un concepto de estudio para ver diagramas, mapas, ilustraciones y fotografías educativas.')
  );

  // Lightbox interno para ampliar y copiar enlace sin abrir pestañas
  const lightbox = createEl('div', { class: 'fw-img-lightbox hidden' });
  const lbStage = createEl('div', { class: 'fw-img-lightbox-stage' });
  const lbImg = createEl('img', { alt: '' });
  lbStage.appendChild(lbImg);
  const lbFoot = createEl('div', { class: 'fw-img-lightbox-foot' });
  const lbTitle = createEl('span', { class: 'muted small', style: 'flex:1;min-width:140px;' });
  const lbBtns = createEl('div', { class: 'row gap' });
  const lbCopyBtn = createEl('button', { type: 'button', class: 'btn secondary sm' }, '📋 Copiar URL');
  const lbCloseBtn = createEl('button', { type: 'button', class: 'btn ghost sm' }, 'Volver a galería');
  lbBtns.append(lbCopyBtn, lbCloseBtn);
  lbFoot.append(lbTitle, lbBtns);
  lightbox.append(lbStage, lbFoot);

  const cseBox = createEl('div', { class: 'fw-empty-state hidden', style: 'position:static;min-height:220px;' });

  scrollArea.append(emptyHint, grid, cseBox, lightbox);
  win.body.append(toolbar, subbar, scrollArea);

  let selectedImage = null;
  lbCloseBtn.addEventListener('click', () => lightbox.classList.add('hidden'));
  lbCopyBtn.addEventListener('click', async () => {
    if (!selectedImage) return;
    try {
      await navigator.clipboard.writeText(selectedImage.fullUrl);
      toast('URL de la imagen copiada. Ya puedes insertarla en Docs o Slides.');
    } catch {
      toast('No se pudo copiar automáticamente al portapapeles.');
    }
  });

  const renderCsePanel = () => {
    const cseId = CONFIG.googleWorkspace?.cseId;
    cseBox.replaceChildren();
    if (!cseId) {
      cseBox.append(
        createEl('div', { class: 'fw-empty-ico' }, '🔎'),
        createEl('strong', {}, 'Google Programmable Search (Solo Imágenes)'),
        createEl(
          'p',
          {},
          'Opcional: crea un buscador en programmablesearchengine.google.com con "Búsqueda de imágenes" activada y agrega GOOGLE_CSE_ID en env-config.js.'
        )
      );
      return;
    }
    const host = createEl('div', { style: 'width:100%;min-height:320px;background:#fff;color:#111;border-radius:10px;padding:10px;overflow:auto;text-align:left;' });
    const gcseDiv = createEl('div', {
      class: 'gcse-search',
      'data-enableImageSearch': 'true',
      'data-disableWebSearch': 'true',
    });
    host.appendChild(gcseDiv);
    cseBox.appendChild(host);

    if (!document.getElementById('syncroGoogleCseScript')) {
      const s = createEl('script', {
        id: 'syncroGoogleCseScript',
        async: 'true',
        src: `https://cse.google.com/cse.js?cx=${encodeURIComponent(cseId)}`,
      });
      document.head.appendChild(s);
    } else if (window.google?.search?.cse?.element) {
      window.google.search.cse.element.go(host);
    }
  };

  wikiTab.addEventListener('click', () => {
    engine = 'wikimedia';
    wikiTab.classList.add('active');
    cseTab.classList.remove('active');
    cseBox.classList.add('hidden');
    form.style.display = 'flex';
    if (grid.children.length) emptyHint.classList.add('hidden');
    else emptyHint.classList.remove('hidden');
  });

  cseTab.addEventListener('click', () => {
    engine = 'cse';
    cseTab.classList.add('active');
    wikiTab.classList.remove('active');
    emptyHint.classList.add('hidden');
    grid.replaceChildren();
    cseBox.classList.remove('hidden');
    renderCsePanel();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (engine !== 'wikimedia') return;
    const q = queryInput.value.trim();
    if (!q) return;

    emptyHint.classList.add('hidden');
    grid.replaceChildren();
    statusEl.textContent = 'Buscando imágenes…';
    searchBtn.disabled = true;

    try {
      const results = await searchWikimediaImages(q);
      if (!results.length) {
        statusEl.textContent = 'Sin resultados para esa búsqueda.';
        emptyHint.classList.remove('hidden');
        return;
      }
      statusEl.textContent = `${results.length} imágenes encontradas`;
      results.forEach((item) => {
        const card = createEl('div', { class: 'fw-img-card', title: `${item.title} (${item.license})` });
        const img = createEl('img', { src: item.thumb, alt: item.title, loading: 'lazy' });
        const meta = createEl('div', { class: 'fw-img-meta' }, item.title);
        card.append(img, meta);
        card.addEventListener('click', () => {
          selectedImage = item;
          lbImg.src = item.fullUrl;
          lbImg.alt = item.title;
          lbTitle.textContent = `${item.title} · ${item.license}`;
          lightbox.classList.remove('hidden');
        });
        grid.appendChild(card);
      });
    } catch {
      statusEl.textContent = 'Error de conexión al buscar imágenes.';
      toast('No se pudo consultar Wikimedia Commons. Revisa tu conexión.');
    } finally {
      searchBtn.disabled = false;
    }
  });

  setTimeout(() => queryInput.focus(), 40);
}

// ============ 3. VISOR DE PDFs Y ARCHIVOS LOCALES ============
function buildPdfViewerView(win) {
  let currentObjectUrl = null;

  const toolbar = createEl('div', { class: 'fw-toolbar' });
  const pickBtn = createEl('button', { type: 'button', class: 'btn primary sm' }, '📂 Elegir PDF / Imagen');
  const fsReturnBtn = createEl('button', { type: 'button', class: 'btn ghost sm hidden' }, '⛶ Volver a pantalla completa');
  const fileNameLabel = createEl('span', { class: 'muted small', style: 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;' }, 'Ningún archivo cargado');
  const fileInput = createEl('input', {
    type: 'file',
    accept: 'application/pdf,.pdf,image/*',
    style: 'display:none',
  });
  toolbar.append(pickBtn, fsReturnBtn, fileNameLabel, fileInput);

  const stage = createEl('div', { class: 'fw-frame-wrap fw-empty-dark' });
  const dropZone = createEl('div', { class: 'fw-pdf-drop' });
  dropZone.append(
    createEl('div', { style: 'font-size:36px;' }, '📑'),
    createEl('strong', {}, 'Arrastra tu PDF o apunte aquí'),
    createEl('p', { class: 'muted small', style: 'margin:0;max-width:360px;' }, 'Arrastrar el archivo mantiene la pantalla completa intacta. También puedes usar el botón superior (el Escudo te dará una pausa de gracia).')
  );
  stage.appendChild(dropZone);
  win.body.append(toolbar, stage, fileInput);

  const syncFsButton = () => {
    fsReturnBtn.classList.toggle('hidden', !T.running || Boolean(fsEl()));
  };

  const loadLocalFile = (file) => {
    if (!file) return;
    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
      currentObjectUrl = null;
    }
    const url = URL.createObjectURL(file);
    currentObjectUrl = url;
    fileNameLabel.textContent = file.name;
    win.badgeEl.textContent = file.type.startsWith('image/') ? 'Imagen local' : 'PDF local';

    stage.replaceChildren();
    stage.classList.remove('fw-empty-dark');
    if (file.type.startsWith('image/')) {
      const img = createEl('img', { src: url, alt: file.name, class: 'fw-pdf-img-view' });
      stage.appendChild(img);
    } else {
      const frame = createEl('iframe', { src: url, title: file.name });
      stage.appendChild(frame);
    }
    syncFsButton();
    if (T.running && !fsEl()) {
      toast('Archivo cargado. Pulsa "Volver a pantalla completa" si deseas modo inmersivo.');
    }
  };

  // Drag & Drop (0 interrupciones al fullscreen)
  ['dragenter', 'dragover'].forEach((ev) => {
    stage.addEventListener(ev, (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
  });
  ['dragleave', 'drop'].forEach((ev) => {
    stage.addEventListener(ev, (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
    });
  });
  stage.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) loadLocalFile(file);
  });

  // Selector de archivos con pausa de gracia en el Escudo de Pestaña
  const endGraceSoon = () => {
    setTimeout(() => {
      clearShieldGrace();
      syncFsButton();
    }, 600);
  };

  pickBtn.addEventListener('click', () => {
    grantShieldGrace(25000);
    window.addEventListener('focus', endGraceSoon, { once: true });
    fileInput.click();
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    loadLocalFile(file);
    endGraceSoon();
  });

  fsReturnBtn.addEventListener('click', () => {
    enterFullscreen();
    fsReturnBtn.classList.add('hidden');
  });

  document.addEventListener('fullscreenchange', syncFsButton);

  return () => {
    document.removeEventListener('fullscreenchange', syncFsButton);
    if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
  };
}

// ============ INICIALIZADOR PRINCIPAL ============
function closeAllWindows() {
  for (const id of Array.from(WM.windows.keys())) {
    closeWindow(id);
  }
}

export function openFocusTool(toolId) {
  if (!isDesktopWorkspaceSupported()) return;
  if (!TOOL_META[toolId]) return;
  if (toolId === 'docs' || toolId === 'sheets' || toolId === 'slides') {
    openFloatingWindow(toolId, (win) => buildGoogleWorkspaceView(win, toolId));
  } else if (toolId === 'images') {
    openFloatingWindow('images', buildImageSearchView);
  } else if (toolId === 'pdf') {
    openFloatingWindow('pdf', buildPdfViewerView);
  }
}

export function initFocusToolsModule() {
  ensureContainers();

  const waffleBtn = $('#ftWaffleBtn');
  const waffleMenu = $('#ftWaffleMenu');

  const syncDeviceSupport = () => {
    if (!isDesktopWorkspaceSupported()) {
      closeAllWindows();
      if (waffleMenu && !waffleMenu.classList.contains('hidden')) {
        waffleMenu.classList.add('hidden');
        waffleBtn?.setAttribute('aria-expanded', 'false');
      }
    }
  };
  window.addEventListener('resize', syncDeviceSupport);
  syncDeviceSupport();

  if (waffleBtn && waffleMenu) {
    waffleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!isDesktopWorkspaceSupported()) return;
      const willOpen = waffleMenu.classList.contains('hidden');
      waffleMenu.classList.toggle('hidden', !willOpen);
      waffleBtn.setAttribute('aria-expanded', String(willOpen));
    });

    document.addEventListener('click', (e) => {
      if (!waffleMenu.classList.contains('hidden') && !e.target.closest('#ftLauncherWrap')) {
        waffleMenu.classList.add('hidden');
        waffleBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  document.querySelectorAll('[data-focus-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const toolId = btn.dataset.focusTool;
      if (waffleMenu && !waffleMenu.classList.contains('hidden')) {
        waffleMenu.classList.add('hidden');
        waffleBtn?.setAttribute('aria-expanded', 'false');
      }
      openFocusTool(toolId);
    });
  });
}
