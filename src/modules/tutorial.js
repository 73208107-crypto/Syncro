/**
 * SYNCRO — Tutorial Guiado Interactivo por Sección (Spotlight paso a paso)
 * Destaca visualmente las partes más importantes únicamente de la sección en la que
 * está el usuario (Hoy, Enfoque, Calendario, Santuario, Mi Progreso o Perfil). Aparece la primera
 * vez que entras a esa sección o al pulsar "❔ Tutorial", y puede desactivarse cuando quieras.
 */

import { $, $$, toast } from '../ui/modals.js';

const SEEN_KEY = 'syncro_tutorial_seen_v2';
const DISABLED_KEY = 'syncro_tutorial_disabled_v1';

const BOT_POSES = {
  wave: { src: './icons/tutorial-bot-wave.png', width: 171, height: 260 },
  point: { src: './icons/tutorial-bot-point.png', width: 196, height: 260 },
  curious: { src: './icons/tutorial-bot-curious.png', width: 165, height: 260 },
  celebrate: { src: './icons/tutorial-bot-celebrate.png', width: 196, height: 260 },
};

function preloadBotPoses() {
  Object.values(BOT_POSES).forEach((p) => {
    const img = new Image();
    img.src = p.src;
  });
}

const SECTION_STEPS = {
  dashboard: [
    {
      selector: '#checkInCard',
      icon: '⚡',
      pose: 'wave',
      title: 'Check-in de energía sin culpa',
      desc: 'Ajusta tu nivel de energía y estado de ánimo cada día. Si hoy estás cansado, SYNCRO adapta tus bloques sin exigirte el 100%.',
    },
    {
      selector: '#view-dashboard .card.missions',
      icon: '✅',
      pose: 'point',
      title: 'Misiones diarias y desglose IA',
      desc: 'Marca avances pequeños, agrega tus tareas o usa "+ Desglosar tarea grande con IA". Cada misión completada suma XP y gotas de riego.',
    },
    {
      selector: '#antiParalysisBtn',
      icon: '⚡',
      pose: 'curious',
      title: 'Desbloqueo Anti-Parálisis 5 min',
      desc: 'Si sientes bloqueo para empezar, pulsa aquí para abrir un bloque breve de 5 minutos sin presión ni perfeccionismo.',
    },
    {
      selector: '#view-dashboard .card.biome-preview',
      icon: '🌱',
      pose: 'celebrate',
      title: 'Vista rápida de tu Santuario',
      desc: 'Aquí ves cómo responde tu ecosistema andino a tu progreso de hoy y puedes entrar directo al Santuario completo.',
    },
  ],
  focus: [
    {
      selector: '#timerCard',
      icon: '⏱️',
      pose: 'wave',
      title: 'Temporizador adaptable',
      desc: 'Inicia un bloque clásico o usa "5 min sin perfección" cuando te cueste arrancar para quitar la presión del reloj.',
    },
    {
      selector: '#view-focus .focus-tools-card',
      icon: '🧰',
      pose: 'point',
      title: 'Espacio de Trabajo en Enfoque',
      desc: 'Abre Docs, Sheets, Slides, buscador de imágenes o visor PDF en ventanas flotantes sin salir de pantalla completa ni disparar alertas del Escudo.',
    },
    {
      selector: '#view-focus .focus-grid .card:nth-child(2)',
      icon: '🛡️',
      pose: 'point',
      title: 'Escudo Web anti-distracciones',
      desc: 'Te envía un recordatorio suave si sales de la pestaña durante tu bloque para ayudarte a volver sin culpa.',
    },
    {
      selector: '#view-focus .card.sound-card',
      icon: '🎧',
      pose: 'curious',
      title: 'Audio bioacústico y alarma',
      desc: 'Activa lluvia, viento o ruido Lo-Fi con volumen independiente y elige el tono de alarma al finalizar tu bloque.',
    },
    {
      selector: ['#mobileChatBtn', '.sbot-fab'],
      icon: '🤖',
      pose: 'celebrate',
      title: 'Asistente Bot para tus tareas y estudios',
      desc: '¿Te trabaste con un tema o ejercicio? Toca el botón del Bot para hacer consultas de tus tareas o estudios sin salir de SYNCRO.',
    },
  ],
  focus_started: [
    {
      selector: ['#mobileChatBtn', '.sbot-fab', '#timerCard'],
      icon: '🤖',
      pose: 'curious',
      title: 'Usa el Bot para consultar tus tareas o estudios',
      desc: 'Mientras corre tu bloque de enfoque, puedes tocar el botón del Bot para resolver dudas de tus tareas o estudios sin cambiar de pestaña ni distraerte.',
    },
  ],
  calendar: [
    {
      selector: '#view-calendar .view-header',
      icon: '✨',
      pose: 'wave',
      title: 'Auto-planificación y exportación',
      desc: 'Usa Auto-planificar para ubicar bloques en tus horas pico o exporta tu semana a Google Calendar o archivo .ics.',
    },
    {
      selector: '#view-calendar .card.cal-card',
      icon: '📅',
      pose: 'point',
      title: 'Agenda visual por energía',
      desc: 'Selecciona una misión de la bandeja y toca la hora en la que quieres trabajarla (en móvil puedes ver Día o Semana).',
    },
    {
      selector: '#view-calendar .card.heat-card',
      icon: '🌿',
      pose: 'celebrate',
      title: 'Jardín de constancia',
      desc: 'Registra tus días activos acumulados para celebrar tu ritmo real sin rachas punitivas.',
    },
  ],
  biome: [
    {
      selector: '#blScene',
      icon: '🏔️',
      pose: 'wave',
      title: 'Tu Santuario Andino vivo',
      desc: 'Toca a tus guardianes (alpaca, vicuña, oso o cóndor) para saludarlos, y pulsa el chip de hora arriba para alternar amanecer, día, atardecer y noche.',
    },
    {
      selector: '#biomeLive .bl-controls',
      icon: '💧',
      pose: 'point',
      title: 'Riego animado y crecimiento',
      desc: 'Usa 20 gotas para regar tu santuario con lluvia animada y sumar Puntos Tierra, o desliza la barra para previsualizar etapas.',
    },
    {
      selector: '#view-biome .biome-metrics',
      icon: '🌺',
      pose: 'curious',
      title: 'Especies y progreso del ecosistema',
      desc: 'Consulta tus gotas disponibles, Puntos Tierra y las 7 especies nativas que vas desbloqueando con tu constancia.',
    },
    {
      selector: '#collectiveFill',
      closestCard: true,
      icon: '🌎',
      pose: 'celebrate',
      title: 'Conservación y Reto Colectivo',
      desc: 'Tus bloques verificados suman al reto colectivo de 150 horas junto a ARBIO Perú, con fichas de flora/fauna y comprobantes transparentes.',
    },
  ],
  biome_progress: [
    {
      selector: '#weeklyChart',
      closestCard: true,
      icon: '📊',
      pose: 'wave',
      title: 'Progreso semanal',
      desc: 'Visualiza tus horas verificadas de enfoque distribuidas de lunes a domingo sin comparaciones ni castigos.',
    },
    {
      selector: '#emotionCard',
      icon: '💜',
      pose: 'curious',
      title: 'Línea de tiempo emocional',
      desc: 'Sigue tu evolución de ánimo y tus notas personales del diario, guardadas con cifrado local AES-256 en tu dispositivo.',
    },
    {
      selector: '#achievementsCard',
      icon: '🏅',
      pose: 'point',
      title: 'Tu historia en SYNCRO',
      desc: 'Desbloquea hitos narrativos por tu constancia real, tu cuidado emocional y el crecimiento de tu santuario.',
    },
    {
      selector: '#progresoSubView .card.wellbeing',
      icon: '🫶',
      pose: 'celebrate',
      title: 'Red de Bienestar confidencial',
      desc: 'Si atraviesas varios días de ánimo bajo, puedes acceder aquí a orientación privada y recursos de apoyo.',
    },
  ],
  profile: [
    {
      selector: '#view-profile .card.profile-hero',
      icon: '👤',
      pose: 'wave',
      title: 'Tu perfil y guardián',
      desc: 'Aquí ves tu nivel actual, tu guardián andino y tus métricas acumuladas de constancia.',
    },
    {
      selector: '#pfTutorials',
      closestCard: true,
      icon: '⚙️',
      pose: 'curious',
      title: 'Preferencias y sensibilidad del Escudo',
      desc: 'Personaliza tu horario pico, la sensibilidad del Escudo Web y activa o desactiva estos tutoriales automáticos cuando quieras.',
    },
    {
      selector: '#view-profile .side-col',
      icon: '🔐',
      pose: 'celebrate',
      title: 'Respaldo y privacidad total',
      desc: 'Exporta o restaura tu progreso en JSON, repite el tutorial o gestiona tu diario y cuenta bajo control LPDP / GDPR.',
    },
  ],
};

let activeView = null;
let activeSteps = [];
let activeIdx = 0;
let highlightedEl = null;
let repositionRaf = null;

function getSeenSections() {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch (_) {
    return new Set();
  }
}

function markSectionSeen(view) {
  try {
    const seen = getSeenSections();
    seen.add(view);
    localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(seen)));
  } catch (_) {}
}

export function isTutorialDisabled() {
  try {
    return localStorage.getItem(DISABLED_KEY) === '1';
  } catch (_) {
    return false;
  }
}

export function setTutorialDisabled(disabled) {
  try {
    localStorage.setItem(DISABLED_KEY, disabled ? '1' : '0');
  } catch (_) {}
  syncTutorialToggleUI();
}

function syncTutorialToggleUI() {
  const cb = $('#pfTutorials');
  if (cb) cb.checked = !isTutorialDisabled();
}

function getActiveView() {
  const view = document.querySelector('.view.active')?.id?.replace('view-', '') || 'dashboard';
  if (view === 'biome') {
    const progTab = $('#subtabProgreso');
    const progView = $('#progresoSubView');
    const inProgress =
      (progTab && progTab.classList.contains('active')) ||
      (progView && !progView.classList.contains('hidden'));
    return inProgress ? 'biome_progress' : 'biome';
  }
  return view;
}

function hasBlockingOverlay() {
  return Boolean(
    document.querySelector('.overlay:not(.hidden)') ||
    document.querySelector('#sbotPanel:not([hidden])')
  );
}

function isTutorialOpen() {
  const card = $('#sectionTutorialCard');
  return Boolean(card && !card.classList.contains('hidden'));
}

function isVisibleEl(el) {
  if (!el) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function resolveTarget(step) {
  if (!step || !step.selector) return null;
  const list = Array.isArray(step.selector) ? step.selector : [step.selector];
  for (const sel of list) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const candidate = step.closestCard ? el.closest('.card') || el : el;
    if (isVisibleEl(candidate)) return candidate;
  }
  return null;
}

function ensureTourElements() {
  let spotlight = $('#secTutSpotlight');
  if (!spotlight) {
    spotlight = document.createElement('div');
    spotlight.id = 'secTutSpotlight';
    spotlight.className = 'sec-tut-spotlight hidden';
    spotlight.setAttribute('aria-hidden', 'true');
    document.body.appendChild(spotlight);
  }

  let card = $('#sectionTutorialCard');
  if (!card) {
    card = document.createElement('aside');
    card.id = 'sectionTutorialCard';
    card.className = 'sec-tut hidden';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Tutorial guiado de la sección actual');
    card.innerHTML = `
      <div class="sec-tut-mascot" id="secTutMascot" data-pose="wave" aria-hidden="true">
        <img id="secTutMascotImg" src="./icons/tutorial-bot-wave.png" alt="" width="171" height="260" decoding="async" />
      </div>
      <div class="sec-tut-top">
        <span class="sec-tut-badge" id="secTutStepBadge">Paso 1 de 3</span>
        <div class="sec-tut-dots" id="secTutDots" aria-hidden="true"></div>
        <button type="button" class="icon-btn sec-tut-close" id="secTutClose" aria-label="Cerrar tutorial" title="Cerrar (Esc)">✕</button>
      </div>
      <div class="sec-tut-body">
        <div class="sec-tut-copy">
          <div class="sec-tut-title-row">
            <span class="sec-tut-ico" id="secTutIcon" aria-hidden="true">💡</span>
            <strong id="secTutTitle">Guía rápida</strong>
          </div>
          <p id="secTutDesc"></p>
        </div>
      </div>
      <div class="sec-tut-actions">
        <button type="button" class="btn ghost sm" id="secTutPrev">← Anterior</button>
        <button type="button" class="btn primary sm" id="secTutNext">Siguiente →</button>
      </div>
      <div class="sec-tut-foot">
        <button type="button" class="sec-tut-link" id="secTutDisable">Desactivar tutoriales automáticos</button>
      </div>
    `;
    document.body.appendChild(card);

    $('#secTutClose')?.addEventListener('click', () => hideSectionTutorial(true));
    $('#secTutPrev')?.addEventListener('click', () => {
      if (activeIdx > 0) {
        activeIdx -= 1;
        renderCurrentStep();
      }
    });
    $('#secTutNext')?.addEventListener('click', () => {
      if (activeIdx < activeSteps.length - 1) {
        activeIdx += 1;
        renderCurrentStep();
      } else {
        hideSectionTutorial(true);
      }
    });
  }

  return { spotlight, card };
}

function updateSpotlightPosition() {
  const spotlight = $('#secTutSpotlight');
  if (!spotlight || spotlight.classList.contains('hidden')) return;
  if (!highlightedEl) {
    spotlight.style.opacity = '0';
    return;
  }
  const rect = highlightedEl.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    spotlight.style.opacity = '0';
    return;
  }
  const pad = 8;
  const top = Math.max(4, rect.top - pad);
  const left = Math.max(4, rect.left - pad);
  const width = Math.max(24, Math.min(window.innerWidth - 4, rect.right + pad) - left);
  const height = Math.max(24, rect.bottom + pad - top);
  spotlight.style.opacity = '1';
  spotlight.style.top = `${top}px`;
  spotlight.style.left = `${left}px`;
  spotlight.style.width = `${width}px`;
  spotlight.style.height = `${height}px`;
}

function scheduleReposition() {
  if (repositionRaf) cancelAnimationFrame(repositionRaf);
  repositionRaf = requestAnimationFrame(updateSpotlightPosition);
}

function renderCurrentStep() {
  const { spotlight, card } = ensureTourElements();
  const step = activeSteps[activeIdx];
  if (!step) {
    hideSectionTutorial(true);
    return;
  }

  if (highlightedEl) highlightedEl.classList.remove('sec-tut-highlight');
  highlightedEl = resolveTarget(step);

  if ($('#secTutStepBadge')) $('#secTutStepBadge').textContent = `Paso ${activeIdx + 1} de ${activeSteps.length}`;
  if ($('#secTutIcon')) $('#secTutIcon').textContent = step.icon;
  if ($('#secTutTitle')) $('#secTutTitle').textContent = step.title;
  if ($('#secTutDesc')) $('#secTutDesc').textContent = step.desc;

  if ($('#secTutDots')) {
    $('#secTutDots').innerHTML = activeSteps
      .map((_, i) => `<span class="${i === activeIdx ? 'active' : ''}"></span>`)
      .join('');
  }

  const mascot = $('#secTutMascot');
  const mascotImg = $('#secTutMascotImg');
  if (mascot) {
    const poseKey = BOT_POSES[step.pose] ? step.pose : 'wave';
    const pose = BOT_POSES[poseKey];
    mascot.dataset.pose = poseKey;
    if (mascotImg) {
      if (mascotImg.getAttribute('src') !== pose.src) {
        mascotImg.setAttribute('src', pose.src);
      }
      mascotImg.setAttribute('width', String(pose.width));
      mascotImg.setAttribute('height', String(pose.height));
    }
    mascot.classList.remove('is-hopping');
    void mascot.offsetWidth;
    mascot.classList.add('is-hopping');
  }

  const prevBtn = $('#secTutPrev');
  const nextBtn = $('#secTutNext');
  if (prevBtn) prevBtn.style.visibility = activeIdx === 0 ? 'hidden' : 'visible';
  if (nextBtn) nextBtn.textContent = activeIdx === activeSteps.length - 1 ? 'Finalizar ✓' : 'Siguiente →';

  const disBtn = $('#secTutDisable');
  if (disBtn) {
    disBtn.textContent = isTutorialDisabled() ? 'Reactivar tutoriales automáticos' : 'Desactivar tutoriales automáticos';
    disBtn.onclick = () => {
      if (isTutorialDisabled()) {
        setTutorialDisabled(false);
        toast('Tutoriales automáticos reactivados.');
        disBtn.textContent = 'Desactivar tutoriales automáticos';
      } else {
        setTutorialDisabled(true);
        hideSectionTutorial(true);
        toast('Tutoriales automáticos desactivados. Puedes abrirlos con ❔ o reactivarlos en Perfil.');
      }
    };
  }

  spotlight.classList.remove('hidden');
  card.classList.remove('hidden');

  if (highlightedEl) {
    highlightedEl.classList.add('sec-tut-highlight');
    highlightedEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    updateSpotlightPosition();
    setTimeout(updateSpotlightPosition, 260);
    setTimeout(updateSpotlightPosition, 520);
    setTimeout(updateSpotlightPosition, 780);
  } else {
    spotlight.style.opacity = '0';
  }
}

export function hideSectionTutorial(markSeen = false) {
  const spotlight = $('#secTutSpotlight');
  const card = $('#sectionTutorialCard');
  if (spotlight) spotlight.classList.add('hidden');
  if (card) card.classList.add('hidden');
  if (highlightedEl) {
    highlightedEl.classList.remove('sec-tut-highlight');
    highlightedEl = null;
  }
  if (markSeen && activeView) {
    markSectionSeen(activeView);
  }
  activeView = null;
  activeSteps = [];
  activeIdx = 0;
}

export function showSectionTutorial(view = null, { manual = false } = {}) {
  const requested = view || getActiveView();
  const target = requested === 'biome' ? getActiveView() : requested;
  const steps = SECTION_STEPS[target];
  if (!steps || !steps.length) return;

  if (!manual) {
    if (isTutorialDisabled()) return;
    if (hasBlockingOverlay()) return;
    if (getSeenSections().has(target)) return;
  }

  // Filtrar solo pasos cuyo elemento exista y sea visible en la sección activa
  const validSteps = steps.filter((s) => resolveTarget(s) !== null);
  if (!validSteps.length) return;

  activeView = target;
  activeSteps = validSteps;
  activeIdx = 0;
  renderCurrentStep();
}

export function initSectionTutorial() {
  preloadBotPoses();
  ensureTourElements();
  syncTutorialToggleUI();

  // Botones manuales de Tutorial (❔) -> inician el tour guiado SOLO de la sección actual
  $$('[data-replay-tour]').forEach((btn) => {
    if (btn.dataset.tutBound) return;
    btn.dataset.tutBound = '1';
    btn.addEventListener('click', () => {
      showSectionTutorial(getActiveView(), { manual: true });
    });
  });

  // Checkbox en Perfil para activar / desactivar tutoriales automáticos
  const cb = $('#pfTutorials');
  if (cb && !cb.dataset.tutBound) {
    cb.dataset.tutBound = '1';
    cb.addEventListener('change', (e) => {
      const enabled = Boolean(e.target.checked);
      setTutorialDisabled(!enabled);
      if (!enabled) hideSectionTutorial(false);
      toast(enabled ? 'Tutoriales guiados automáticos activados.' : 'Tutoriales guiados automáticos desactivados.');
    });
  }

  // Mostrar tutorial del Bot al iniciar una sesión de Modo Enfoque (sin pisar otro tutorial abierto)
  window.addEventListener('syncro:focus-started', () => {
    setTimeout(() => {
      if (isTutorialOpen()) return;
      showSectionTutorial('focus_started', { manual: false });
    }, 320);
  });

  // Cambiar tutorial automáticamente al alternar sub-pestañas en Santuario (Mi Santuario / Mi Progreso)
  window.addEventListener('syncro:biome-subtab', (e) => {
    const key = e.detail?.subtab === 'progress' ? 'biome_progress' : 'biome';
    hideSectionTutorial(true);
    showSectionTutorial(key, { manual: false });
  });

  // Mantener el spotlight alineado al hacer scroll o redimensionar
  window.addEventListener('scroll', scheduleReposition, { passive: true });
  window.addEventListener('scrollend', scheduleReposition, { passive: true });
  window.addEventListener('resize', scheduleReposition);

  // Atajos de teclado (Esc, flechas)
  document.addEventListener('keydown', (e) => {
    const card = $('#sectionTutorialCard');
    if (!card || card.classList.contains('hidden')) return;
    if (e.key === 'Escape') hideSectionTutorial(true);
    else if (e.key === 'ArrowRight' && activeIdx < activeSteps.length - 1) {
      activeIdx += 1;
      renderCurrentStep();
    } else if (e.key === 'ArrowLeft' && activeIdx > 0) {
      activeIdx -= 1;
      renderCurrentStep();
    }
  });
}
