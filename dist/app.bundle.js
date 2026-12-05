/* Auto-generated browser bundle from modular src/ for file:// & universal compatibility */
(() => {
  // src/config.js
  var env = typeof window !== "undefined" && window.SYNCRO_ENV || {};
  var n8nEnv = typeof window !== "undefined" && window.SYNCRO_N8N || {};
  var params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
  var CONFIG = {
    appName: "SYNCRO",
    version: "2.0.0-commercial",
    devMode: params.get("dev") === "1" || Boolean(env.DEV_MODE),
    // Backend BaaS (Supabase: PostgreSQL + Auth + Realtime + Edge Functions)
    supabase: {
      url: env.SUPABASE_URL || "",
      anonKey: env.SUPABASE_ANON_KEY || "",
      enabled: Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY)
    },
    // Endpoints de servidor (nunca exponer claves de API de IA en el cliente)
    endpoints: {
      aiEdgeFunction: env.AI_EDGE_URL || (env.SUPABASE_URL ? `${env.SUPABASE_URL}/functions/v1/syncro-ai` : ""),
      ecoMetrics: env.ECO_METRICS_URL || (env.SUPABASE_URL ? `${env.SUPABASE_URL}/functions/v1/eco-metrics` : ""),
      b2bLeads: env.B2B_LEADS_URL || (env.SUPABASE_URL ? `${env.SUPABASE_URL}/rest/v1/b2b_leads` : "")
    },
    // Bot de n8n (chat de asistencia). Se configura en /n8n-config.js
    n8n: {
      enabled: n8nEnv.ENABLED !== false,
      webhookUrl: n8nEnv.WEBHOOK_URL || env.N8N_WEBHOOK_URL || "",
      authHeaderName: n8nEnv.AUTH_HEADER_NAME || "",
      authHeaderValue: n8nEnv.AUTH_HEADER_VALUE || "",
      showOnLanding: n8nEnv.SHOW_ON_LANDING !== false,
      showOnApp: n8nEnv.SHOW_ON_APP !== false,
      timeoutMs: Number(n8nEnv.TIMEOUT_MS) || 3e4,
      sendContext: n8nEnv.SEND_CONTEXT !== false,
      sendEmail: n8nEnv.SEND_EMAIL === true,
      botName: n8nEnv.BOT_NAME || "Guardián SYNCRO",
      botAvatar: n8nEnv.BOT_AVATAR || "./icons/sbot-avatar.png",
      welcome: n8nEnv.WELCOME || "\xA1Hola! \xBFEn qu\xE9 te puedo ayudar?",
      placeholder: n8nEnv.PLACEHOLDER || "Escribe tu mensaje\u2026",
      quickReplies: Array.isArray(n8nEnv.QUICK_REPLIES) ? n8nEnv.QUICK_REPLIES.slice(0, 4) : []
    },
    // Analítica CRO respetuosa con la privacidad
    analytics: {
      provider: env.ANALYTICS_PROVIDER || "auto",
      // 'posthog' | 'plausible' | 'mixpanel' | 'auto'
      posthogKey: env.POSTHOG_KEY || "",
      plausibleDomain: env.PLAUSIBLE_DOMAIN || "syncro.app"
    },
    // Cuotas de IA por plan (control de costos)
    quotas: {
      freeWeeklyBreakdowns: 3,
      proWeeklyBreakdowns: Infinity
    },
    // Integraciones opcionales para Herramientas Flotantes (Google Drive Picker / CSE)
    googleWorkspace: {
      apiKey: env.GOOGLE_API_KEY || "",
      clientId: env.GOOGLE_CLIENT_ID || "",
      cseId: env.GOOGLE_CSE_ID || ""
    },
    // Directorio dinámico de convenios B2B por dominio institucional
    institutions: {
      "continental.edu.pe": {
        name: "Universidad Continental",
        wellbeingLabel: "Bienestar Universitario UC",
        communityLabel: "Comunidad Continental",
        plan: "b2b"
      }
    }
  };

  // src/services/analyticsService.js
  var FUNNEL_KEY = "syncro_cro_events_v1";
  var MAX_LOCAL_EVENTS = 200;
  function readEvents() {
    try {
      return JSON.parse(localStorage.getItem(FUNNEL_KEY) || "[]");
    } catch {
      return [];
    }
  }
  function storeLocalEvent(eventName, props) {
    try {
      const list = readEvents();
      list.push({
        event: eventName,
        props,
        ts: Date.now(),
        path: typeof location !== "undefined" ? location.pathname : "/"
      });
      if (list.length > MAX_LOCAL_EVENTS) list.splice(0, list.length - MAX_LOCAL_EVENTS);
      localStorage.setItem(FUNNEL_KEY, JSON.stringify(list));
    } catch {
    }
  }
  var analyticsService = {
    /**
     * Registra un evento del embudo CRO:
     * - landing_visit
     * - cta_click
     * - signup_completed
     * - onboarding_completed
     * - first_checkin
     * - first_block_completed
     * - b2b_demo_requested
     * - retention_d7 / retention_d30
     */
    track(eventName, properties = {}) {
      const safeProps = { ...properties, ts_iso: (/* @__PURE__ */ new Date()).toISOString() };
      storeLocalEvent(eventName, safeProps);
      if (typeof window === "undefined") return;
      try {
        if (window.posthog && typeof window.posthog.capture === "function") {
          window.posthog.capture(eventName, safeProps);
        }
        if (typeof window.plausible === "function") {
          window.plausible(eventName, { props: safeProps });
        }
        if (window.mixpanel && typeof window.mixpanel.track === "function") {
          window.mixpanel.track(eventName, safeProps);
        }
      } catch {
      }
    },
    /**
     * Registra un evento de hito único (ej. first_checkin, first_block_completed).
     */
    trackOnce(eventName, properties = {}) {
      const flagKey = `syncro_once_${eventName}`;
      try {
        if (localStorage.getItem(flagKey)) return;
        localStorage.setItem(flagKey, String(Date.now()));
      } catch {
      }
      this.track(eventName, properties);
    },
    /**
     * Evalúa hitos de retención D7 y D30 a partir de la fecha de registro.
     */
    checkRetention(createdAt) {
      if (!createdAt) return;
      const days = Math.floor((Date.now() - createdAt) / 864e5);
      if (days >= 7) this.trackOnce("retention_d7", { days_since_signup: days });
      if (days >= 30) this.trackOnce("retention_d30", { days_since_signup: days });
    },
    getLocalFunnelLog() {
      return readEvents();
    }
  };

  // src/services/authService.js
  /**
   * SYNCRO — Servicio de Autenticación
   * Conectado a Supabase Auth (JWT + refresh token + Google OAuth + recuperación por correo)
   * con respaldo local cifrado (SHA-256) cuando no hay backend configurado.
   */



  const USERS_KEY = 'syncro_users';
  const SESSION_KEY = 'syncro_session';
  const STATE_KEY = 'syncro_state_v3';

  const readJSON = (k, fb) => {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? fb;
    } catch {
      return fb;
    }
  };

  const writeJSON = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  };

  async function hashPassword(text) {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('syncro::' + text));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      const bytes = new TextEncoder().encode('syncro::' + text);
      return 'plain::' + btoa(String.fromCharCode(...bytes));
    }
  }

  function deriveUserIdentity(email, existingUsers = []) {
    const local = email.split('@')[0] || 'usuario';
    const name =
      local
        .replace(/[._\d]+/g, ' ')
        .trim()
        .replace(/\b\w/g, (c) => c.toUpperCase()) || 'Usuario';
    const base = local.replace(/[^a-z0-9._]/gi, '').slice(0, 16) || 'usuario';
    let username = base;
    let n = 1;
    while (existingUsers.some((u) => (u.username || '').toLowerCase() === username.toLowerCase())) {
      username = base + ++n;
    }
    return { name, username };
  }

  function resolveInstitutionFromEmail(email = '') {
    const domain = String(email).split('@')[1]?.toLowerCase() || '';
    return CONFIG.institutions[domain] || null;
  }

  const authService = {
    getSession() {
      return readJSON(SESSION_KEY, null);
    },

    ensureGuestSession() {
      const ses = this.getSession();
      if (ses) return ses;
      const guest = {
        mode: 'guest',
        name: 'Invitado',
        id: 'guest_' + Date.now().toString(36),
        plan: 'free',
        since: Date.now(),
      };
      writeJSON(SESSION_KEY, guest);
      return guest;
    },

    getUsers() {
      return readJSON(USERS_KEY, []);
    },

    async signUpWithEmail({ email, password, diagnostic = null }) {
      const cleanEmail = email.trim().toLowerCase();

      // Ruta BaaS real (Supabase Auth)
      if (CONFIG.supabase.enabled) {
        const res = await fetch(`${CONFIG.supabase.url}/auth/v1/signup`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: CONFIG.supabase.anonKey,
          },
          body: JSON.stringify({
            email: cleanEmail,
            password,
            data: { diagnostic },
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.msg || data.error_description || data.message || 'No se pudo crear la cuenta.');
        const { name, username } = deriveUserIdentity(cleanEmail);
        const userObj = data.user || data;
        const sessionObj = {
          id: userObj?.id || 'u' + Date.now().toString(36),
          name: userObj?.user_metadata?.name || name,
          username,
          email: cleanEmail,
          provider: 'email',
          plan: resolveInstitutionFromEmail(cleanEmail)?.plan || 'free',
          accessToken: data.access_token || null,
          refreshToken: data.refresh_token || null,
          expiresAt: data.expires_in ? Date.now() + Number(data.expires_in) * 1000 : null,
          since: Date.now(),
        };
        this._persistSession(sessionObj, { fresh: true, diagnostic });
        analyticsService.track('signup_completed', { provider: 'email', backend: 'supabase' });
        return sessionObj;
      }

      // Respaldo local (sin backend configurado)
      const users = this.getUsers();
      if (users.some((u) => u.email === cleanEmail)) {
        throw new Error('Ese correo ya tiene cuenta. Inicia sesión.');
      }
      const { name, username } = deriveUserIdentity(cleanEmail, users);
      const user = {
        id: 'u' + Date.now().toString(36),
        name,
        username,
        email: cleanEmail,
        passHash: await hashPassword(password),
        provider: 'email',
        plan: resolveInstitutionFromEmail(cleanEmail)?.plan || 'free',
        createdAt: Date.now(),
      };
      users.push(user);
      if (!writeJSON(USERS_KEY, users)) {
        throw new Error('No pudimos guardar tu cuenta: el navegador bloquea el almacenamiento.');
      }
      const sessionObj = {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        provider: 'email',
        plan: user.plan,
        since: Date.now(),
      };
      this._persistSession(sessionObj, { fresh: true, diagnostic });
      analyticsService.track('signup_completed', { provider: 'email', backend: 'local' });
      return sessionObj;
    },

    async signInWithEmail({ identifier, password }) {
      const id = identifier.trim().toLowerCase();

      if (CONFIG.supabase.enabled) {
        const res = await fetch(`${CONFIG.supabase.url}/auth/v1/token?grant_type=password`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: CONFIG.supabase.anonKey,
          },
          body: JSON.stringify({ email: id, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error_description || data.msg || 'Correo o contraseña incorrectos.');
        const { name, username } = deriveUserIdentity(id);
        const sessionObj = {
          id: data.user?.id || 'u' + Date.now().toString(36),
          name: data.user?.user_metadata?.name || name,
          username,
          email: id,
          provider: 'email',
          plan: resolveInstitutionFromEmail(id)?.plan || 'free',
          accessToken: data.access_token || null,
          refreshToken: data.refresh_token || null,
          expiresAt: data.expires_in ? Date.now() + Number(data.expires_in) * 1000 : null,
          since: Date.now(),
        };
        this._persistSession(sessionObj, { fresh: false });
        return sessionObj;
      }

      const user = this.getUsers().find((u) => (u.email === id || (u.username || '').toLowerCase() === id) && u.passHash);
      const ok = user && user.passHash === (await hashPassword(password));
      if (!ok) {
        throw new Error('Usuario o contraseña incorrectos. Revisa los datos o crea una cuenta.');
      }
      const sessionObj = {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        provider: user.provider || 'email',
        plan: user.plan || resolveInstitutionFromEmail(user.email)?.plan || 'free',
        since: Date.now(),
      };
      this._persistSession(sessionObj, { fresh: false });
      return sessionObj;
    },

    /**
     * Renueva silenciosamente el JWT de Supabase antes de expirar.
     */
    async refreshSessionIfNeeded() {
      if (!CONFIG.supabase.enabled) return this.getSession();
      const ses = this.getSession();
      if (!ses || ses.mode === 'guest' || !ses.refreshToken) return ses;
      if (ses.accessToken && ses.expiresAt && Date.now() < ses.expiresAt - 5 * 60 * 1000) {
        return ses;
      }
      try {
        const res = await fetch(`${CONFIG.supabase.url}/auth/v1/token?grant_type=refresh_token`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: CONFIG.supabase.anonKey,
          },
          body: JSON.stringify({ refresh_token: ses.refreshToken }),
        });
        if (!res.ok) return ses;
        const data = await res.json();
        if (data.access_token) {
          const updated = {
            ...ses,
            accessToken: data.access_token,
            refreshToken: data.refresh_token || ses.refreshToken,
            expiresAt: data.expires_in ? Date.now() + Number(data.expires_in) * 1000 : ses.expiresAt,
          };
          writeJSON(SESSION_KEY, updated);
          return updated;
        }
      } catch {
        // mantener sesión actual offline
      }
      return ses;
    },

    /**
     * Procesa el hash #access_token=... devuelto por Supabase tras Google OAuth.
     */
    async handleOAuthCallback() {
      if (!CONFIG.supabase.enabled || typeof window === 'undefined') return null;
      const rawHash = window.location.hash || '';
      if (!rawHash.includes('access_token=')) return null;
      try {
        const params = new URLSearchParams(rawHash.replace(/^#/, ''));
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');
        const expiresIn = Number(params.get('expires_in') || 3600);
        if (!accessToken) return null;

        const res = await fetch(`${CONFIG.supabase.url}/auth/v1/user`, {
          headers: {
            apikey: CONFIG.supabase.anonKey,
            Authorization: `Bearer ${accessToken}`,
          },
        });
        if (!res.ok) return null;
        const user = await res.json();
        const email = (user.email || '').toLowerCase();
        const { name, username } = deriveUserIdentity(email || 'usuario');
        const sessionObj = {
          id: user.id,
          name: user.user_metadata?.full_name || user.user_metadata?.name || name,
          username,
          email,
          provider: user.app_metadata?.provider || 'google',
          plan: resolveInstitutionFromEmail(email)?.plan || 'free',
          accessToken,
          refreshToken: refreshToken || null,
          expiresAt: Date.now() + expiresIn * 1000,
          since: Date.now(),
        };
        this._persistSession(sessionObj, { fresh: false });
        try {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        } catch {
          // ignore
        }
        return sessionObj;
      } catch {
        return null;
      }
    },

    /**
     * Inicia Google OAuth real vía Supabase cuando está configurado.
     */
    signInWithGoogle() {
      if (CONFIG.supabase.enabled) {
        const redirectTo = encodeURIComponent(new URL('app.html', window.location.href).toString());
        window.location.href = `${CONFIG.supabase.url}/auth/v1/authorize?provider=google&redirect_to=${redirectTo}`;
        return { redirected: true };
      }
      return { redirected: false, needsEmailFallback: true };
    },

    async requestPasswordReset(email) {
      const cleanEmail = email.trim().toLowerCase();
      if (CONFIG.supabase.enabled) {
        const res = await fetch(`${CONFIG.supabase.url}/auth/v1/recover`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: CONFIG.supabase.anonKey,
          },
          body: JSON.stringify({ email: cleanEmail }),
        });
        if (!res.ok) throw new Error('No pudimos enviar el enlace de recuperación.');
        return true;
      }
      return true;
    },

    signOut() {
      try {
        localStorage.removeItem(SESSION_KEY);
      } catch {
        // ignore
      }
    },

    deleteLocalAccount() {
      const ses = this.getSession();
      try {
        if (ses?.email) {
          const filtered = this.getUsers().filter((u) => u.email !== ses.email);
          writeJSON(USERS_KEY, filtered);
        }
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(STATE_KEY);
      } catch {
        // ignore
      }
    },

    _persistSession(sessionObj, { fresh = false, diagnostic = null } = {}) {
      try {
        const st = readJSON(STATE_KEY, null);
        if (fresh || (st && st.accountEmail && st.accountEmail !== sessionObj.email)) {
          localStorage.removeItem(STATE_KEY);
        }
        if (diagnostic) {
          const next = readJSON(STATE_KEY, null) || {};
          next.profile = next.profile || {};
          next.profile.trigger = diagnostic.trigger;
          next.profile.role = diagnostic.role;
          next.profile.schedule = diagnostic.schedule;
          next.profile.seed = next.profile.seed || 'cantuta';
          next.profile.guardian = next.profile.guardian || 'alpaca';
          writeJSON(STATE_KEY, next);
        }
      } catch {
        // ignore
      }
      writeJSON(SESSION_KEY, sessionObj);
    },
  };

  // src/services/dbService.js
  /**
   * SYNCRO — Servicio de Persistencia en la Nube (Supabase PostgreSQL + RLS)
   * Sincronización bidireccional (subida + descarga entre dispositivos) de progreso,
   * sesiones de enfoque, check-ins emocionales y leads B2B.
   * Compatible con claves Publishable (sb_publishable_...) y Legacy anon.
   */



  const B2B_LOCAL_KEY = 'syncro_b2b_leads_v1';

  function authHeaders(ses = authService.getSession()) {
    const headers = {
      'Content-Type': 'application/json',
      apikey: CONFIG.supabase.anonKey,
    };
    // Solo enviar Authorization: Bearer cuando hay un JWT real de usuario autenticado
    if (ses?.accessToken) {
      headers.Authorization = `Bearer ${ses.accessToken}`;
    }
    return headers;
  }

  const dbService = {
    loadLocalState() {
      try {
        return JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
      } catch {
        return null;
      }
    },

    saveLocalState(state) {
      try {
        localStorage.setItem(STATE_KEY, JSON.stringify(state));
        return true;
      } catch {
        return false;
      }
    },

    /**
     * Descarga el progreso guardado en Supabase para el usuario autenticado.
     */
    async loadStateFromCloud() {
      if (!CONFIG.supabase.enabled) return { ok: false, mode: 'local' };
      const ses = await authService.refreshSessionIfNeeded();
      if (!ses || ses.mode === 'guest' || !ses.accessToken) return { ok: false, mode: 'guest' };

      try {
        const url = `${CONFIG.supabase.url}/rest/v1/biome_progress?user_id=eq.${encodeURIComponent(ses.id)}&select=drops,earth_points,streak,total_minutes,state_json,updated_at&limit=1`;
        const res = await fetch(url, {
          method: 'GET',
          headers: authHeaders(ses),
        });
        if (!res.ok) return { ok: false, mode: 'error', status: res.status };
        const rows = await res.json();
        const row = Array.isArray(rows) ? rows[0] : null;
        if (!row) return { ok: true, empty: true, mode: 'cloud' };

        const cloudState = row.state_json && typeof row.state_json === 'object' ? row.state_json : null;
        const updatedMs = row.updated_at ? Date.parse(row.updated_at) : 0;
        return {
          ok: true,
          empty: false,
          mode: 'cloud',
          updatedAt: updatedMs || cloudState?.updatedAt || 0,
          state: cloudState,
          summary: {
            drops: row.drops,
            earth: row.earth_points,
            streak: row.streak,
            minutes: row.total_minutes,
          },
        };
      } catch {
        return { ok: false, mode: 'offline' };
      }
    },

    /**
     * Sincroniza el progreso completo (bioma, misiones, calendario, perfil) con Supabase.
     */
    async syncStateToCloud(state) {
      if (!CONFIG.supabase.enabled) return { synced: false, mode: 'local' };
      const ses = await authService.refreshSessionIfNeeded();
      if (!ses || ses.mode === 'guest' || !ses.accessToken) return { synced: false, mode: 'guest' };

      try {
        const snapshot = { ...state, updatedAt: state.updatedAt || Date.now() };
        const res = await fetch(`${CONFIG.supabase.url}/rest/v1/biome_progress?on_conflict=user_id`, {
          method: 'POST',
          headers: { ...authHeaders(ses), Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({
            user_id: ses.id,
            drops: state.biome?.drops || 0,
            earth_points: state.biome?.earth || 0,
            streak: state.user?.streak || 0,
            total_minutes: state.stats?.minutes || 0,
            state_json: snapshot,
            updated_at: new Date().toISOString(),
          }),
        });
        return { synced: res.ok, mode: res.ok ? 'cloud' : 'error', status: res.status };
      } catch {
        return { synced: false, mode: 'offline' };
      }
    },

    async logFocusSession({ durationMinutes, mode, missionId = null }) {
      if (!CONFIG.supabase.enabled) return;
      const ses = await authService.refreshSessionIfNeeded();
      if (!ses || ses.mode === 'guest' || !ses.accessToken) return;
      try {
        await fetch(`${CONFIG.supabase.url}/rest/v1/focus_sessions`, {
          method: 'POST',
          headers: { ...authHeaders(ses), Prefer: 'return=minimal' },
          body: JSON.stringify({
            user_id: ses.id,
            duration_minutes: Math.max(1, Math.round(Number(durationMinutes) || 1)),
            mode: mode || 'classic',
            mission_id: missionId,
            completed_at: new Date().toISOString(),
          }),
        });
      } catch {
        // silent fallback
      }
    },

    async logMood({ energy, mood, loggedDate = null }) {
      if (!CONFIG.supabase.enabled) return;
      const ses = await authService.refreshSessionIfNeeded();
      if (!ses || ses.mode === 'guest' || !ses.accessToken) return;
      try {
        const clampedEnergy = Math.min(10, Math.max(1, Math.round(Number(energy) || 5)));
        await fetch(`${CONFIG.supabase.url}/rest/v1/mood_logs`, {
          method: 'POST',
          headers: { ...authHeaders(ses), Prefer: 'return=minimal' },
          body: JSON.stringify({
            user_id: ses.id,
            energy: clampedEnergy,
            mood: String(mood || 'tranquilo'),
            ...(loggedDate ? { logged_date: loggedDate } : {}),
          }),
        });
      } catch {
        // silent fallback
      }
    },

    async submitB2BLead({ organization, contactName, email, role, size, message }) {
      const payload = {
        organization: organization.trim(),
        contact_name: contactName.trim(),
        email: email.trim().toLowerCase(),
        role: role.trim(),
        team_size: size,
        message: message.trim(),
        created_at: new Date().toISOString(),
      };

      if (CONFIG.supabase.enabled && CONFIG.endpoints.b2bLeads) {
        try {
          const res = await fetch(CONFIG.endpoints.b2bLeads, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              apikey: CONFIG.supabase.anonKey,
              Prefer: 'return=minimal',
            },
            body: JSON.stringify(payload),
          });
          if (res.ok) return { ok: true, mode: 'cloud' };
        } catch {
          // fallback local
        }
      }

      // Respaldo local para pruebas / entorno estático
      try {
        const list = JSON.parse(localStorage.getItem(B2B_LOCAL_KEY) || '[]');
        list.push(payload);
        localStorage.setItem(B2B_LOCAL_KEY, JSON.stringify(list));
      } catch {
        // ignore
      }
      return { ok: true, mode: 'local' };
    },

    async deleteAccountData() {
      if (CONFIG.supabase.enabled) {
        const ses = await authService.refreshSessionIfNeeded();
        if (ses?.accessToken) {
          try {
            await fetch(`${CONFIG.supabase.url}/functions/v1/delete-account`, {
              method: 'POST',
              headers: authHeaders(ses),
            });
          } catch {
            // continuar borrado local
          }
        }
      }
    },
  };

  // src/core/state.js
  /**
   * SYNCRO — Estado Reactivo Centralizado y Catálogo de Dominio
   * Consolida el estado de usuario, perfil, misiones, calendario, bioma,
   * logros y sincronización local/remota a través de dbService.
   */




  const SEEDS = {
    cantuta: { name: 'Cantuta', stages: ['🌱', '🌿', '🌷', '🌺'] },
    'queñual': { name: 'Queñual', stages: ['🌱', '🌿', '🌲', '🌳'] },
    chachacoma: { name: 'Chachacoma', stages: ['🌱', '🌿', '🍀', '🪴'] },
  };

  const GUARDIANS = { alpaca: '🦙', vicuna: '🦌', condor: '🦅', oso: '🐻' };
  const GUARDIAN_NAMES = {
    alpaca: 'Alpaca',
    vicuna: 'Vicuña',
    condor: 'Cóndor andino',
    oso: 'Oso de anteojos',
  };
  const GUARDIAN_LOCK = { vicuna: 'blocks_3', condor: 'streak_7', oso: 'species_4' };

  const ACHIEVEMENTS = [
    { id: 'first_block', icon: '🌱', name: 'Primera semilla', desc: 'Completaste tu primer bloque de enfoque.' },
    { id: 'first_checkin', icon: '🌤', name: 'Te escuchaste', desc: 'Hiciste tu primer check-in emocional.' },
    { id: 'no_perf', icon: '✨', name: 'Avance sin perfección', desc: 'Empezaste con 5 minutos sin exigirte el 100%.' },
    { id: 'blocks_3', icon: '🦌', name: 'Vicuña curiosa', desc: 'Completaste 3 bloques. Desbloqueas al guardián Vicuña.' },
    { id: 'journal_1', icon: '🔒', name: 'Soltaste la mente', desc: 'Escribiste tu primera nota en el diario cifrado.' },
    { id: 'streak_3', icon: '🌈', name: 'Arcoíris andino', desc: 'Mantuviste tu constancia 3 días seguidos.' },
    { id: 'streak_7', icon: '🦅', name: 'Vuelo del cóndor', desc: '7 días de constancia. Desbloqueas al guardián Cóndor.' },
    { id: 'species_4', icon: '🐻', name: 'Santuario diverso', desc: 'Desbloqueaste 4 especies nativas y al Oso de Anteojos.' },
    { id: 'water_3', icon: '💧', name: 'Manos que riegan', desc: 'Regaste tu santuario 3 veces con tus gotas.' },
  ];

  const BASE_MISSIONS = [
    { id: 'm1', base: true, title: 'Hacer tu check-in emocional del día', xp: 20, drops: 5, target: 1, progress: 0, done: false },
    { id: 'm2', base: true, title: 'Completar 1 bloque de enfoque sin culpa', xp: 35, drops: 10, target: 1, progress: 0, done: false },
    { id: 'm3', base: true, title: 'Regar tu santuario o planificar 1 bloque', xp: 25, drops: 5, target: 1, progress: 0, done: false },
  ];

  function defaultState() {
    return {
      accountEmail: null,
      user: { name: '', xp: 0, level: 1, streak: 0, shields: 2, onboarded: false, toured: false, lastActive: null },
      profile: {
        role: null,
        ageRange: '',
        institution: '',
        goal: '',
        trigger: null,
        schedule: null,
        blockPref: 'classic',
        seed: 'cantuta',
        guardian: 'alpaca',
        bienestarConsent: false,
        journalAiOptIn: false,
        reminder: true,
        notifications: false,
        mouseleaveSensitivity: 'normal', // 'off' | 'normal' | 'strict'
      },
      checkIn: { energy: 5, mood: null, lowEnergy: false, date: null },
      missions: BASE_MISSIONS.map((m) => ({ ...m })),
      plan: { est: 10, real: 6, task: '', days: 10, steps: [] },
      focus: {
        mode: 'classic',
        shield: true,
        autoFs: true,
        soundOn: false,
        sound: 'rain',
        soundVolume: 70,
        alarmTone: 'chime',
        alarmVolume: 80,
        alarmMuted: false,
        activeMission: null,
      },
      biome: { drops: 0, earth: 0, collectiveHours: 0, waters: 0 },
      calendar: { slots: [], weekOffset: 0 },
      daily: { date: null, distractions: 0, blocks: 0 },
      stats: { blocks: 0, minutes: 0, totalMinutes: 0, dropsEarned: 0, noPerfBlocks: 0, checkIns: 0 },
      history: {},
      weekly: [0, 0, 0, 0, 0, 0, 0],
      moodLogs: [],
      achievements: {},
      ui: { sidebarCollapsed: false },
    };
  }

  function keyOf(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function dayIdx(d = new Date()) {
    return (d.getDay() + 6) % 7;
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function deepMerge(base, patch) {
    if (!patch || typeof patch !== 'object') return base;
    const out = Array.isArray(base) ? [...base] : { ...base };
    for (const [k, v] of Object.entries(patch)) {
      if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
        out[k] = deepMerge(base[k], v);
      } else if (v !== undefined) {
        out[k] = v;
      }
    }
    return out;
  }

  const listeners = new Set();

  let state = loadInitialState();

  function loadInitialState() {
    const saved = dbService.loadLocalState();
    const merged = deepMerge(defaultState(), saved || {});
    const ses = authService.ensureGuestSession();

    if (ses?.email && !merged.accountEmail) {
      merged.accountEmail = ses.email;
    }
    if (ses?.name && ses.mode !== 'guest' && !merged.user.name) {
      merged.user.name = ses.name;
    }

    // Limpiar contadores diarios si cambió la fecha
    const today = keyOf();
    if (merged.daily.date !== today) {
      merged.daily = { date: today, distractions: 0, blocks: 0 };
    }
    return merged;
  }

  function replaceState(next) {
    state = deepMerge(defaultState(), next);
    saveState();
    return state;
  }

  function replaceStateSilent(next) {
    state = deepMerge(defaultState(), next);
    dbService.saveLocalState(state);
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch {
        // ignore
      }
    });
    return state;
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  let cloudSyncTimer = null;
  function saveState() {
    state.updatedAt = Date.now();
    dbService.saveLocalState(state);
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch {
        // ignore
      }
    });
    clearTimeout(cloudSyncTimer);
    cloudSyncTimer = setTimeout(() => {
      dbService.syncStateToCloud(state);
    }, 1500);
  }

  function seed() {
    return SEEDS[state.profile.seed] || SEEDS.cantuta;
  }

  function guardian() {
    return GUARDIANS[state.profile.guardian] || '🦙';
  }

  function achUnlocked(id) {
    return Boolean(state.achievements[id]);
  }

  function guardianLocked(key) {
    const req = GUARDIAN_LOCK[key];
    return req ? !achUnlocked(req) : false;
  }

  function levelTitle(lvl) {
    if (lvl < 3) return 'Iniciando';
    if (lvl < 6) return 'Constante';
    if (lvl < 10) return 'Guardián del Enfoque';
    return 'Protector Andino';
  }

  function addXP(amount) {
    let ups = 0;
    state.user.xp += amount;
    while (state.user.xp >= 300) {
      state.user.xp -= 300;
      state.user.level += 1;
      ups += 1;
    }
    return ups;
  }

  function addDrops(amount) {
    state.biome.drops += amount;
    state.stats.dropsEarned += amount;
  }

  function markActive() {
    const today = keyOf();
    state.history[today] = (state.history[today] || 0) + 1;
    if (state.user.lastActive === today) return;
    const yesterday = keyOf(new Date(Date.now() - 86400000));
    if (state.user.lastActive === yesterday) {
      state.user.streak += 1;
    } else if (!state.user.lastActive) {
      state.user.streak = 1;
    } else if (state.user.shields > 0) {
      state.user.shields -= 1;
      state.user.streak += 1;
    } else {
      state.user.streak = 1;
    }
    state.user.lastActive = today;
  }

  function bestStreak() {
    const dates = Object.keys(state.history || {}).sort();
    if (!dates.length) return state.user.streak || 0;
    let best = 1;
    let cur = 1;
    for (let i = 1; i < dates.length; i++) {
      const prev = new Date(dates[i - 1] + 'T12:00:00');
      const curr = new Date(dates[i] + 'T12:00:00');
      const diff = Math.round((curr - prev) / 86400000);
      if (diff === 1) {
        cur += 1;
        if (cur > best) best = cur;
      } else if (diff > 1) {
        cur = 1;
      }
    }
    return Math.max(best, state.user.streak || 0);
  }

  /**
   * Resuelve dinámicamente el nombre de red de bienestar / convenio B2B
   * a partir del correo institucional o institución declarada en el perfil.
   */
  function resolveActiveInstitution() {
    const ses = authService.getSession();
    const byEmail = resolveInstitutionFromEmail(ses?.email || '');
    if (byEmail) return byEmail;

    const customInst = (state.profile.institution || '').trim();
    if (customInst) {
      return {
        name: customInst,
        wellbeingLabel: `Red de Bienestar · ${customInst}`,
        communityLabel: `Comunidad · ${customInst}`,
        plan: ses?.plan || 'free',
      };
    }
    return {
      name: null,
      wellbeingLabel: 'Red de Bienestar',
      communityLabel: 'Comunidad',
      plan: ses?.plan || 'free',
    };
  }

  function isDevMode() {
    return CONFIG.devMode;
  }

  // src/services/aiService.js
  var QUOTA_KEY = "syncro_ai_quota_v1";
  var FALLBACK_NOPERF_REPLIES = [
    [/código|program|bug|error|fallar|funcionar/i, "El c\xF3digo nunca sale limpio a la primera. Escribe una versi\xF3n que apenas compile; despu\xE9s la mejoras."],
    [/tesis|informe|ensayo|redact|escribir|página/i, "La p\xE1gina en blanco intimida porque quieres escribir el borrador final. Escribe 5 l\xEDneas malas solo para romper el hielo."],
    [/examen|parcial|nota|aprobar|jalar|estudiar/i, "No tienes que dominar todo hoy. Elige un solo tema y rep\xE1salo durante 15 minutos."],
    [/cansad|agotad|sueño|no puedo|abrum|ansie|estrés/i, "Cuando el cerebro est\xE1 saturado, exigirle el 100% empeora el bloqueo. Hoy cuenta avanzar un 10% y descansar."],
    [/tiempo|tarde|mañana|plazo|entrega/i, "La culpa por no haber empezado antes consume la energ\xEDa de hoy. Arranca con un bloque de 5 minutos ahora."]
  ];
  var FALLBACK_THEMES = [
    { name: "ex\xE1menes y entregas", re: /examen|parcial|entrega|plazo|tarea|trabajo|tesis|nota|proyecto/i },
    { name: "perfeccionismo", re: /perfect|mal|fallar|no me sale|suficiente|miedo|duda|error/i },
    { name: "cansancio o sue\xF1o", re: /cansad|agotad|sueño|dorm|fatiga|sin energía|no puedo/i },
    { name: "distracciones", re: /celular|tiktok|redes|distra|notific|youtube|instagram/i },
    { name: "calma y avance", re: /bien|tranquil|logr|avanc|content|orgull|enfoc/i }
  ];
  function currentWeekKey() {
    const d = /* @__PURE__ */ new Date();
    const jan1 = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil(((d - jan1) / 864e5 + jan1.getDay() + 1) / 7);
    return `${d.getFullYear()}-W${week}`;
  }
  function getQuotaRecord() {
    try {
      const rec = JSON.parse(localStorage.getItem(QUOTA_KEY) || "{}");
      const wk = currentWeekKey();
      if (rec.week !== wk) return { week: wk, count: 0 };
      return rec;
    } catch {
      return { week: currentWeekKey(), count: 0 };
    }
  }
  function incrementQuota() {
    const rec = getQuotaRecord();
    rec.count += 1;
    try {
      localStorage.setItem(QUOTA_KEY, JSON.stringify(rec));
    } catch {
    }
    return rec;
  }
  var aiService = {
    getQuotaStatus() {
      const ses = authService.getSession();
      const isPro = ses?.plan === "pro" || ses?.plan === "b2b";
      const rec = getQuotaRecord();
      const limit = isPro ? CONFIG.quotas.proWeeklyBreakdowns : CONFIG.quotas.freeWeeklyBreakdowns;
      return {
        plan: ses?.plan || "free",
        used: rec.count,
        limit,
        remaining: isPro ? Infinity : Math.max(0, limit - rec.count),
        allowed: isPro || rec.count < limit
      };
    },
    /**
     * Desglosa una tarea compleja en 5 micro-pasos usando Edge Function segura
     * o generador adaptativo local cuando se trabaja offline.
     */
    async breakdownTask({ task, days = 7, lowEnergy = false }) {
      const quota = this.getQuotaStatus();
      if (!quota.allowed) {
        return {
          quotaExceeded: true,
          message: `Alcanzaste el l\xEDmite de ${quota.limit} desgloses con IA esta semana en el plan Gratis. Actualiza a SYNCRO Pro para desgloses ilimitados.`,
          steps: []
        };
      }
      if (CONFIG.endpoints.aiEdgeFunction) {
        try {
          const ses = authService.getSession();
          const res = await fetch(CONFIG.endpoints.aiEdgeFunction, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...ses?.accessToken ? { Authorization: `Bearer ${ses.accessToken}` } : {}
            },
            body: JSON.stringify({ action: "breakdown", task, days, lowEnergy })
          });
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.steps) && data.steps.length) {
              incrementQuota();
              return { quotaExceeded: false, source: "edge-ai", steps: data.steps };
            }
          }
        } catch {
        }
      }
      const clean = task.trim();
      const dayStep = Math.max(1, Math.floor(days / 5));
      const blockMin = lowEnergy ? 15 : 25;
      const steps = [
        { title: `Definir alcance m\xEDnimo de "${clean}" (${blockMin} min)`, day: 1, done: false },
        { title: `Reunir fuentes, insumos y esquema base para "${clean}"`, day: Math.min(days, 1 + dayStep), done: false },
        { title: `Crear primer borrador imperfecto (sin editar) de "${clean}"`, day: Math.min(days, 1 + dayStep * 2), done: false },
        { title: `Revisar, pulir puntos cr\xEDticos y validar "${clean}"`, day: Math.min(days, 1 + dayStep * 3), done: false },
        { title: `Cierre final y entrega de "${clean}"`, day: days, done: false }
      ];
      incrementQuota();
      return { quotaExceeded: false, source: "local", steps };
    },
    /**
     * Valida una descarga mental con tono empático y micro-acción sin culpa.
     */
    async validateMentalDump(text) {
      const clean = (text || "").trim();
      if (!clean) return "T\xF3mate un respiro. Empezar con 5 minutos imperfectos ya rompe la par\xE1lisis.";
      if (CONFIG.endpoints.aiEdgeFunction) {
        try {
          const ses = authService.getSession();
          const res = await fetch(CONFIG.endpoints.aiEdgeFunction, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...ses?.accessToken ? { Authorization: `Bearer ${ses.accessToken}` } : {}
            },
            body: JSON.stringify({ action: "validate_emotion", text: clean })
          });
          if (res.ok) {
            const data = await res.json();
            if (data.reply) return data.reply;
          }
        } catch {
        }
      }
      const hit = FALLBACK_NOPERF_REPLIES.find(([re]) => re.test(clean));
      return hit ? hit[1] : "Es completamente v\xE1lido sentir resistencia ante una tarea exigente. Activa un bloque de 5 minutos sin buscar perfecci\xF3n: el \xFAnico objetivo es empezar.";
    },
    /**
     * Analiza patrones del diario SOLO si el usuario activó opt-in explícito.
     */
    analyzeJournalPatterns(entries, { optIn = false } = {}) {
      if (!optIn) {
        return {
          optInRequired: true,
          summary: "Tus notas permanecen 100% cifradas solo en tu dispositivo. Activa el an\xE1lisis por IA en Perfil si deseas ver patrones.",
          themes: []
        };
      }
      if (!entries.length) {
        return { optInRequired: false, summary: "A\xFAn no hay suficientes notas para detectar patrones.", themes: [] };
      }
      const counts = FALLBACK_THEMES.map((t) => ({
        name: t.name,
        count: entries.filter((e) => t.re.test(e.text || "")).length
      })).filter((x) => x.count > 0).sort((a, b) => b.count - a.count);
      return {
        optInRequired: false,
        themes: counts.slice(0, 3),
        summary: counts.length ? `Temas recurrentes detectados localmente: ${counts.slice(0, 3).map((c) => `${c.name} (${c.count})`).join(", ")}.` : "Tus notas reflejan variedad de temas sin un patr\xF3n dominante a\xFAn."
      };
    }
  };

  // src/ui/modals.js
  var FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  var toastTimer = null;
  var infoAction = null;
  var initialized = false;
  var $ = (sel, root = document) => root.querySelector(sel);
  var $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  function toast(msg) {
    const t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3400);
  }
  function getOpenModals() {
    return $$(".overlay:not(.hidden), .emergency-overlay:not(.hidden), .auth-overlay:not([hidden])");
  }
  function openOverlay(el2) {
    if (!el2) return;
    el2._returnFocus = document.activeElement;
    el2.classList.remove("hidden");
    if (el2.hasAttribute("hidden")) el2.hidden = false;
    const firstFocusable = el2.querySelector('input:not([type="radio"]):not([type="checkbox"]):not([disabled]), button:not([disabled])') || el2;
    requestAnimationFrame(() => firstFocusable.focus?.());
  }
  function closeOverlay(el2) {
    if (!el2) return;
    el2.classList.add("hidden");
    const back = el2._returnFocus;
    el2._returnFocus = null;
    if (back && document.contains(back)) {
      requestAnimationFrame(() => back.focus?.());
    }
  }
  function openInfo(title, html, ok = "Entendido", onOk = null) {
    const titleEl = $("#infoTitle");
    const bodyEl = $("#infoBody");
    const okBtn = $("#closeInfo");
    if (titleEl) titleEl.textContent = title;
    if (bodyEl) bodyEl.innerHTML = html;
    if (okBtn) okBtn.textContent = ok;
    infoAction = onOk;
    openOverlay($("#infoModal"));
  }
  function celebrate(title, text, emoji = "\u{1F389}") {
    const titleEl = $("#missionModalTitle");
    const textEl = $("#missionModalText");
    const emojiEl = $("#celebEmoji");
    if (titleEl) titleEl.textContent = title;
    if (textEl) textEl.textContent = text;
    if (emojiEl) emojiEl.textContent = emoji;
    openOverlay($("#missionModal"));
  }
  function initModals({ isTourActive = () => false } = {}) {
    if (initialized) return;
    initialized = true;
    document.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        if (isTourActive()) return;
        const top = getOpenModals().pop();
        if (!top) return;
        const focusables = $$(FOCUSABLE, top).filter((x) => x.offsetParent !== null);
        if (!focusables.length) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!top.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      if (e.key === "Escape") {
        const top = $$(".overlay:not(.hidden), .emergency-overlay:not(.hidden)").pop();
        if (!top) return;
        if (top.id === "onboarding" || top.id === "blockModal") return;
        closeOverlay(top);
      }
    });
    $$(".overlay").forEach((overlay) => {
      overlay.addEventListener("mousedown", (e) => {
        if (e.target === overlay && overlay.id !== "onboarding") {
          closeOverlay(overlay);
        }
      });
    });
    $("#closeInfo")?.addEventListener("click", () => {
      if (infoAction && infoAction() === false) return;
      infoAction = null;
      closeOverlay($("#infoModal"));
    });
    $("#closeMissionModal")?.addEventListener("click", () => closeOverlay($("#missionModal")));
  }

  // src/modules/timer.js
  var BASE_TITLE = document.title;
  var MODES = {
    classic: { label: "Enfoque cl\xE1sico \xB7 25 / 5", focus: 25 * 60, brk: 5 * 60 },
    deep: { label: "Enfoque profundo \xB7 50 / 10", focus: 50 * 60, brk: 10 * 60 },
    noPerfection: { label: "Avance sin perfecci\xF3n \xB7 5 min (reloj oculto)", focus: 5 * 60, brk: 2 * 60, hideClock: true }
  };
  var BREAK_GUIDES = {
    breath: [
      "Inhala suavemente por la nariz (4s)\u2026",
      "Sost\xE9n el aire sin tensi\xF3n (4s)\u2026",
      "Exhala despacio por la boca (4s)\u2026",
      "Descansa en calma antes del siguiente ciclo (4s)\u2026"
    ],
    twenty: [
      "Mira un punto lejano a m\xE1s de 6 metros durante 20 segundos.",
      "Parpadea despacio para lubricar los ojos y relaja la mand\xEDbula.",
      "Suelta los hombros y aleja la mirada de la pantalla.",
      "Respira profundo antes de retomar."
    ],
    stretch: [
      "Estira los brazos hacia arriba y alarga la espalda.",
      "Gira suavemente el cuello de izquierda a derecha.",
      "Rota los hombros hacia atr\xE1s 5 veces.",
      "Sacude las manos y relaja las mu\xF1ecas."
    ]
  };
  var Sound = {
    ctx: null,
    master: null,
    srcs: [],
    _ensureCtx() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {
      });
      return this.ctx;
    },
    _noiseBuffer(type) {
      const ctx = this.ctx;
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (type === "brown") {
          last = (last + 0.02 * w) / 1.02;
          data[i] = last * 3.5;
        } else {
          data[i] = w * 0.45;
        }
      }
      return buf;
    },
    play(kind = state.focus.sound) {
      this.stop();
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const vol = Math.max(0, Math.min(1, (state.focus.soundVolume ?? 70) / 100));
      const master = this.master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      master.gain.linearRampToValueAtTime(vol * 0.7, ctx.currentTime + 0.8);
      const add = (node) => (this.srcs.push(node), node);
      const noise = (type) => {
        const s = add(ctx.createBufferSource());
        s.buffer = this._noiseBuffer(type);
        s.loop = true;
        s.start();
        return s;
      };
      const filt = (type, freq, q = 1) => {
        const f = ctx.createBiquadFilter();
        f.type = type;
        f.frequency.value = freq;
        f.Q.value = q;
        return f;
      };
      const gain = (v) => {
        const g = ctx.createGain();
        g.gain.value = v;
        return g;
      };
      const chain = (...nodes) => nodes.reduce((a, b) => (a.connect(b), b));
      if (kind === "rain") {
        chain(noise("white"), filt("highpass", 900), filt("lowpass", 6500), gain(0.22), master);
      } else if (kind === "wind") {
        const g = gain(0.35);
        chain(noise("brown"), filt("bandpass", 500, 0.6), g, master);
        const lfo = add(ctx.createOscillator());
        lfo.frequency.value = 0.12;
        const d = gain(0.15);
        lfo.connect(d);
        d.connect(g.gain);
        lfo.start();
      } else if (kind === "fire") {
        chain(noise("brown"), filt("lowpass", 380), gain(0.35), master);
        chain(noise("white"), filt("bandpass", 2400, 1.2), gain(0.05), master);
      } else if (kind === "river") {
        chain(noise("brown"), filt("bandpass", 720, 0.5), gain(0.3), master);
        chain(noise("white"), filt("lowpass", 1800), gain(0.08), master);
      } else if (kind === "night") {
        chain(noise("brown"), filt("lowpass", 280), gain(0.18), master);
        const osc = add(ctx.createOscillator());
        osc.type = "sine";
        osc.frequency.value = 4100;
        const g = gain(0.015);
        chain(osc, g, master);
        osc.start();
      } else if (kind === "lofi") {
        [220, 277.18, 329.63].forEach((freq) => {
          const osc = add(ctx.createOscillator());
          osc.type = "triangle";
          osc.frequency.value = freq;
          chain(osc, filt("lowpass", 600), gain(0.05), master);
          osc.start();
        });
      } else if (kind === "binaural") {
        [
          [-1, 200],
          [1, 240]
        ].forEach(([panVal, freq]) => {
          const osc = add(ctx.createOscillator());
          osc.type = "sine";
          osc.frequency.value = freq;
          const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
          if (pan) {
            pan.pan.value = panVal;
            chain(osc, gain(0.08), pan, master);
          } else {
            chain(osc, gain(0.06), master);
          }
          osc.start();
        });
      }
    },
    setVolume(val) {
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(Math.max(0, Math.min(1, val / 100)) * 0.7, this.ctx.currentTime, 0.1);
      }
    },
    stop() {
      if (!this.master) return;
      const m = this.master;
      const s = this.srcs;
      try {
        m.gain.cancelScheduledValues(0);
        m.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
      } catch {
      }
      setTimeout(() => {
        s.forEach((n) => {
          try {
            n.stop();
          } catch {
          }
        });
        try {
          m.disconnect();
        } catch {
        }
      }, 350);
      this.master = null;
      this.srcs = [];
    },
    alarm(tone = state.focus.alarmTone) {
      if (state.focus.alarmMuted) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const vol = Math.max(0.05, (state.focus.alarmVolume ?? 80) / 100 * 0.25);
      const freqs = tone === "bowl" ? [256, 384] : tone === "alert" ? [660, 880, 660] : [523.25, 659.25, 783.99];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = tone === "bowl" ? "sine" : "triangle";
        osc.frequency.value = f;
        const t0 = ctx.currentTime + idx * 0.18;
        g.gain.setValueAtTime(1e-4, t0);
        g.gain.exponentialRampToValueAtTime(vol, t0 + 0.03);
        g.gain.exponentialRampToValueAtTime(1e-4, t0 + (tone === "bowl" ? 1.1 : 0.45));
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 1.2);
      });
    }
  };
  var Notify = {
    supported() {
      return typeof Notification !== "undefined";
    },
    async request() {
      if (!this.supported()) return "unsupported";
      if (Notification.permission === "granted") return "granted";
      return Notification.requestPermission();
    },
    send(title, body, tag = "syncro") {
      if (!state.profile.notifications || !this.supported() || Notification.permission !== "granted") return;
      try {
        new Notification(title, { body, tag, icon: "./icons/icon-192.png" });
      } catch {
      }
    }
  };
  var T = {
    running: false,
    duration: 25 * 60,
    remaining: 25 * 60,
    endAt: null,
    interval: null,
    breakInterval: null,
    breakEndAt: null,
    breakKind: "breath",
    breakPhase: 0
  };
  var callbacks = {
    onComplete: () => {
    },
    onSwitchView: () => {
    }
  };
  var pendingView = null;
  var lastExitAlert = 0;
  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }
  function fsEl() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }
  function exitFullscreen() {
    if (fsEl()) {
      (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {
      });
    }
  }
  function enterFullscreen() {
    const el2 = document.documentElement;
    (el2.requestFullscreen || el2.webkitRequestFullscreen)?.call(el2)?.catch?.(() => {
    });
  }
  function updateTimerDuration() {
    const m = MODES[state.focus.mode] || MODES.classic;
    const adapted = state.checkIn.lowEnergy && state.focus.mode === "classic" ? 15 * 60 : m.focus;
    T.duration = adapted;
    T.remaining = adapted;
    renderTimer();
  }
  function renderTimer() {
    const m = MODES[state.focus.mode] || MODES.classic;
    const display = $("#timerDisplay");
    const fill = $("#timerFill");
    const modeLabel = $("#timerModeLabel");
    const seedVis = $("#seedVisual");
    const startBtn = $("#startPauseBtn");
    const ribbon = $("#focusTopRibbon");
    const ribbonTimer = $("#ribbonTimer");
    const ribbonGuardian = $("#ribbonGuardian");
    const pct = T.duration > 0 ? Math.min(100, Math.max(0, (T.duration - T.remaining) / T.duration * 100)) : 0;
    if (display) {
      display.textContent = m.hideClock && T.running ? "En curso \u2728" : formatTime(T.remaining);
    }
    if (fill) fill.style.width = `${pct}%`;
    if (modeLabel) {
      modeLabel.textContent = state.checkIn.lowEnergy && state.focus.mode === "classic" ? "Modo ligero autom\xE1tico \xB7 15 / 5" : m.label;
    }
    if (seedVis) {
      const stages = seed().stages;
      const idx = Math.min(stages.length - 1, Math.floor(pct / 100 * stages.length));
      seedVis.textContent = stages[idx];
    }
    if (startBtn) startBtn.textContent = T.running ? "Pausar" : T.remaining < T.duration ? "Continuar" : "Iniciar";
    if (ribbon) ribbon.classList.toggle("hidden", !T.running);
    if (ribbonTimer) ribbonTimer.textContent = formatTime(T.remaining);
    if (ribbonGuardian) ribbonGuardian.textContent = `${guardian()} Tu guardi\xE1n protege tu semilla`;
    document.body.classList.toggle("focus-locked", T.running && state.focus.shield);
  }
  function startTimer() {
    if (T.running) return;
    T.running = true;
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("syncro:focus-started"));
    }
    T.endAt = Date.now() + T.remaining * 1e3;
    if (!fsEl()) enterFullscreen();
    if (state.focus.soundOn) Sound.play(state.focus.sound);
    clearInterval(T.interval);
    T.interval = setInterval(() => {
      T.remaining = Math.max(0, Math.ceil((T.endAt - Date.now()) / 1e3));
      renderTimer();
      if (T.remaining <= 0) {
        completeFocusBlock();
      }
    }, 500);
    renderTimer();
  }
  function pauseTimer() {
    if (!T.running) return;
    T.running = false;
    clearInterval(T.interval);
    T.interval = null;
    if (T.endAt) T.remaining = Math.max(0, Math.ceil((T.endAt - Date.now()) / 1e3));
    T.endAt = null;
    Sound.stop();
    renderTimer();
  }
  function resetTimer() {
    pauseTimer();
    exitFullscreen();
    updateTimerDuration();
  }
  function completeFocusBlock() {
    pauseTimer();
    exitFullscreen();
    Sound.alarm();
    const mins = Math.max(5, Math.round(T.duration / 60));
    const xp = Math.max(20, mins * 2);
    const drops = Math.max(4, Math.round(mins / 3));
    markActive();
    const ups = addXP(xp);
    addDrops(drops);
    state.stats.blocks += 1;
    state.stats.minutes += mins;
    state.stats.totalMinutes = (state.stats.totalMinutes || 0) + mins;
    if (state.focus.mode === "noPerfection") state.stats.noPerfBlocks += 1;
    state.daily.blocks += 1;
    state.weekly[dayIdx()] = Math.round(((state.weekly[dayIdx()] || 0) + mins / 60) * 10) / 10;
    state.biome.collectiveHours = Math.round(((state.biome.collectiveHours || 0) + mins / 60) * 10) / 10;
    if (state.focus.activeMission) {
      const m = state.missions.find((x) => x.id === state.focus.activeMission && !x.done);
      if (m) {
        m.progress = Math.min(m.target, (m.progress || 0) + 1);
        if (m.progress >= m.target) m.done = true;
      }
    }
    saveState();
    dbService.logFocusSession({ durationMinutes: mins, mode: state.focus.mode, missionId: state.focus.activeMission });
    analyticsService.trackOnce("first_block_completed", { duration_min: mins, mode: state.focus.mode });
    analyticsService.track("block_completed", { duration_min: mins, mode: state.focus.mode });
    Notify.send("\u{1F389} \xA1Bloque completado!", `+${xp} XP y +${drops} gotas para tu santuario.`, "syncro-block-done");
    T.remaining = T.duration;
    renderTimer();
    callbacks.onComplete({ mins, xp, drops, ups });
    const ses = authService.getSession();
    if (ses?.mode === "guest" && state.stats.blocks === 1) {
      openOverlay($("#guestSignupModal"));
    } else {
      celebrate(
        "\xA1Bloque completado!",
        `+${xp} XP \xB7 +${drops} Gotas de riego${ups ? ` \xB7 \xA1Subiste al Nivel ${state.user.level}!` : ""}`,
        seed().stages[3]
      );
    }
    startGuidedBreak();
  }
  function startGuidedBreak() {
    const box = $("#guidedBreak");
    if (!box) return;
    const m = MODES[state.focus.mode] || MODES.classic;
    box.classList.remove("hidden");
    T.breakEndAt = Date.now() + m.brk * 1e3;
    T.breakPhase = 0;
    clearInterval(T.breakInterval);
    const tick = () => {
      const left = Math.max(0, Math.ceil((T.breakEndAt - Date.now()) / 1e3));
      const clock = $("#breakClock");
      if (clock) clock.textContent = formatTime(left);
      const lines = BREAK_GUIDES[T.breakKind] || BREAK_GUIDES.breath;
      const textEl = $("#guidedText");
      const circle = $("#breathCircle");
      const phaseIdx = Math.floor((m.brk - left) / 4 % lines.length);
      if (textEl) textEl.textContent = lines[phaseIdx];
      if (circle) circle.dataset.phase = String(phaseIdx);
      if (left <= 0) endGuidedBreak();
    };
    tick();
    T.breakInterval = setInterval(tick, 1e3);
  }
  function endGuidedBreak() {
    clearInterval(T.breakInterval);
    T.breakInterval = null;
    $("#guidedBreak")?.classList.add("hidden");
  }
  var shieldGraceUntil = 0;
  function grantShieldGrace(ms = 2e4) {
    shieldGraceUntil = Math.max(shieldGraceUntil, Date.now() + ms);
  }
  function clearShieldGrace() {
    shieldGraceUntil = 0;
  }
  function isShieldGraceActive() {
    return Date.now() < shieldGraceUntil;
  }
  function renderShield() {
    const on = state.focus.shield;
    const s = $("#shieldStatus");
    if (s) {
      s.textContent = on ? "ACTIVO" : "INACTIVO";
      s.classList.toggle("emerald", on);
    }
    const toggleBtn = $("#toggleShield");
    if (toggleBtn) toggleBtn.textContent = on ? "Pausar" : "Activar";
    const simBtn = $("#simulateDistraction");
    if (simBtn) {
      simBtn.disabled = !on;
      if (isDevMode()) simBtn.classList.add("dev-visible");
    }
    const muteBtn = $("#muteAlertSoundBtn");
    if (muteBtn) muteBtn.textContent = state.focus.alarmMuted ? "\u{1F507} Silenciado" : "\u{1F514} Sonido activo";
  }
  function triggerExitAlert(reason = "Cambio de pesta\xF1a o ventana") {
    const modal = $("#blockModal");
    if (!modal || !modal.classList.contains("hidden")) return;
    lastExitAlert = Date.now();
    if (T.running) pauseTimer();
    const u = state.user;
    const mins = Math.round(T.duration / 60);
    if ($("#alertReasonBadge")) $("#alertReasonBadge").textContent = "PAUSA CONSCIENTE";
    if ($("#alertUserName")) $("#alertUserName").textContent = (u.name || "estudiante").split(" ")[0];
    if ($("#alertSeedTitleInline")) $("#alertSeedTitleInline").textContent = seed().name;
    if ($("#alertGuardianEmoji")) $("#alertGuardianEmoji").textContent = guardian();
    if ($("#alertHealthySeed")) $("#alertHealthySeed").textContent = seed().stages[2] || "\u{1F331}";
    if ($("#blockMinutesLeft")) $("#blockMinutesLeft").textContent = `${formatTime(T.remaining)} restantes`;
    if ($("#alertReward")) $("#alertReward").textContent = `+${Math.max(10, mins)} XP`;
    if ($("#alertDropsReward")) $("#alertDropsReward").textContent = `+${Math.max(2, Math.round(mins / 5))} \u{1F4A7}`;
    if ($("#alertStreakRisk")) $("#alertStreakRisk").textContent = `\u{1F525} ${u.streak} d\xEDas`;
    if ($("#alertReasonText")) $("#alertReasonText").textContent = reason;
    state.daily.distractions += 1;
    saveState();
    openOverlay(modal);
    Sound.alarm();
    document.title = "\u23F8 En pausa \xB7 SYNCRO";
    if (document.hidden) {
      Notify.send("\u23F8 Pausa consciente \xB7 SYNCRO", "Tu bloque est\xE1 en pausa protegida. Vuelve cuando quieras continuar.", "syncro-shield");
    }
  }
  function requestViewLeave(viewName) {
    pendingView = viewName;
    triggerExitAlert(`Intento de ir a "${viewName.toUpperCase()}" durante el enfoque`);
  }
  function initTimerModule({ onComplete, onSwitchView }) {
    callbacks = { onComplete, onSwitchView };
    $("#startPauseBtn")?.addEventListener("click", () => T.running ? pauseTimer() : startTimer());
    $("#resetBtn")?.addEventListener("click", resetTimer);
    $("#addFiveBtn")?.addEventListener("click", () => {
      T.duration += 5 * 60;
      T.remaining += 5 * 60;
      if (T.running && T.endAt) T.endAt += 5 * 60 * 1e3;
      renderTimer();
      toast("+5 minutos a\xF1adidos al bloque.");
    });
    $("#fsToggle")?.addEventListener("click", () => {
      if (fsEl()) exitFullscreen();
      else enterFullscreen();
    });
    document.addEventListener("fullscreenchange", () => {
      const active = Boolean(fsEl());
      const btn = $("#fsToggle");
      if (btn) btn.setAttribute("aria-pressed", String(active));
      if (!active && T.running && state.focus.shield && !isShieldGraceActive()) {
        triggerExitAlert("Saliste de pantalla completa durante el enfoque");
      }
    });
    $$('input[name="mode"]').forEach((radio) => {
      radio.checked = radio.value === state.focus.mode;
      radio.addEventListener("change", () => {
        if (T.running) {
          toast("Pausa el bloque actual para cambiar de modo.");
          radio.checked = false;
          const cur = $(`input[name="mode"][value="${state.focus.mode}"]`);
          if (cur) cur.checked = true;
          return;
        }
        state.focus.mode = radio.value;
        saveState();
        updateTimerDuration();
      });
    });
    const autoFs = $("#autoFs");
    if (autoFs) {
      autoFs.checked = Boolean(state.focus.autoFs);
      autoFs.addEventListener("change", () => {
        state.focus.autoFs = autoFs.checked;
        saveState();
      });
    }
    const syncSoundUI = () => {
      const btn = $("#soundToggle");
      if (btn) {
        btn.setAttribute("aria-pressed", String(state.focus.soundOn));
        btn.textContent = state.focus.soundOn ? "\u{1F50A} Sonido activo" : "\u{1F507} Sonido apagado";
      }
      $$("#soundList .sound-item").forEach((b) => b.classList.toggle("active", b.dataset.sound === state.focus.sound));
      const vol = $("#soundVolume");
      const lbl = $("#soundVolLabel");
      if (vol) vol.value = String(state.focus.soundVolume ?? 70);
      if (lbl) lbl.textContent = `${state.focus.soundVolume ?? 70}%`;
      const toneSel = $("#alarmToneSelect");
      const aVol = $("#alarmVolume");
      const aLbl = $("#alarmVolLabel");
      if (toneSel) toneSel.value = state.focus.alarmTone || "chime";
      if (aVol) aVol.value = String(state.focus.alarmVolume ?? 80);
      if (aLbl) aLbl.textContent = `${state.focus.alarmVolume ?? 80}%`;
    };
    $("#soundToggle")?.addEventListener("click", () => {
      state.focus.soundOn = !state.focus.soundOn;
      saveState();
      if (state.focus.soundOn) Sound.play(state.focus.sound);
      else Sound.stop();
      syncSoundUI();
    });
    $$("#soundList .sound-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.focus.sound = btn.dataset.sound;
        saveState();
        if (state.focus.soundOn) Sound.play(state.focus.sound);
        syncSoundUI();
      });
    });
    $("#soundVolume")?.addEventListener("input", (e) => {
      state.focus.soundVolume = Number(e.target.value);
      Sound.setVolume(state.focus.soundVolume);
      saveState();
      syncSoundUI();
    });
    $("#alarmToneSelect")?.addEventListener("change", (e) => {
      state.focus.alarmTone = e.target.value;
      saveState();
    });
    $("#alarmVolume")?.addEventListener("input", (e) => {
      state.focus.alarmVolume = Number(e.target.value);
      saveState();
      syncSoundUI();
    });
    $("#testAlarmBtn")?.addEventListener("click", () => Sound.alarm(state.focus.alarmTone));
    $$("#guidedBreak [data-break]").forEach((chip) => {
      chip.addEventListener("click", () => {
        T.breakKind = chip.dataset.break;
        $$("#guidedBreak [data-break]").forEach((c) => c.classList.toggle("active", c === chip));
      });
    });
    $("#endBreak")?.addEventListener("click", endGuidedBreak);
    $("#toggleShield")?.addEventListener("click", () => {
      state.focus.shield = !state.focus.shield;
      saveState();
      renderShield();
    });
    $("#simulateDistraction")?.addEventListener("click", () => triggerExitAlert("Prueba de pausa consciente (modo desarrollador)"));
    $("#muteAlertSoundBtn")?.addEventListener("click", () => {
      state.focus.alarmMuted = !state.focus.alarmMuted;
      saveState();
      renderShield();
    });
    $("#stayFocused")?.addEventListener("click", () => {
      closeOverlay($("#blockModal"));
      document.title = BASE_TITLE;
      pendingView = null;
      callbacks.onSwitchView("focus", true);
      startTimer();
      toast(`\xA1Seguimos! Tu ${seed().name} contin\xFAa creciendo.`);
    });
    $("#leaveAnyway")?.addEventListener("click", () => {
      closeOverlay($("#blockModal"));
      document.title = BASE_TITLE;
      pauseTimer();
      exitFullscreen();
      const elapsedSec = T.duration - T.remaining;
      const elapsedMin = Math.floor(elapsedSec / 60);
      if (elapsedMin >= 2) {
        const xpGained = Math.round(elapsedMin * 1.5);
        const dropsGained = Math.max(1, Math.round(elapsedMin / 5));
        addXP(xpGained);
        addDrops(dropsGained);
        state.stats.totalMinutes = (state.stats.totalMinutes || 0) + elapsedMin;
        state.stats.minutes = (state.stats.minutes || 0) + elapsedMin;
        state.weekly[dayIdx()] = Math.round(((state.weekly[dayIdx()] || 0) + elapsedMin / 60) * 10) / 10;
        saveState();
        callbacks.onComplete({ mins: elapsedMin, xp: xpGained, drops: dropsGained, ups: 0 });
        toast(`Bloque finalizado sin culpa. Guardamos tus ${elapsedMin} min (+${xpGained} XP, +${dropsGained} \u{1F4A7}).`);
      } else {
        toast("Bloque pausado sin culpa. Respira y vuelve cuando est\xE9s listo.");
      }
      T.remaining = T.duration;
      renderTimer();
      if (pendingView) {
        const dest = pendingView;
        pendingView = null;
        callbacks.onSwitchView(dest, true);
      }
    });
    document.addEventListener("mouseleave", (e) => {
      const sens = state.profile.mouseleaveSensitivity || "normal";
      if (sens === "off") return;
      const isTouch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
      if (isTouch || !T.running || !state.focus.shield || fsEl() || isShieldGraceActive()) return;
      const thresholdY = sens === "strict" ? 40 : 12;
      const triggerByEdge = sens === "strict" ? true : e.clientY <= thresholdY;
      if (triggerByEdge && Date.now() - lastExitAlert > 4e3) {
        triggerExitAlert("Cursor saliendo hacia la barra del navegador");
      }
    });
    document.addEventListener("visibilitychange", () => {
      const isTouch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
      if (isTouch) return;
      if (document.hidden && T.running && state.focus.shield && !isShieldGraceActive()) {
        triggerExitAlert("Cambio de pesta\xF1a o ventana durante el enfoque");
      }
    });
    $("#closeGuestSignupModal")?.addEventListener("click", () => closeOverlay($("#guestSignupModal")));
    syncSoundUI();
    renderShield();
    updateTimerDuration();
  }

  // src/services/ecoService.js
  function getLocalVerifiedTelemetry() {
    try {
      const st = JSON.parse(localStorage.getItem(STATE_KEY) || "null");
      const localHours = st?.stats?.minutes ? Math.round(st.stats.minutes / 60 * 10) / 10 : 0;
      const localBlocks = st?.stats?.blocks || 0;
      return { localHours, localBlocks };
    } catch {
      return { localHours: 0, localBlocks: 0 };
    }
  }
  var ecoService = {
    /**
     * Obtiene métricas reales de impacto desde el endpoint configurado.
     * Si el endpoint aún no está conectado, retorna métricas transparentes
     * del reto activo + aporte verificado del dispositivo (sin inflar cifras).
     */
    async fetchImpactMetrics() {
      if (CONFIG.endpoints.ecoMetrics) {
        try {
          const res = await fetch(CONFIG.endpoints.ecoMetrics, { headers: { Accept: "application/json" } });
          if (res.ok) {
            const data = await res.json();
            return {
              source: "live-api",
              verifiedHours: Number(data.verified_hours || 0),
              sponsoredTrees: Number(data.sponsored_trees || 0),
              protectedAreaM2: Number(data.protected_area_m2 || 0),
              activeUsers: Number(data.active_users || 0),
              challengeGoalHours: Number(data.challenge_goal_hours || 150),
              updatedAt: data.updated_at || (/* @__PURE__ */ new Date()).toISOString(),
              certificates: Array.isArray(data.certificates) ? data.certificates : []
            };
          }
        } catch {
        }
      }
      const { localHours } = getLocalVerifiedTelemetry();
      return {
        source: "local-transparent",
        verifiedHours: localHours,
        sponsoredTrees: Math.floor(localHours / 50),
        protectedAreaM2: Math.round(localHours * 2),
        activeUsers: localHours > 0 ? 1 : 0,
        challengeGoalHours: 150,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        certificates: []
      };
    }
  };

  // src/modules/biome.js
  /**
   * SYNCRO — Módulo del Bioma Vivo (Santuario Andino)
   * Motor visual SVG multicapa del santuario con ciclo día/noche, clima,
   * estaciones, lluvia animada al regar, flora/fauna andina en SVG y
   * micro-interacciones táctiles con los guardianes.
   */


  const FLORA_FICHAS = [
    { icon: '🌺', name: 'Cantuta (Cantua buxifolia)', desc: 'Flor sagrada de los Andes, símbolo de constancia y resiliencia en altura.' },
    { icon: '🌲', name: 'Queñual (Polylepis)', desc: 'Árbol nativo altoandino que captura agua de neblina y protege suelos.' },
    { icon: '🌿', name: 'Chachacoma (Escallonia)', desc: 'Arbusto aromático andino resistente al frío extremo.' },
  ];

  const FAUNA_FICHAS = [
    { icon: '🦙', name: 'Alpaca', desc: 'Tu compañera inicial de calma y ritmo sostenido.' },
    { icon: '🦌', name: 'Vicuña', desc: 'Se desbloquea al completar 3 bloques de enfoque.' },
    { icon: '🦅', name: 'Cóndor andino', desc: 'Sobrevuela tu santuario al alcanzar 7 días de racha.' },
    { icon: '🐻', name: 'Oso de anteojos', desc: 'Guardián del bosque nublado; se desbloquea con 4 especies activas.' },
  ];

  const STAGES = [
    { id: 'semilla', at: 0, label: 'Semilla' },
    { id: 'brote', at: 60, label: 'Brote' },
    { id: 'floracion', at: 140, label: 'Floración' },
    { id: 'santuario', at: 240, label: 'Santuario vivo' },
  ];

  function getStageSvg(stageId) {
    if (stageId === 'semilla') {
      return `<svg viewBox="0 0 32 32" class="bl-stage-svg" aria-hidden="true">
      <ellipse cx="16" cy="27" rx="8" ry="2.2" fill="rgba(16,185,129,0.28)"/>
      <path d="M16 26 Q16 18 16 12" stroke="#22C55E" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      <path d="M16 17 Q9 13 8 8 Q14 9 16 15" fill="#4ADE80"/>
      <path d="M16 15 Q23 11 24 7 Q18 8 16 14" fill="#22C55E"/>
      <circle cx="21.5" cy="10.5" r="1.5" fill="#BAE6FD"/>
    </svg>`;
    }
    if (stageId === 'brote') {
      return `<svg viewBox="0 0 32 32" class="bl-stage-svg" aria-hidden="true">
      <ellipse cx="16" cy="27" rx="9" ry="2.2" fill="rgba(16,185,129,0.28)"/>
      <path d="M16 26 Q15 17 17 9" stroke="#15803D" stroke-width="2.5" stroke-linecap="round" fill="none"/>
      <path d="M16 20 Q9 16 8 11 Q14 12 16 18" fill="#22C55E"/>
      <path d="M16 17 Q23 14 25 9 Q18 10 16 15" fill="#14B8A6"/>
      <circle cx="17" cy="9.5" r="4" fill="#4ADE80" opacity="0.85"/>
    </svg>`;
    }
    if (stageId === 'floracion') {
      return `<svg viewBox="0 0 32 32" class="bl-stage-svg" aria-hidden="true">
      <path d="M16 27 Q16 19 16 10" stroke="#15803D" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      <ellipse cx="11.5" cy="21" rx="4" ry="2" transform="rotate(-24 11.5 21)" fill="#22C55E"/>
      <ellipse cx="20.5" cy="21" rx="4" ry="2" transform="rotate(24 20.5 21)" fill="#16A34A"/>
      <path d="M16 8 L10 18 Q16 22 22 18 Z" fill="#F43F5E"/>
      <path d="M13.5 17 Q16 22.5 18.5 17" fill="#FDE047"/>
    </svg>`;
    }
    return `<svg viewBox="0 0 32 32" class="bl-stage-svg" aria-hidden="true">
    <path d="M3 25 L11 11 L17 19 L22 9 L29 25 Z" fill="#475569"/>
    <path d="M11 11 L8.5 15.5 L11 14.5 L13.5 15.5 Z M22 9 L19 14 L22 13 L25 14 Z" fill="#F8FAFC"/>
    <circle cx="16" cy="22" r="5" fill="#16A34A"/>
    <circle cx="11" cy="23.5" r="3.8" fill="#22C55E"/>
    <circle cx="21" cy="23.5" r="3.8" fill="#15803D"/>
  </svg>`;
  }

  const TIME_MODES = [
    { id: 'auto', label: 'Automático' },
    { id: 'dawn', label: '🌅 Amanecer' },
    { id: 'day', label: '☀️ Día' },
    { id: 'dusk', label: '🌆 Atardecer' },
    { id: 'night', label: '🌙 Noche' },
  ];

  const ANIMAL_MESSAGES = {
    alpaca: [
      'Respira hondo, vas a tu propio ritmo.',
      'Un bloque pequeño también nutre el valle.',
      'Sin prisa ni culpa: hoy ya cuenta.',
      '¡Qué bien se siente el aire de altura!',
    ],
    vicuna: [
      'Tu ligereza y enfoque abren camino.',
      '3 bloques o más: ¡ya tomaste impulso!',
      'Avanzar con calma llega más lejos.',
    ],
    oso: [
      'El bosque nublado crece con tu constancia.',
      'Cuidar tu descanso también es avanzar.',
      'Tu santuario ya alberga un ecosistema diverso.',
    ],
    condor: [
      'Desde lo alto se ve todo lo que has construido.',
      '7 días seguidos: ¡tu constancia vuela alto!',
      'Cuando las nubes suben, un paso pequeño las despeja.',
    ],
  };

  let growthAnim = null;
  let manualTimeOverride = 'auto';
  let bubbleTimer = null;
  let audioCtx = null;

  /* ---------------- Audio sutil (Web Audio API, sin archivos externos) ---------------- */
  function playSoftChime(freq = 523.25, type = 'sine', duration = 0.24) {
    try {
      if (state.focus && state.focus.alarmMuted) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + duration * 0.6);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (_) {
      // Ignorar silenciosamente si el navegador bloquea audio sin gesto
    }
  }

  function playWaterSound() {
    const notes = [440, 523.25, 659.25, 783.99];
    notes.forEach((n, idx) => {
      setTimeout(() => playSoftChime(n, 'sine', 0.22), idx * 95);
    });
  }

  /* ---------------- SVG de Flora Andina ---------------- */
  function getPlantSvg(species, stage) {
    if (species === 'ichu') {
      return `<svg viewBox="0 0 40 36" class="bl-svg-plant" aria-hidden="true">
        <path d="M20 34 Q14 20 8 11 M20 34 Q18 18 15 6 M20 34 Q22 17 26 7 M20 34 Q27 21 33 13" stroke="#D4A373" stroke-width="2.2" stroke-linecap="round" fill="none"/>
        <path d="M20 34 Q16 23 12 16 M20 34 Q24 22 29 16" stroke="#E9C46A" stroke-width="1.6" stroke-linecap="round" fill="none"/>
      </svg>`;
    }

    if (species === 'wildflower') {
      return `<svg viewBox="0 0 36 42" class="bl-svg-plant" aria-hidden="true">
        <path d="M18 40 Q17 28 18 16" stroke="#15803D" stroke-width="2.4" stroke-linecap="round" fill="none"/>
        <path d="M18 30 Q10 27 9 22 Q15 23 18 28" fill="#22C55E"/>
        <path d="M18 28 Q26 25 27 20 Q21 21 18 26" fill="#16A34A"/>
        <circle cx="18" cy="13" r="4.5" fill="#FDE047"/>
        <circle cx="13" cy="14" r="3" fill="#FB7185"/>
        <circle cx="23" cy="14" r="3" fill="#FB7185"/>
        <circle cx="18" cy="9" r="3" fill="#F43F5E"/>
        <circle cx="18" cy="14" r="2.5" fill="#FEF08A"/>
      </svg>`;
    }

    if (stage === 0) {
      // Semilla / brote tierno con rocío
      return `<svg viewBox="0 0 48 52" class="bl-svg-plant" aria-hidden="true">
        <ellipse cx="24" cy="47" rx="11" ry="3.5" fill="rgba(6,78,59,0.45)"/>
        <path d="M24 46 Q24 34 24 25" stroke="#22C55E" stroke-width="3" stroke-linecap="round" fill="none"/>
        <path d="M24 30 Q12 24 11 16 Q21 17 24 26" fill="#4ADE80"/>
        <path d="M24 27 Q35 21 37 14 Q27 15 24 24" fill="#22C55E"/>
        <circle cx="31" cy="18" r="2" fill="#BAE6FD" opacity="0.9"/>
      </svg>`;
    }

    if (species === 'queñual') {
      if (stage === 1) {
        return `<svg viewBox="0 0 64 76" class="bl-svg-plant" aria-hidden="true">
          <ellipse cx="32" cy="71" rx="15" ry="4" fill="rgba(6,78,59,0.4)"/>
          <path d="M32 70 Q29 52 33 36" stroke="#9A3412" stroke-width="4.5" stroke-linecap="round" fill="none"/>
          <path d="M31 50 Q22 44 19 38" stroke="#9A3412" stroke-width="2.5" stroke-linecap="round" fill="none"/>
          <circle cx="32" cy="30" r="14" fill="#15803D"/>
          <circle cx="22" cy="36" r="10" fill="#16A34A"/>
          <circle cx="42" cy="35" r="10" fill="#22C55E"/>
          <circle cx="32" cy="24" r="8" fill="#4ADE80" opacity="0.55"/>
        </svg>`;
      }
      return `<svg viewBox="0 0 88 104" class="bl-svg-plant" aria-hidden="true">
        <ellipse cx="44" cy="98" rx="22" ry="5" fill="rgba(6,78,59,0.42)"/>
        <path d="M44 97 Q38 74 45 52 Q48 44 42 36" stroke="#9A3412" stroke-width="7" stroke-linecap="round" fill="none"/>
        <path d="M42 74 Q28 64 22 50" stroke="#B45309" stroke-width="4.5" stroke-linecap="round" fill="none"/>
        <path d="M45 66 Q60 56 66 44" stroke="#9A3412" stroke-width="4.2" stroke-linecap="round" fill="none"/>
        <circle cx="24" cy="44" r="16" fill="#14532D"/>
        <circle cx="64" cy="40" r="17" fill="#15803D"/>
        <circle cx="44" cy="30" r="22" fill="#16A34A"/>
        <circle cx="32" cy="38" r="13" fill="#22C55E"/>
        <circle cx="54" cy="32" r="13" fill="#4ADE80" opacity="0.65"/>
      </svg>`;
    }

    if (species === 'chachacoma') {
      if (stage === 1) {
        return `<svg viewBox="0 0 60 66" class="bl-svg-plant" aria-hidden="true">
          <ellipse cx="30" cy="61" rx="14" ry="4" fill="rgba(6,78,59,0.38)"/>
          <path d="M30 60 Q28 45 20 34 M30 60 Q32 42 40 32 M30 60 L30 28" stroke="#166534" stroke-width="3" stroke-linecap="round" fill="none"/>
          <ellipse cx="20" cy="32" rx="9" ry="7" fill="#0D9488"/>
          <ellipse cx="40" cy="30" rx="9" ry="7" fill="#14B8A6"/>
          <ellipse cx="30" cy="24" rx="10" ry="8" fill="#2DD4BF"/>
        </svg>`;
      }
      return `<svg viewBox="0 0 76 80" class="bl-svg-plant" aria-hidden="true">
        <ellipse cx="38" cy="74" rx="20" ry="5" fill="rgba(6,78,59,0.4)"/>
        <circle cx="24" cy="48" r="15" fill="#0F766E"/>
        <circle cx="52" cy="48" r="15" fill="#0D9488"/>
        <circle cx="38" cy="38" r="18" fill="#14B8A6"/>
        <circle cx="30" cy="34" r="11" fill="#2DD4BF" opacity="0.7"/>
        <circle cx="24" cy="40" r="3.2" fill="#FEF08A"/>
        <circle cx="39" cy="26" r="3.5" fill="#FEF9C3"/>
        <circle cx="50" cy="42" r="3.2" fill="#FEF08A"/>
        <circle cx="34" cy="46" r="2.8" fill="#FDE047"/>
      </svg>`;
    }

    // Cantuta (flor sagrada de los Andes) por defecto
    if (stage === 1) {
      return `<svg viewBox="0 0 60 70" class="bl-svg-plant" aria-hidden="true">
        <ellipse cx="30" cy="65" rx="13" ry="3.5" fill="rgba(6,78,59,0.4)"/>
        <path d="M30 64 Q28 44 22 28" stroke="#15803D" stroke-width="3" stroke-linecap="round" fill="none"/>
        <path d="M30 64 Q33 46 40 32" stroke="#16A34A" stroke-width="2.8" stroke-linecap="round" fill="none"/>
        <ellipse cx="22" cy="46" rx="7" ry="3.5" transform="rotate(-25 22 46)" fill="#22C55E"/>
        <ellipse cx="38" cy="48" rx="7" ry="3.5" transform="rotate(25 38 48)" fill="#16A34A"/>
        <path d="M22 28 Q16 33 17 40 Q22 38 24 33 Z" fill="#F43F5E"/>
        <path d="M40 32 Q45 37 43 43 Q38 41 37 36 Z" fill="#FB7185"/>
      </svg>`;
    }

    return `<svg viewBox="0 0 84 96" class="bl-svg-plant" aria-hidden="true">
      <ellipse cx="42" cy="90" rx="20" ry="5" fill="rgba(6,78,59,0.42)"/>
      <path d="M42 89 Q37 64 26 38 Q22 28 16 26" stroke="#15803D" stroke-width="3.6" stroke-linecap="round" fill="none"/>
      <path d="M42 89 Q46 62 56 36 Q61 27 68 25" stroke="#166534" stroke-width="3.6" stroke-linecap="round" fill="none"/>
      <path d="M42 89 Q42 58 42 26" stroke="#16A34A" stroke-width="3.4" stroke-linecap="round" fill="none"/>
      <ellipse cx="31" cy="62" rx="9" ry="4" transform="rotate(-28 31 62)" fill="#22C55E"/>
      <ellipse cx="53" cy="60" rx="9" ry="4" transform="rotate(28 53 60)" fill="#16A34A"/>
      <ellipse cx="34" cy="46" rx="8" ry="3.6" transform="rotate(-20 34 46)" fill="#4ADE80"/>
      <ellipse cx="50" cy="44" rx="8" ry="3.6" transform="rotate(20 50 44)" fill="#22C55E"/>
      <!-- Flores colgantes de Cantuta (campanillas fucsia/amarillo) -->
      <g>
        <path d="M16 26 L12 40 Q16 44 21 40 Z" fill="#E11D48"/>
        <path d="M14 38 Q16 45 19 38" fill="#FACC15"/>
      </g>
      <g>
        <path d="M42 26 L36 42 Q42 47 48 42 Z" fill="#F43F5E"/>
        <path d="M39 40 Q42 48 45 40" fill="#FDE047"/>
      </g>
      <g>
        <path d="M68 25 L63 39 Q68 43 73 39 Z" fill="#E11D48"/>
        <path d="M66 37 Q68 44 71 37" fill="#FACC15"/>
      </g>
    </svg>`;
  }

  /* ---------------- SVG de Fauna Andina ---------------- */
  function getAnimalSvg(kind) {
    if (kind === 'vicuna') {
      return `<svg viewBox="0 0 68 72" class="bl-svg-animal" aria-hidden="true">
        <ellipse cx="34" cy="67" rx="16" ry="3.5" fill="rgba(0,0,0,0.28)"/>
        <!-- Patas delgadas -->
        <path d="M24 46 L22 65 M30 47 L29 65 M42 47 L43 65 M47 46 L49 65" stroke="#B45309" stroke-width="3.2" stroke-linecap="round"/>
        <!-- Cuerpo canela -->
        <ellipse cx="36" cy="42" rx="16" ry="10" fill="#D97706"/>
        <!-- Pechera blanca -->
        <path d="M21 38 Q18 47 26 50 Q28 43 24 36 Z" fill="#FEF3C7"/>
        <!-- Cuello largo -->
        <path d="M23 39 L20 18" stroke="#D97706" stroke-width="7.5" stroke-linecap="round"/>
        <!-- Cabeza y orejas -->
        <ellipse cx="18" cy="17" rx="6.5" ry="5" fill="#F59E0B"/>
        <path d="M17 13 L15 5 M21 13 L23 6" stroke="#D97706" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="15.5" cy="16.5" r="1.4" fill="#1E293B"/>
        <ellipse cx="13" cy="18.5" rx="2.5" ry="1.8" fill="#FEF3C7"/>
        <!-- Colita -->
        <path d="M51 39 Q57 38 55 44" stroke="#B45309" stroke-width="3" stroke-linecap="round" fill="none"/>
      </svg>`;
    }

    if (kind === 'oso') {
      return `<svg viewBox="0 0 74 68" class="bl-svg-animal" aria-hidden="true">
        <ellipse cx="37" cy="63" rx="20" ry="4" fill="rgba(0,0,0,0.3)"/>
        <!-- Patas -->
        <rect x="20" y="45" width="9" height="17" rx="4.5" fill="#1E1B18"/>
        <rect x="44" y="45" width="9" height="17" rx="4.5" fill="#1E1B18"/>
        <!-- Cuerpo robusto -->
        <ellipse cx="37" cy="41" rx="20" ry="15" fill="#292524"/>
        <ellipse cx="37" cy="44" rx="11" ry="9" fill="#44403C" opacity="0.5"/>
        <!-- Cabeza y orejas -->
        <circle cx="24" cy="25" r="12" fill="#292524"/>
        <circle cx="15" cy="15" r="4.2" fill="#1C1917"/>
        <circle cx="32" cy="15" r="4.2" fill="#1C1917"/>
        <!-- Anteojos crema característicos -->
        <circle cx="20" cy="24" r="3.8" fill="none" stroke="#FEF3C7" stroke-width="2.2"/>
        <circle cx="28" cy="24" r="3.8" fill="none" stroke="#FEF3C7" stroke-width="2.2"/>
        <circle cx="20" cy="24" r="1.4" fill="#0F172A"/>
        <circle cx="28" cy="24" r="1.4" fill="#0F172A"/>
        <!-- Hocico -->
        <ellipse cx="24" cy="29.5" rx="4.5" ry="3.2" fill="#FDE68A"/>
        <ellipse cx="24" cy="28.3" rx="2" ry="1.3" fill="#0F172A"/>
      </svg>`;
    }

    // Alpaca por defecto (esponjosa con chalinita andina)
    return `<svg viewBox="0 0 68 74" class="bl-svg-animal" aria-hidden="true">
      <ellipse cx="34" cy="69" rx="17" ry="3.8" fill="rgba(0,0,0,0.28)"/>
      <!-- Patas -->
      <path d="M24 49 L24 67 M30 50 L30 67 M41 50 L41 67 M46 49 L46 67" stroke="#E2E8F0" stroke-width="4" stroke-linecap="round"/>
      <path d="M24 65 L24 67 M30 65 L30 67 M41 65 L41 67 M46 65 L46 67" stroke="#475569" stroke-width="4" stroke-linecap="round"/>
      <!-- Cuerpo esponjoso -->
      <circle cx="27" cy="43" r="11" fill="#F8FAFC"/>
      <circle cx="37" cy="42" r="12" fill="#F8FAFC"/>
      <circle cx="46" cy="44" r="10" fill="#F1F5F9"/>
      <circle cx="52" cy="40" r="5" fill="#F8FAFC"/>
      <!-- Cuello esponjoso -->
      <rect x="19" y="19" width="11" height="24" rx="5.5" fill="#F8FAFC"/>
      <!-- Chalinita andina (lliclla) -->
      <path d="M18 33 Q24 37 31 33 L32 37 Q24 41 18 37 Z" fill="#E11D48"/>
      <path d="M19 35 Q24 38 30 35" stroke="#FACC15" stroke-width="1.4" stroke-dasharray="2 2" fill="none"/>
      <!-- Cabeza y orejas -->
      <circle cx="23" cy="18" r="8.5" fill="#FFFFFF"/>
      <ellipse cx="19" cy="9" rx="2.6" ry="5.5" transform="rotate(-12 19 9)" fill="#F8FAFC"/>
      <ellipse cx="26" cy="9" rx="2.6" ry="5.5" transform="rotate(12 26 9)" fill="#F8FAFC"/>
      <ellipse cx="19" cy="9.5" rx="1.2" ry="3" transform="rotate(-12 19 9.5)" fill="#FDA4AF"/>
      <ellipse cx="26" cy="9.5" rx="1.2" ry="3" transform="rotate(12 26 9.5)" fill="#FDA4AF"/>
      <!-- Carita -->
      <circle cx="19.5" cy="17.5" r="1.5" fill="#0F172A"/>
      <circle cx="25.5" cy="17.5" r="1.5" fill="#0F172A"/>
      <circle cx="17.2" cy="19.8" r="1.7" fill="#FDA4AF" opacity="0.65"/>
      <circle cx="27.8" cy="19.8" r="1.7" fill="#FDA4AF" opacity="0.65"/>
      <path d="M21 20.5 Q22.5 22 24 20.5" stroke="#475569" stroke-width="1.3" stroke-linecap="round" fill="none"/>
    </svg>`;
  }

  function getCondorSvg() {
    return `<svg viewBox="0 0 88 40" class="bl-svg-condor" aria-hidden="true">
      <path d="M44 21 Q26 6 4 14 Q18 22 36 25 Z" fill="#1E293B"/>
      <path d="M44 21 Q62 6 84 14 Q70 22 52 25 Z" fill="#1E293B"/>
      <path d="M12 15 Q26 11 36 19" stroke="#E2E8F0" stroke-width="2.2" stroke-linecap="round" fill="none"/>
      <path d="M76 15 Q62 11 52 19" stroke="#E2E8F0" stroke-width="2.2" stroke-linecap="round" fill="none"/>
      <ellipse cx="44" cy="23" rx="8" ry="4.5" fill="#0F172A"/>
      <circle cx="48" cy="22" r="3" fill="#F8FAFC"/>
      <circle cx="52" cy="21" r="2.2" fill="#334155"/>
      <path d="M54 21 L58 22.5 L54 23 Z" fill="#F59E0B"/>
    </svg>`;
  }

  /* ---------------- Ciclo día/noche, estación y clima ---------------- */
  function currentTimeOfDay() {
    if (manualTimeOverride !== 'auto') {
      const found = TIME_MODES.find((t) => t.id === manualTimeOverride);
      return { id: manualTimeOverride, label: found ? found.label : '☀️ Día', isManual: true };
    }
    const h = new Date().getHours();
    if (h >= 5 && h < 8) return { id: 'dawn', label: '🌅 Amanecer', isManual: false };
    if (h >= 8 && h < 17) return { id: 'day', label: '☀️ Día', isManual: false };
    if (h >= 17 && h < 20) return { id: 'dusk', label: '🌆 Atardecer', isManual: false };
    return { id: 'night', label: '🌙 Noche', isManual: false };
  }

  function currentSeason() {
    const m = new Date().getMonth();
    if (m >= 8 && m <= 10) return { id: 'primavera', label: '🌸 Primavera andina' };
    if (m >= 11 || m <= 1) return { id: 'verano', label: '☀️ Temporada de lluvias' };
    if (m >= 2 && m <= 4) return { id: 'otono', label: '🍂 Otoño andino' };
    return { id: 'invierno', label: '❄️ Temporada seca' };
  }

  function currentWeather() {
    const allDone = state.missions.length > 0 && state.missions.every((m) => m.done);
    const workedToday = state.daily.blocks > 0 || state.missions.some((m) => m.done);
    if (state.user.streak >= 3 && workedToday) {
      return { id: 'rainbow', chip: '🌈 Arcoíris', caption: 'Tu constancia de 3+ días ilumina la cordillera.' };
    }
    if (allDone) {
      return { id: 'sun', chip: '☀️ Despejado', caption: 'Completaste tus misiones de hoy. Tu santuario brilla.' };
    }
    if (workedToday) {
      return { id: 'clear', chip: '⛅ Despejando', caption: 'Ya avanzaste hoy. Cada bloque nutre tu ecosistema.' };
    }
    return { id: 'fog', chip: '🌫️ Niebla suave', caption: 'Hoy aún no avanzas. Un bloque de 5 minutos disipa la niebla sin culpa.' };
  }

  function unlockedSpeciesCount() {
    const earth = state.biome.earth || 0;
    let count = 1;
    if (earth >= 40) count += 1;
    if (earth >= 80) count += 1;
    if (earth >= 140) count += 1;
    if (state.stats.blocks >= 3) count += 1;
    if (state.user.streak >= 7) count += 1;
    if (earth >= 240) count += 1;
    return Math.min(7, count);
  }

  function unlockedFloraZoneCount(earth) {
    let count = 1;
    if (earth >= 40) count += 1;
    if (earth >= 100) count += 1;
    return count;
  }

  function unlockedFaunaZoneCount(earth) {
    const primary = (state.profile && state.profile.guardian) || 'alpaca';
    let count = 1;
    if (state.stats.blocks >= 3 || primary === 'vicuna') count += 1;
    if (unlockedSpeciesCount() >= 4 || earth >= 160 || primary === 'oso') count += 1;
    if (state.user.streak >= 7 || earth >= 260 || primary === 'condor') count += 1;
    return Math.min(4, count);
  }

  /* ---------------- Lluvia animada y partículas estacionales ---------------- */
  function renderSeasonParticles(seasonId) {
    const container = $('#blSeasonParticles');
    if (!container || container.dataset.season === seasonId) return;
    container.dataset.season = seasonId;

    const count = 12;
    const spans = [];
    for (let i = 0; i < count; i += 1) {
      const left = (5 + ((i * 8.3 + (i % 3) * 4) % 90)).toFixed(1);
      const top = (6 + ((i * 13.7) % 62)).toFixed(1);
      const delay = ((i * 0.65) % 4.2).toFixed(2);
      const dur = (5.2 + (i % 4) * 1.1).toFixed(2);
      const size = (0.85 + (i % 3) * 0.22).toFixed(2);
      const variant = i % 2;
      spans.push(
        `<span class="bl-sp v${variant}" style="left:${left}%;top:${top}%;--sp-delay:-${delay}s;--sp-dur:${dur}s;--sp-scale:${size}"></span>`
      );
    }
    container.innerHTML = spans.join('');
  }

  function spawnRainAnimation() {
    const rainEl = $('#blRain');
    const scene = $('#blScene');
    if (!rainEl || !scene) return;

    rainEl.innerHTML = '';
    const drops = 26;
    for (let i = 0; i < drops; i += 1) {
      const drop = document.createElement('span');
      drop.className = 'bl-drop';
      drop.style.left = `${4 + Math.random() * 92}%`;
      drop.style.animationDelay = `${(Math.random() * 0.75).toFixed(2)}s`;
      drop.style.animationDuration = `${(0.75 + Math.random() * 0.45).toFixed(2)}s`;
      rainEl.appendChild(drop);
    }

    scene.classList.remove('watering');
    // Forzar reflow para reiniciar la animación si el usuario riega seguido
    void scene.offsetWidth;
    scene.classList.add('watering');

    setTimeout(() => {
      scene.classList.remove('watering');
      rainEl.innerHTML = '';
    }, 1900);
  }

  function showAnimalReaction(btn, animalKey) {
    const scene = $('#blScene');
    const bubble = $('#blBubble');
    if (!scene || !bubble) return;

    // Salto elástico del animal
    btn.classList.remove('happy-hop');
    void btn.offsetWidth;
    btn.classList.add('happy-hop');
    setTimeout(() => btn.classList.remove('happy-hop'), 700);

    // Destellos sobre el animal
    const sparkles = $('#blSparkles');
    if (sparkles) {
      const rect = btn.getBoundingClientRect();
      const sceneRect = scene.getBoundingClientRect();
      const cx = ((rect.left + rect.width / 2 - sceneRect.left) / sceneRect.width) * 100;
      const cy = ((rect.top - sceneRect.top) / sceneRect.height) * 100;
      for (let i = 0; i < 4; i += 1) {
        const sp = document.createElement('span');
        sp.className = 'bl-sparkle';
        sp.textContent = i % 2 === 0 ? '✦' : '✨';
        sp.style.left = `${Math.max(8, Math.min(92, cx + (Math.random() * 10 - 5)))}%`;
        sp.style.top = `${Math.max(12, Math.min(82, cy + (Math.random() * 8 - 4)))}%`;
        sp.style.animationDelay = `${i * 70}ms`;
        sparkles.appendChild(sp);
        setTimeout(() => sp.remove(), 950);
      }
    }

    // Mensaje cálido sin culpa
    const msgs = ANIMAL_MESSAGES[animalKey] || ANIMAL_MESSAGES.alpaca;
    const pick = msgs[Math.floor(Math.random() * msgs.length)];
    const label = GUARDIAN_NAMES[animalKey] || 'Guardián';
    bubble.innerHTML = `<strong>${label}:</strong> ${pick}`;

    const rect = btn.getBoundingClientRect();
    const sceneRect = scene.getBoundingClientRect();
    const leftPct = Math.max(22, Math.min(78, ((rect.left + rect.width / 2 - sceneRect.left) / sceneRect.width) * 100));
    const topPx = Math.max(12, rect.top - sceneRect.top - 52);
    bubble.style.left = `${leftPct}%`;
    bubble.style.top = `${topPx}px`;
    bubble.classList.add('show');

    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.remove('show'), 3600);

    const pitchMap = { alpaca: 523.25, vicuna: 587.33, oso: 392.0, condor: 659.25 };
    playSoftChime(pitchMap[animalKey] || 523.25, 'triangle', 0.22);
  }

  /* ---------------- Render principal de la escena ---------------- */
  function renderBiomeScene(overrideEarth = null) {
    const realEarth = state.biome.earth || 0;
    const earth = overrideEarth !== null ? overrideEarth : realEarth;
    const isPreview = overrideEarth !== null && overrideEarth !== realEarth;
    const scene = $('#blScene');
    const plantsEl = $('#blPlants');
    const faunaEl = $('#blFauna');
    const condorEl = $('#blCondor');
    const weather = currentWeather();
    const season = currentSeason();
    const timeOfDay = currentTimeOfDay();
    const seedKey = (state.profile && state.profile.seed) || 'cantuta';

    if (scene) {
      scene.dataset.weather = weather.id;
      scene.dataset.season = season.id;
      scene.dataset.time = timeOfDay.id;
      scene.classList.toggle('lush', earth >= 140);
    }
    renderSeasonParticles(season.id);

    // Sincronizar también la miniatura del Dashboard
    const dashPreview = $('#dashBiomePreview');
    if (dashPreview) {
      dashPreview.dataset.weather = weather.id;
      dashPreview.dataset.season = season.id;
      dashPreview.dataset.time = timeOfDay.id;
    }

    if ($('#blWeatherChip')) $('#blWeatherChip').textContent = weather.chip;
    if ($('#blSeasonChip')) $('#blSeasonChip').textContent = season.label;
    if ($('#blTimeChip')) {
      $('#blTimeChip').textContent = timeOfDay.label;
      $('#blTimeChip').title = 'Toca para cambiar la hora del cielo (Auto / Amanecer / Día / Atardecer / Noche)';
    }
    if ($('#blCaption')) $('#blCaption').textContent = weather.caption;
    if ($('#previewWeather')) $('#previewWeather').textContent = weather.chip;

    // Cóndor andino en SVG con vuelo real al desbloquearse
    if (condorEl) {
      if (!condorEl.dataset.svgReady) {
        condorEl.innerHTML = getCondorSvg();
        condorEl.dataset.svgReady = '1';
      }
      const unlockedCondor = state.user.streak >= 7 || earth >= 260;
      condorEl.classList.toggle('on', unlockedCondor);
      condorEl.classList.toggle('locked', !unlockedCondor);
    }
    const condorDaysLeft = Math.max(0, 7 - state.user.streak);
    if ($('#condorHint')) {
      $('#condorHint').textContent =
        state.user.streak >= 7 ? '¡Desbloqueado!' : `Te faltan ${condorDaysLeft} días.`;
    }
    if ($('#condorSummaryHint')) {
      $('#condorSummaryHint').textContent =
        state.user.streak >= 7 ? 'Cóndor activo' : `Cóndor: faltan ${condorDaysLeft} d`;
    }

    // Flora distribuida orgánicamente por etapas y profundidad
    if (plantsEl) {
      const mainStage = earth >= 200 ? 2 : earth >= 60 ? 1 : 0;
      const alt1 = seedKey === 'cantuta' ? 'queñual' : 'cantuta';
      const alt2 = seedKey === 'chachacoma' ? 'cantuta' : 'chachacoma';

      const slots = [
        { at: 0, species: 'ichu', stage: 0, left: 8, bottom: 20, size: 34, delay: 0.2 },
        { at: 0, species: seedKey, stage: mainStage, left: 22, bottom: 18, size: mainStage === 0 ? 44 : mainStage === 1 ? 62 : 82, delay: 0.0 },
        { at: 20, species: 'wildflower', stage: 0, left: 36, bottom: 14, size: 32, delay: 1.1 },
        { at: 40, species: alt2, stage: earth >= 140 ? 2 : 1, left: 50, bottom: 26, size: earth >= 140 ? 68 : 52, delay: 0.6 },
        { at: 80, species: 'ichu', stage: 0, left: 62, bottom: 22, size: 36, delay: 1.7 },
        { at: 100, species: alt1, stage: earth >= 220 ? 2 : 1, left: 74, bottom: 28, size: earth >= 220 ? 86 : 64, delay: 0.9 },
        { at: 140, species: 'wildflower', stage: 0, left: 15, bottom: 12, size: 34, delay: 1.4 },
        { at: 180, species: seedKey, stage: 2, left: 86, bottom: 20, size: 78, delay: 0.4 },
        { at: 240, species: 'queñual', stage: 2, left: 6, bottom: 32, size: 90, delay: 1.9 },
      ];

      const visible = slots.filter((p) => earth >= p.at);
      plantsEl.innerHTML = visible
        .map(
          (p, idx) => `
          <div class="bl-plant on" data-stage="${p.stage}" style="left:${p.left}%;bottom:${p.bottom}px;width:${p.size}px;--sway-delay:${p.delay}s;--pop-delay:${idx * 55}ms">
            <i>${getPlantSvg(p.species, p.stage)}</i>
          </div>`
        )
        .join('');
    }

    // Fauna distribuida sin solaparse + botones interactivos
    if (faunaEl) {
      const primary = (state.profile && state.profile.guardian) || 'alpaca';
      const animals = [{ key: primary === 'condor' ? 'alpaca' : primary, left: 30, bottom: 10, rx: '34px', size: 62 }];

      if (state.stats.blocks >= 3 && primary !== 'vicuna') {
        animals.push({ key: 'vicuna', left: 56, bottom: 18, rx: '-28px', size: 58 });
      }
      if ((unlockedSpeciesCount() >= 4 || earth >= 160) && primary !== 'oso') {
        animals.push({ key: 'oso', left: 12, bottom: 16, rx: '24px', size: 62 });
      }

      faunaEl.innerHTML = animals
        .map(
          (a, i) => `
          <button type="button" class="bl-animal" data-animal="${a.key}" aria-label="Saludar a ${GUARDIAN_NAMES[a.key] || a.key}" title="Toca para saludar" style="left:${a.left}%;bottom:${a.bottom}px;width:${a.size}px;--rx:${a.rx};--roam-delay:${i * -4}s">
            ${getAnimalSvg(a.key)}
          </button>`
        )
        .join('');
    }

    const range = $('#growthRange');
    const clampedEarth = Math.min(320, earth);
    if (range && Number(range.value) !== clampedEarth) range.value = String(clampedEarth);
    if ($('#growthLabel')) $('#growthLabel').textContent = `${earth} puntos Tierra`;
    if ($('#realEarthBadge')) $('#realEarthBadge').textContent = `${realEarth} pts reales`;
    $('#previewModeTag')?.classList.toggle('hidden', !isPreview);
    $('#growthResetBtn')?.classList.toggle('hidden', !isPreview);

    // Stepper conectado de etapas (.bl-stages) con íconos SVG
    const stagesEl = $('#blStages');
    if (stagesEl) {
      let currentIdx = 0;
      STAGES.forEach((st, i) => {
        if (earth >= st.at) currentIdx = i;
      });
      let stepperPct = 0;
      if (earth >= STAGES[STAGES.length - 1].at) {
        stepperPct = 100;
      } else {
        for (let i = 0; i < STAGES.length - 1; i += 1) {
          if (earth >= STAGES[i].at && earth < STAGES[i + 1].at) {
            const seg = (earth - STAGES[i].at) / (STAGES[i + 1].at - STAGES[i].at);
            stepperPct = ((i + seg) / (STAGES.length - 1)) * 100;
            break;
          }
        }
      }
      stagesEl.style.setProperty('--stepper-pct', `${stepperPct.toFixed(1)}%`);
      stagesEl.innerHTML = `
        <div class="bl-stages-track" aria-hidden="true"><div class="bl-stages-fill"></div></div>
        ${STAGES.map((st, i) => {
          const reached = earth >= st.at;
          const isCurrent = i === currentIdx;
          return `
            <button type="button" class="bl-stage ${reached ? 'reached' : ''} ${isCurrent ? 'current' : ''}" data-stage-at="${st.at}" title="Previsualizar etapa ${st.label} (${st.at} pts)">
              <span class="bl-stage-node">${getStageSvg(st.id)}</span>
              <strong>${st.label}</strong>
              <small>${st.at} pts</small>
            </button>`;
        }).join('')}
      `;
    }

    // Badges de progreso real en tarjetas de zona
    if ($('#zoneFloraBadge')) {
      $('#zoneFloraBadge').textContent = `${unlockedFloraZoneCount(realEarth)} / 3 especies descubiertas`;
    }
    if ($('#zoneFaunaBadge')) {
      $('#zoneFaunaBadge').textContent = `${unlockedFaunaZoneCount(realEarth)} / 4 guardianes activos`;
    }
  }

  async function renderBiome({ onAfterWater = () => {} } = {}) {
    renderBiomeScene();
    const drops = state.biome.drops || 0;
    if ($('#biomeDrops')) $('#biomeDrops').textContent = drops;
    if ($('#biomeEarth')) $('#biomeEarth').textContent = state.biome.earth;
    if ($('#biomeSpecies')) $('#biomeSpecies').textContent = `${unlockedSpeciesCount()} / 7`;
    if ($('#biomeStreak')) $('#biomeStreak').textContent = state.user.streak;

    const pct = Math.min(100, Math.round(((state.biome.earth || 0) / 320) * 100));
    if ($('#biomeFill')) $('#biomeFill').style.width = `${pct}%`;

    const waterBtn = $('#waterBiomeBtn');
    if (waterBtn) {
      waterBtn.disabled = drops < 20;
      waterBtn.textContent = drops >= 20 ? '💧 Regar santuario (-20 💧)' : `💧 Regar (${drops} / 20 💧)`;
    }
    if ($('#waterStatusText')) {
      const missing = Math.max(0, 20 - drops);
      $('#waterStatusText').textContent =
        drops >= 20
          ? `Listo para regar · Tienes ${drops} 💧 (+25 pts Tierra)`
          : `Te faltan ${missing} 💧 (${drops} / 20 💧 para el próximo riego)`;
    }
    if ($('#waterDropFill')) {
      $('#waterDropFill').style.width = `${Math.min(100, Math.round((drops / 20) * 100))}%`;
    }

    // Sincronizar barra de reto colectivo con ecoService
    const metrics = await ecoService.fetchImpactMetrics();
    const hours = Math.max(metrics.verifiedHours, state.biome.collectiveHours || 0);
    const goal = metrics.challengeGoalHours || 150;
    const collectivePct = Math.min(100, Math.round((hours / goal) * 100));
    if ($('#collectiveText')) $('#collectiveText').textContent = `${hours.toFixed(1)} / ${goal} h`;
    if ($('#collectiveFill')) $('#collectiveFill').style.width = `${collectivePct}%`;
    if ($('#zoneEcoBadge')) $('#zoneEcoBadge').textContent = `${collectivePct}% del reto (${hours.toFixed(1)} / ${goal} h)`;
  }

  function initBiomeModule({ onWatered = () => {} } = {}) {
    // Riego con lluvia animada, ondas en laguna y sonido suave
    $('#waterBiomeBtn')?.addEventListener('click', () => {
      if ((state.biome.drops || 0) < 20) {
        toast('Necesitas 20 gotas de riego. Completa bloques o misiones para ganar más.');
        return;
      }
      state.biome.drops -= 20;
      state.biome.earth = (state.biome.earth || 0) + 25;
      state.biome.waters = (state.biome.waters || 0) + 1;
      saveState();

      spawnRainAnimation();
      playWaterSound();
      toast('💧 ¡Santuario regado! +25 Puntos Tierra.');
      renderBiome();
      onWatered();
    });

    // Selector táctil de hora del día (Auto -> Amanecer -> Día -> Atardecer -> Noche)
    $('#blTimeChip')?.addEventListener('click', () => {
      const idx = TIME_MODES.findIndex((t) => t.id === manualTimeOverride);
      const next = TIME_MODES[(idx + 1) % TIME_MODES.length];
      manualTimeOverride = next.id;
      renderBiomeScene();
      playSoftChime(493.88, 'sine', 0.16);
    });

    // Micro-interacción táctil al tocar cualquier guardián (fauna o cóndor)
    $('#blFauna')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.bl-animal');
      if (!btn) return;
      showAnimalReaction(btn, btn.dataset.animal);
    });

    $('#blCondor')?.addEventListener('click', (e) => {
      const condor = e.currentTarget;
      showAnimalReaction(condor, 'condor');
    });

    $('#growthRange')?.addEventListener('input', (e) => {
      if (growthAnim) {
        clearInterval(growthAnim);
        growthAnim = null;
        if ($('#growthPlay')) $('#growthPlay').textContent = '▶ Ver crecimiento';
      }
      renderBiomeScene(Number(e.target.value));
    });

    $('#growthResetBtn')?.addEventListener('click', () => {
      if (growthAnim) {
        clearInterval(growthAnim);
        growthAnim = null;
        if ($('#growthPlay')) $('#growthPlay').textContent = '▶ Ver crecimiento';
      }
      renderBiomeScene();
    });

    $('#blStages')?.addEventListener('click', (e) => {
      const stageBtn = e.target.closest('.bl-stage[data-stage-at]');
      if (!stageBtn) return;
      if (growthAnim) {
        clearInterval(growthAnim);
        growthAnim = null;
        if ($('#growthPlay')) $('#growthPlay').textContent = '▶ Ver crecimiento';
      }
      const targetPts = Number(stageBtn.dataset.stageAt || 0);
      renderBiomeScene(targetPts);
    });

    $('#growthPlay')?.addEventListener('click', () => {
      const btn = $('#growthPlay');
      if (growthAnim) {
        clearInterval(growthAnim);
        growthAnim = null;
        if (btn) btn.textContent = '▶ Ver crecimiento';
        renderBiomeScene();
        return;
      }
      let val = 0;
      if (btn) btn.textContent = '⏹ Detener';
      renderBiomeScene(0);
      growthAnim = setInterval(() => {
        val += 20;
        if (val > 320) {
          clearInterval(growthAnim);
          growthAnim = null;
          if (btn) btn.textContent = '▶ Ver crecimiento';
          renderBiomeScene();
          return;
        }
        renderBiomeScene(val);
      }, 280);
    });

    // Sub-pestañas: Mi Santuario | Mi Progreso
    $('#subtabSantuario')?.addEventListener('click', () => {
      $('#subtabSantuario').classList.add('active');
      $('#subtabSantuario').setAttribute('aria-selected', 'true');
      $('#subtabProgreso').classList.remove('active');
      $('#subtabProgreso').setAttribute('aria-selected', 'false');
      $('#santuarioSubView')?.classList.remove('hidden');
      $('#progresoSubView')?.classList.add('hidden');
      window.dispatchEvent(new CustomEvent('syncro:biome-subtab', { detail: { subtab: 'sanctuary' } }));
    });

    $('#subtabProgreso')?.addEventListener('click', () => {
      $('#subtabProgreso').classList.add('active');
      $('#subtabProgreso').setAttribute('aria-selected', 'true');
      $('#subtabSantuario').classList.remove('active');
      $('#subtabSantuario').setAttribute('aria-selected', 'false');
      $('#progresoSubView')?.classList.remove('hidden');
      $('#santuarioSubView')?.classList.add('hidden');
      window.dispatchEvent(new CustomEvent('syncro:biome-subtab', { detail: { subtab: 'progress' } }));
    });

    // Fichas botánicas / fauna / transparencia
    $$('[data-fichas]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.fichas;
        if (kind === 'flora') {
          openInfo(
            'Zona botánica andina',
            FLORA_FICHAS.map((f) => `<p><strong>${f.icon} ${f.name}:</strong> ${f.desc}</p>`).join('')
          );
        } else if (kind === 'fauna') {
          openInfo(
            'Refugio de fauna local',
            FAUNA_FICHAS.map((f) => `<p><strong>${f.icon} ${f.name}:</strong> ${f.desc}</p>`).join('')
          );
        } else {
          openInfo(
            'Conservación responsable',
            '<p>Cada meta colectiva de horas verificadas se traduce en conservación financiada junto a aliados ambientales como ARBIO Perú. Los comprobantes auditables se publican en el panel de transparencia.</p>'
          );
        }
      });
    });

    $$('[data-transp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.transp;
        if (k === 'arbio') {
          openInfo('Comprobante del Reto', '<p>Al completar las 150 horas colectivas verificadas, publicaremos aquí el certificado auditable emitido por ARBIO Perú.</p>');
        } else if (k === 'geo') {
          openInfo('Santuario Virtual', '<p>Tu progreso personal en el Santuario Andino refleja tus hábitos reales de enfoque y descanso saludable.</p>');
        } else {
          openInfo('Fondo ESG Comercial', '<p>El 10% de las suscripciones SYNCRO Pro y licencias institucionales B2B se destina directamente a proyectos de reforestación verificable.</p>');
        }
      });
    });
  }

  // src/modules/calendar.js
  var DAYS = ["Lun", "Mar", "Mi\xE9", "Jue", "Vie", "S\xE1b", "Dom"];
  var HOURS = [8, 10, 12, 14, 16, 18, 20];
  var selectedMissionId = null;
  var selectedDayIdx = dayIdx();
  var fullWeekMode = false;
  function getLowEnergyHours() {
    const pref = state.profile.schedule;
    if (pref === "manana") return [18, 20];
    if (pref === "tarde") return [8, 20];
    if (pref === "noche") return [8, 10];
    return [14];
  }
  function getPeakHours() {
    const pref = state.profile.schedule;
    if (pref === "manana") return [8, 10];
    if (pref === "tarde") return [14, 16];
    if (pref === "noche") return [18, 20];
    return [10, 16];
  }
  function renderCalTray() {
    const tray = $("#calTray");
    if (!tray) return;
    const openMissions = state.missions.filter((m) => !m.done);
    tray.innerHTML = openMissions.length ? openMissions.map(
      (m) => `
        <button type="button" class="cal-chip ${selectedMissionId === m.id ? "selected" : ""}" draggable="true" data-mid="${m.id}">
          \u{1F3AF} ${esc(m.title)}
        </button>`
    ).join("") : '<span class="muted small">Todas tus misiones de hoy est\xE1n completadas.</span>';
  }
  function renderCalendar() {
    const grid = $("#calGrid");
    const scrollWrap = grid?.closest(".cal-scroll");
    const dayChips = $("#calDayChips");
    if (!grid) return;
    renderCalTray();
    const now = /* @__PURE__ */ new Date();
    const todayIdx = dayIdx();
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayIdx);
    if (dayChips) {
      dayChips.innerHTML = DAYS.map((d, idx) => {
        const dateNum = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx).getDate();
        const cls = ["cal-day-pill", todayIdx === idx ? "today" : "", selectedDayIdx === idx ? "active" : ""].filter(Boolean).join(" ");
        return `<button type="button" class="${cls}" data-day-idx="${idx}" role="tab" aria-selected="${selectedDayIdx === idx}"><span>${d}</span><strong>${dateNum}</strong></button>`;
      }).join("");
      requestAnimationFrame(() => {
        dayChips.querySelector(".cal-day-pill.active")?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      });
    }
    const lowHours = getLowEnergyHours();
    const peakHours = getPeakHours();
    const isMobileDay = window.innerWidth <= 768 && !fullWeekMode;
    const visibleDays = isMobileDay ? [selectedDayIdx] : [0, 1, 2, 3, 4, 5, 6];
    grid.classList.toggle("mode-day", isMobileDay);
    if (scrollWrap) scrollWrap.classList.toggle("mode-day-active", isMobileDay);
    let html = `<div class="cal-head"></div>${visibleDays.map((d) => {
      const dateNum = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + d).getDate();
      return `<div class="cal-head ${todayIdx === d ? "today" : ""}">${DAYS[d]}<small>${dateNum}</small></div>`;
    }).join("")}`;
    HOURS.forEach((h) => {
      html += `<div class="cal-hour">${String(h).padStart(2, "0")}:00</div>`;
      visibleDays.forEach((d) => {
        const slot = (state.calendar.slots || []).find((s) => s.day === d && s.hour === h);
        const isLow = lowHours.includes(h);
        const isPeak = peakHours.includes(h);
        const cls = ["cal-cell", isLow ? "low" : "", isPeak ? "peak" : "", todayIdx === d ? "today-col" : "", selectedMissionId ? "armed" : "", slot?.done ? "done" : ""].filter(Boolean).join(" ");
        html += `
        <div class="${cls}" data-day="${d}" data-hour="${h}" tabindex="0" role="gridcell">
          ${slot ? `<div class="cal-block ${slot.done ? "done" : ""}"><span class="cb-title">${esc(slot.title)}</span><button type="button" class="cal-rm" data-rm-slot="${d}-${h}" aria-label="Quitar">\xD7</button></div>` : ""}
        </div>`;
      });
    });
    grid.style.gridTemplateColumns = isMobileDay ? "56px 1fr" : `54px repeat(${visibleDays.length}, minmax(84px, 1fr))`;
    grid.innerHTML = html;
    renderHeatmap();
  }
  function renderHeatmap() {
    const grid = $("#heatGrid");
    const totalEl = $("#heatTotal");
    if (!grid) return;
    const cells = [];
    const today = /* @__PURE__ */ new Date();
    let activeDays = 0;
    for (let i = 83; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 864e5);
      const k = keyOf(d);
      const count = state.history[k] || 0;
      if (count > 0) activeDays += 1;
      const icon = count === 0 ? "\xB7" : count === 1 ? "\u{1F331}" : count === 2 ? "\u{1F33F}" : count === 3 ? "\u{1F337}" : "\u{1F33A}";
      cells.push(`<span class="heat-cell lvl-${Math.min(4, count)}" title="${k}: ${count} actividad(es)">${icon}</span>`);
    }
    grid.innerHTML = cells.join("");
    if (totalEl) totalEl.textContent = `${activeDays} d\xEDas activos en las \xFAltimas 12 semanas`;
  }
  function markSlotsDone(missionId) {
    (state.calendar.slots || []).forEach((s) => {
      if (s.missionId === missionId) s.done = true;
    });
  }
  function assignSlot(day, hour, missionId) {
    const m = state.missions.find((x) => x.id === missionId);
    if (!m) return;
    state.calendar.slots = (state.calendar.slots || []).filter((s) => !(s.day === day && s.hour === hour));
    state.calendar.slots.push({ day, hour, missionId: m.id, title: m.title, done: m.done });
    selectedMissionId = null;
    saveState();
    renderCalendar();
    toast(`Programado: "${m.title}" el ${DAYS[day]} a las ${String(hour).padStart(2, "0")}:00.`);
  }
  function exportICS() {
    const slots = state.calendar.slots || [];
    if (!slots.length) {
      toast("Programa al menos un bloque en el calendario antes de exportar.");
      return;
    }
    const now = /* @__PURE__ */ new Date();
    const mondayOffset = (now.getDay() + 6) % 7;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);
    const fmtICS = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    const events = slots.map((s, idx) => {
      const start = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + s.day, s.hour, 0, 0);
      const end = new Date(start.getTime() + 50 * 6e4);
      return [
        "BEGIN:VEVENT",
        `UID:syncro-${idx}-${Date.now()}@syncro.app`,
        `DTSTAMP:${fmtICS(/* @__PURE__ */ new Date())}`,
        `DTSTART:${fmtICS(start)}`,
        `DTEND:${fmtICS(end)}`,
        `SUMMARY:SYNCRO \xB7 ${s.title}`,
        "DESCRIPTION:Bloque de enfoque programado con SYNCRO.",
        "END:VEVENT"
      ].join("\r\n");
    });
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SYNCRO//Study Calendar//ES", ...events, "END:VCALENDAR"].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `syncro-calendario-${keyOf()}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1e3);
    toast("Calendario exportado (.ics).");
  }
  function initCalendarModule() {
    $("#calTray")?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-mid]");
      if (!chip) return;
      selectedMissionId = selectedMissionId === chip.dataset.mid ? null : chip.dataset.mid;
      renderCalendar();
    });
    $("#calTray")?.addEventListener("dragstart", (e) => {
      const chip = e.target.closest("[data-mid]");
      if (!chip) return;
      e.dataTransfer?.setData("text/plain", chip.dataset.mid);
      selectedMissionId = chip.dataset.mid;
    });
    $("#calGrid")?.addEventListener("dragover", (e) => {
      if (e.target.closest(".cal-cell")) e.preventDefault();
    });
    $("#calGrid")?.addEventListener("drop", (e) => {
      const cell = e.target.closest(".cal-cell");
      if (!cell) return;
      e.preventDefault();
      const mid = e.dataTransfer?.getData("text/plain") || selectedMissionId;
      if (mid) assignSlot(Number(cell.dataset.day), Number(cell.dataset.hour), mid);
    });
    $("#calGrid")?.addEventListener("click", (e) => {
      const rm = e.target.closest("[data-rm-slot]");
      if (rm) {
        const [d, h] = rm.dataset.rmSlot.split("-").map(Number);
        state.calendar.slots = (state.calendar.slots || []).filter((s) => !(s.day === d && s.hour === h));
        saveState();
        renderCalendar();
        return;
      }
      const cell = e.target.closest(".cal-cell");
      if (cell && selectedMissionId) {
        assignSlot(Number(cell.dataset.day), Number(cell.dataset.hour), selectedMissionId);
      }
    });
    $("#calDayChips")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-day-idx]");
      if (!btn) return;
      selectedDayIdx = Number(btn.dataset.dayIdx);
      renderCalendar();
    });
    $("#calPrevDay")?.addEventListener("click", () => {
      selectedDayIdx = (selectedDayIdx + 6) % 7;
      renderCalendar();
    });
    $("#calNextDay")?.addEventListener("click", () => {
      selectedDayIdx = (selectedDayIdx + 1) % 7;
      renderCalendar();
    });
    $("#calToggleMode")?.addEventListener("click", () => {
      fullWeekMode = !fullWeekMode;
      const btn = $("#calToggleMode");
      if (btn) btn.textContent = fullWeekMode ? "\u{1F4C5} Ver d\xEDa" : "\u{1F4C6} Ver semana completa";
      renderCalendar();
    });
    $("#calAutoPlan")?.addEventListener("click", () => {
      const openMissions = state.missions.filter((m) => !m.done);
      if (!openMissions.length) {
        toast("A\xF1ade primero alguna misi\xF3n para planificar tu semana.");
        return;
      }
      const peak = getPeakHours();
      openMissions.forEach((m, idx) => {
        const d = (dayIdx() + idx) % 7;
        const h = peak[idx % peak.length] || 10;
        state.calendar.slots = (state.calendar.slots || []).filter((s) => !(s.day === d && s.hour === h));
        state.calendar.slots.push({ day: d, hour: h, missionId: m.id, title: m.title, done: false });
      });
      saveState();
      renderCalendar();
      toast("\u2728 Semana planificada en tus horarios de mejor energ\xEDa.");
    });
    let calResizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(calResizeTimer);
      calResizeTimer = setTimeout(() => {
        if ($("#view-calendar")?.classList.contains("active")) renderCalendar();
      }, 120);
    });
    $("#calExportIcs")?.addEventListener("click", exportICS);
    $("#calExportGoogle")?.addEventListener("click", () => {
      const first = (state.calendar.slots || [])[0];
      const title = encodeURIComponent(first ? `SYNCRO \xB7 ${first.title}` : "Bloque de enfoque SYNCRO");
      window.open(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}`, "_blank", "noopener");
    });
  }

  // src/modules/journal.js
  var DB_NAME = "syncro_journal_db";
  var DB_VER = 1;
  var STORE_KEYS = "keys";
  var STORE_NOTES = "notes";
  var dbPromise = null;
  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KEYS)) db.createObjectStore(STORE_KEYS);
        if (!db.objectStoreNames.contains(STORE_NOTES)) db.createObjectStore(STORE_NOTES, { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }
  async function getCryptoKey() {
    const db = await openDB();
    const existing = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_KEYS, "readonly");
      const req = tx.objectStore(STORE_KEYS).get("master");
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    if (existing) return existing;
    const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_KEYS, "readwrite");
      tx.objectStore(STORE_KEYS).put(key, "master");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return key;
  }
  var Journal = {
    ok() {
      return typeof indexedDB !== "undefined" && Boolean(crypto?.subtle);
    },
    async add({ text, energy, mood }) {
      if (!this.ok() || !text?.trim()) return null;
      const key = await getCryptoKey();
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text.trim()));
      const record = {
        id: "j_" + Date.now().toString(36),
        ts: Date.now(),
        date: keyOf(),
        energy: Number(energy || 5),
        mood: mood || "tranquilo",
        iv: Array.from(iv),
        ct: Array.from(new Uint8Array(ct))
      };
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NOTES, "readwrite");
        tx.objectStore(STORE_NOTES).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return record;
    },
    async all() {
      if (!this.ok()) return [];
      const db = await openDB();
      const key = await getCryptoKey();
      const raw = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NOTES, "readonly");
        const req = tx.objectStore(STORE_NOTES).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      const out = [];
      for (const r of raw.sort((a, b) => b.ts - a.ts)) {
        try {
          const pt = await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: new Uint8Array(r.iv) },
            key,
            new Uint8Array(r.ct)
          );
          out.push({ ...r, text: new TextDecoder().decode(pt) });
        } catch {
        }
      }
      return out;
    },
    async clear() {
      if (!this.ok()) return;
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NOTES, "readwrite");
        tx.objectStore(STORE_NOTES).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  };
  async function renderJournalTimeline() {
    const spark = $("#moodSpark");
    const insightsEl = $("#journalInsights");
    const listEl = $("#journalList");
    if (!spark || !listEl) return;
    const logs = (state.moodLogs || []).slice(-14);
    spark.innerHTML = logs.length ? logs.map(
      (l) => `<span class="spark-bar" style="height:${Math.max(14, l.energy * 10)}%" title="${esc(l.date)} \xB7 Energ\xEDa ${l.energy}/10 (${esc(l.mood || "")})"></span>`
    ).join("") : '<p class="muted small">Completa tu primer check-in para ver tu curva emocional aqu\xED.</p>';
    let entries = [];
    if (Journal.ok()) {
      try {
        entries = await Journal.all();
      } catch {
        entries = [];
      }
    }
    if (insightsEl) {
      const analysis = aiService.analyzeJournalPatterns(entries, {
        optIn: Boolean(state.profile.journalAiOptIn)
      });
      insightsEl.innerHTML = `<p class="muted small" style="margin:8px 0;">${analysis.optInRequired ? "\u{1F512} " : "\u2728 "}${esc(analysis.summary)}</p>`;
    }
    listEl.innerHTML = entries.length ? entries.slice(0, 12).map(
      (e) => `
          <li class="mood-item">
            <div class="mood-item-head">
              <strong>${esc(e.date)}</strong>
              <span class="pill">${esc(e.mood || "check-in")} \xB7 ${e.energy}/10</span>
            </div>
            <p>${esc(e.text)}</p>
          </li>`
    ).join("") : '<li class="muted small">A\xFAn no hay notas guardadas en tu diario cifrado.</li>';
  }

  // src/services/n8nService.js
  var SESSION_KEY2 = "syncro_n8n_session_v1";
  var PLACEHOLDER_RE = /PEGA_AQUI|TU_ENLACE|^\s*$/i;
  function newSessionId() {
    const rnd = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "").slice(0, 16) : Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    return `syncro_${rnd}`;
  }
  function extractReply(data) {
    if (data == null) return "";
    if (typeof data === "string") return data.trim();
    if (Array.isArray(data)) {
      return data.map(extractReply).filter(Boolean).join("\n\n");
    }
    if (typeof data === "object") {
      for (const key of ["output", "reply", "text", "message", "response", "answer"]) {
        if (typeof data[key] === "string" && data[key].trim()) return data[key].trim();
      }
      if (data.json) return extractReply(data.json);
      if (data.data) return extractReply(data.data);
    }
    return "";
  }
  var n8nService = {
    /** ¿Hay un enlace real configurado? */
    isConfigured() {
      const url = CONFIG.n8n.webhookUrl;
      return Boolean(CONFIG.n8n.enabled && url && !PLACEHOLDER_RE.test(url) && /^https?:\/\//i.test(url));
    },
    getSessionId() {
      try {
        let id = localStorage.getItem(SESSION_KEY2);
        if (!id) {
          id = newSessionId();
          localStorage.setItem(SESSION_KEY2, id);
        }
        return id;
      } catch {
        return this._memSession ||= newSessionId();
      }
    },
    resetSession() {
      try {
        localStorage.removeItem(SESSION_KEY2);
      } catch {
      }
      this._memSession = null;
      return this.getSessionId();
    },
    /**
     * Envía un mensaje al bot. Devuelve { ok, reply, error }.
     * error ∈ 'not_configured' | 'timeout' | 'network' | 'http_<status>' | 'empty'
     */
    async sendMessage(text, { source = "app", view = "" } = {}) {
      const clean = String(text || "").trim();
      if (!clean) return { ok: false, reply: "", error: "empty" };
      if (!this.isConfigured()) return { ok: false, reply: "", error: "not_configured" };
      const cfg = CONFIG.n8n;
      const sessionId = this.getSessionId();
      const payload = {
        action: "sendMessage",
        sessionId,
        chatInput: clean,
        message: clean,
        source
      };
      if (cfg.sendContext) {
        const ses = authService.getSession();
        payload.user = {
          id: ses?.id || null,
          name: ses?.name || "Invitado",
          plan: ses?.plan || "free",
          ...cfg.sendEmail && ses?.email ? { email: ses.email } : {}
        };
        payload.context = {
          view: view || null,
          locale: typeof navigator !== "undefined" && navigator.language || "es",
          page: typeof location !== "undefined" ? location.pathname : ""
        };
      }
      const headers = { "Content-Type": "application/json" };
      if (cfg.authHeaderName && cfg.authHeaderValue) headers[cfg.authHeaderName] = cfg.authHeaderValue;
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), cfg.timeoutMs) : null;
      try {
        const res = await fetch(cfg.webhookUrl, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
          signal: ctrl?.signal
        });
        if (!res.ok) return { ok: false, reply: "", error: `http_${res.status}` };
        const raw = await res.text();
        let data = raw;
        try {
          data = JSON.parse(raw);
        } catch {
        }
        const reply = extractReply(data);
        return reply ? { ok: true, reply, error: null } : { ok: false, reply: "", error: "empty" };
      } catch (err) {
        return { ok: false, reply: "", error: err?.name === "AbortError" ? "timeout" : "network" };
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
  };

  // src/modules/chatbot.js
  var HISTORY_KEY = "syncro_n8n_history_v1";
  var MAX_HISTORY = 40;
  var ERROR_TEXT = {
    not_configured: "El asistente a\xFAn no est\xE1 conectado. Falta pegar el enlace de n8n en n8n-config.js (WEBHOOK_URL).",
    timeout: "El asistente tard\xF3 demasiado en responder. Intenta de nuevo en un momento.",
    network: "No pude comunicarme con el asistente. Revisa tu conexi\xF3n (o que el CORS del webhook permita este dominio).",
    empty: "El asistente respondi\xF3 sin texto. Intenta reformular tu mensaje.",
    default: "Algo sali\xF3 mal al contactar al asistente. Intenta de nuevo."
  };
  function loadHistory() {
    try {
      const arr = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      return Array.isArray(arr) ? arr.filter((m) => m && typeof m.text === "string").slice(-MAX_HISTORY) : [];
    } catch {
      return [];
    }
  }
  function saveHistory(list) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(-MAX_HISTORY)));
    } catch {
    }
  }
  function el(tag, attrs = {}, text = "") {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") node.className = v;
      else node.setAttribute(k, v);
    }
    if (text) node.textContent = text;
    return node;
  }
  function isImageAvatar(val) {
    return typeof val === "string" && (/\.(png|jpe?g|webp|svg|gif)(\?.*)?$/i.test(val) || /^(\.?\/|https?:\/\/|data:image\/)/i.test(val));
  }
  function createAvatarContent(avatar, imgClass = "sbot-avatar-img") {
    if (isImageAvatar(avatar)) {
      return el("img", {
        class: imgClass,
        src: avatar,
        alt: "",
        decoding: "async"
      });
    }
    return document.createTextNode(avatar || "\u{1F331}");
  }
  function initChatbot({ surface = "app", getView = () => "" } = {}) {
    const cfg = CONFIG.n8n;
    if (!cfg.enabled) return;
    if (surface === "landing" && !cfg.showOnLanding) return;
    if (surface === "app" && !cfg.showOnApp) return;
    if (document.getElementById("sbotRoot")) return;
    let history = loadHistory();
    let busy = false;
    const root = el("div", { id: "sbotRoot", class: `sbot sbot--${surface}` });
    const backdrop = el("div", { class: "sbot-backdrop", hidden: "", "aria-hidden": "true" });
    const fab = el("button", {
      type: "button",
      class: "sbot-fab",
      "aria-label": `Abrir chat con ${cfg.botName}`,
      "aria-expanded": "false",
      "aria-controls": "sbotPanel"
    });
    const fabIco = el("span", { class: "sbot-fab-ico", "aria-hidden": "true" });
    fabIco.append(createAvatarContent(cfg.botAvatar, "sbot-fab-img"));
    const fabStatus = el("span", { class: "sbot-fab-status", "aria-hidden": "true" });
    fab.append(fabIco, fabStatus);
    const mobileTrigger = surface === "app" ? document.getElementById("mobileChatBtn") : null;
    if (mobileTrigger) {
      mobileTrigger.classList.remove("hidden");
      mobileTrigger.textContent = "";
      const mobWrap = el("span", { class: "sbot-mob-ico", "aria-hidden": "true" });
      mobWrap.append(createAvatarContent(cfg.botAvatar, "sbot-mob-img"));
      mobileTrigger.append(mobWrap);
      mobileTrigger.setAttribute("aria-label", `Abrir chat con ${cfg.botName}`);
      mobileTrigger.setAttribute("aria-expanded", "false");
    }
    const panel = el("section", {
      id: "sbotPanel",
      class: "sbot-panel",
      role: "dialog",
      "aria-label": `Chat con ${cfg.botName}`,
      hidden: ""
    });
    const head = el("header", { class: "sbot-head" });
    const headAvatar = el("span", { class: "sbot-avatar", "aria-hidden": "true" });
    headAvatar.append(createAvatarContent(cfg.botAvatar, "sbot-avatar-img"));
    head.append(headAvatar);
    const title = el("div", { class: "sbot-title" });
    title.append(el("strong", {}, cfg.botName), el("small", {}, "Asistente en l\xEDnea"));
    head.append(title);
    const resetBtn = el("button", { type: "button", class: "sbot-icon-btn", "aria-label": "Nueva conversaci\xF3n", title: "Nueva conversaci\xF3n" }, "\u21BA");
    const closeBtn = el("button", { type: "button", class: "sbot-icon-btn", "aria-label": "Cerrar chat", title: "Cerrar" }, "\u2715");
    head.append(resetBtn, closeBtn);
    const log = el("div", { class: "sbot-log", role: "log", "aria-live": "polite", "aria-relevant": "additions" });
    const chips = el("div", { class: "sbot-chips" });
    const form = el("form", { class: "sbot-form", autocomplete: "off" });
    const input = el("textarea", {
      class: "sbot-input",
      rows: "1",
      maxlength: "1000",
      placeholder: cfg.placeholder,
      "aria-label": "Mensaje para el asistente"
    });
    const sendBtn = el("button", { type: "submit", class: "sbot-send", "aria-label": "Enviar mensaje" }, "\u27A4");
    form.append(input, sendBtn);
    panel.append(head, log, chips, form);
    root.append(backdrop, fab, panel);
    document.body.appendChild(root);
    function addBubble(role, text, { persist = true } = {}) {
      const row = el("div", { class: `sbot-msg sbot-msg--${role}` });
      row.append(el("div", { class: "sbot-bubble" }, text));
      log.appendChild(row);
      log.scrollTop = log.scrollHeight;
      if (persist && role !== "error") {
        history.push({ role, text });
        saveHistory(history);
      }
      return row;
    }
    function renderInitial() {
      log.textContent = "";
      addBubble("bot", cfg.welcome, { persist: false });
      history.forEach((m) => addBubble(m.role === "user" ? "user" : "bot", m.text, { persist: false }));
      renderChips();
    }
    function renderChips() {
      chips.textContent = "";
      if (history.length || !cfg.quickReplies.length) return;
      cfg.quickReplies.forEach((q) => {
        const b = el("button", { type: "button", class: "sbot-chip" }, q);
        b.addEventListener("click", () => send(q));
        chips.appendChild(b);
      });
    }
    function setBusy(on) {
      busy = on;
      sendBtn.disabled = on;
      input.disabled = on;
      root.classList.toggle("is-busy", on);
    }
    function showTyping() {
      const row = el("div", { class: "sbot-msg sbot-msg--bot sbot-typing", "aria-label": "El asistente est\xE1 escribiendo" });
      const b = el("div", { class: "sbot-bubble" });
      for (let i = 0; i < 3; i++) b.appendChild(el("i"));
      row.appendChild(b);
      log.appendChild(row);
      log.scrollTop = log.scrollHeight;
      return row;
    }
    async function send(text) {
      const clean = String(text || "").trim();
      if (!clean || busy) return;
      chips.textContent = "";
      addBubble("user", clean);
      input.value = "";
      autoGrow();
      setBusy(true);
      const typing = showTyping();
      const res = await n8nService.sendMessage(clean, { source: surface, view: getView() });
      typing.remove();
      setBusy(false);
      if (res.ok) addBubble("bot", res.reply);
      else addBubble("error", ERROR_TEXT[res.error] || ERROR_TEXT.default);
      input.focus();
    }
    function autoGrow() {
      input.style.height = "auto";
      input.style.height = Math.min(input.scrollHeight, 110) + "px";
    }
    function open() {
      panel.hidden = false;
      backdrop.hidden = false;
      root.classList.add("is-open");
      fab.setAttribute("aria-expanded", "true");
      if (mobileTrigger) {
        mobileTrigger.setAttribute("aria-expanded", "true");
        mobileTrigger.classList.add("is-open");
      }
      input.focus();
      log.scrollTop = log.scrollHeight;
    }
    function close() {
      panel.hidden = true;
      backdrop.hidden = true;
      root.classList.remove("is-open");
      fab.setAttribute("aria-expanded", "false");
      if (mobileTrigger) {
        mobileTrigger.setAttribute("aria-expanded", "false");
        mobileTrigger.classList.remove("is-open");
      }
      if (mobileTrigger && fab.offsetParent === null) mobileTrigger.focus();
      else fab.focus();
    }
    fab.addEventListener("click", () => panel.hidden ? open() : close());
    mobileTrigger?.addEventListener("click", () => panel.hidden ? open() : close());
    backdrop.addEventListener("click", close);
    closeBtn.addEventListener("click", close);
    resetBtn.addEventListener("click", () => {
      history = [];
      saveHistory(history);
      n8nService.resetSession();
      renderInitial();
      input.focus();
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      send(input.value);
    });
    input.addEventListener("input", autoGrow);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        send(input.value);
      }
    });
    panel.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    });
    renderInitial();
  }

  // src/core/theme.js
  /**
   * SYNCRO — Controlador de Tema (Modo Claro y Modo Oscuro)
   * Detecta automáticamente la preferencia del sistema (prefers-color-scheme) si el usuario
   * aún no eligió manualmente, persiste la elección manual en localStorage ("syncro_theme"),
   * sincroniza entre pestañas y actualiza la meta theme-color móvil.
   */

  const THEME_STORAGE_KEY = 'syncro_theme';

  function getSystemTheme() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
        return 'light';
      }
    } catch (_) {}
    return 'dark';
  }

  function getSavedTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch (_) {}
    return null;
  }

  function getTheme() {
    const saved = getSavedTheme();
    if (saved) return saved;
    return getSystemTheme();
  }

  function applyTheme(theme, { persist = true } = {}) {
    const next = theme === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;

    if (persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch (_) {}
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', next === 'light' ? '#F4F7FB' : '#0B132B');
    }

    const isLight = next === 'light';
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(isLight));
      btn.setAttribute('title', isLight ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro');
      btn.setAttribute('aria-label', isLight ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro');
    });
    document.querySelectorAll('[data-theme-icon]').forEach((el) => {
      el.textContent = isLight ? '🌙' : '☀️';
    });
    document.querySelectorAll('[data-theme-label]').forEach((el) => {
      el.textContent = isLight ? 'Modo oscuro' : 'Modo claro';
    });

    return next;
  }

  function toggleTheme() {
    return applyTheme(getTheme() === 'light' ? 'dark' : 'light', { persist: true });
  }

  function initTheme() {
    applyTheme(getTheme(), { persist: false });

    requestAnimationFrame(() => {
      document.documentElement.setAttribute('data-theme-ready', '1');
    });

    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      if (btn.dataset.themeBound) return;
      btn.dataset.themeBound = '1';
      btn.addEventListener('click', () => {
        toggleTheme();
      });
    });

    // Si el usuario no eligió tema manual, acompañar cambios automáticos del sistema
    try {
      const mq = window.matchMedia('(prefers-color-scheme: light)');
      const onSysChange = (e) => {
        if (!getSavedTheme()) {
          applyTheme(e.matches ? 'light' : 'dark', { persist: false });
        }
      };
      if (mq.addEventListener) mq.addEventListener('change', onSysChange);
      else if (mq.addListener) mq.addListener(onSysChange);
    } catch (_) {}

    window.addEventListener('storage', (e) => {
      if (e.key === THEME_STORAGE_KEY) {
        applyTheme(e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : getSystemTheme(), { persist: false });
      }
    });
  }

  // src/modules/tutorial.js
  /**
   * SYNCRO — Tutorial Guiado Interactivo por Sección (Spotlight paso a paso)
   * Destaca visualmente las partes más importantes únicamente de la sección en la que
   * está el usuario (Hoy, Enfoque, Calendario, Santuario, Mi Progreso o Perfil). Aparece la primera
   * vez que entras a esa sección o al pulsar "❔ Tutorial", y puede desactivarse cuando quieras.
   */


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

  function isTutorialDisabled() {
    try {
      return localStorage.getItem(DISABLED_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function setTutorialDisabled(disabled) {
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

  function hideSectionTutorial(markSeen = false) {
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

  function showSectionTutorial(view = null, { manual = false } = {}) {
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

  function initSectionTutorial() {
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

  // src/modules/focusTools.js
  var { openFocusTool, initFocusToolsModule } = (() => {
/**
 * SYNCRO — Suite de Herramientas Flotantes para Modo Enfoque (Solo Laptops y PCs)
 * Ventanas flotantes múltiples (máx. 3 activas, arrastrables, redimensionables y
 * minimizables al dock) para trabajar dentro de pantalla completa sin disparar
 * falsas alertas del Escudo de Pestaña:
 *   - Google Docs, Sheets (.xlsx) y Slides (enlace + historial + conector Drive Picker)
 *   - Buscador solo de imágenes (Wikimedia Commons nativo + soporte opcional Google CSE)
 *   - Visor local de PDFs e imágenes (Drag & Drop + selector con pausa de gracia)
 */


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

function parseGoogleWorkspaceUrl(rawUrl) {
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

function openFocusTool(toolId) {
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

function initFocusToolsModule() {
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

  return { openFocusTool, initFocusToolsModule };
  })();

  // src/main.js
  /**
   * SYNCRO — Punto de Entrada Principal de la Aplicación (app.html)
   * Orquesta módulos ES desacoplados: estado, servicios, temporizador,
   * bioma vivo, calendario inteligente, diario cifrado y accesibilidad.
   */














  const ROLE_LABEL = {
    universitario: 'Estudiante universitario',
    remoto: 'Trabajador remoto',
    emprendedor: 'Emprendedor/a',
    opositor: 'Preparando un examen',
    mayor: 'Aprendiendo a mi ritmo',
    otro: 'Otro',
  };

  const BREAKDOWN_TEMPLATES = {
    estudio: ['Revisar temario y subrayar conceptos clave', 'Resumir ideas principales en 1 página', 'Resolver 5 ejercicios prácticos sin apuntes', 'Repasar errores con técnica activa'],
    tesis: ['Definir esquema de subtítulos (sin redactar aún)', 'Reunir 3 fuentes académicas verificadas', 'Escribir primer borrador imperfecto de 200 palabras', 'Revisar citas y coherencia final'],
    tecnico: ['Definir requisitos mínimos y casos borde', 'Crear estructura base del módulo', 'Implementar versión funcional mínima', 'Probar y refactorizar detalles'],
    remoto: ['Listar entregables críticos de hoy', 'Bloquear 25 min sin Slack ni correo para avance central', 'Enviar avance parcial para feedback temprano', 'Cerrar pendientes menores y documentar'],
  };

  // ============ NAVEGACIÓN ============
  function switchView(view, force = false) {
    if (T.running && state.focus.shield && view !== 'focus' && !force) {
      requestViewLeave(view);
      return;
    }
    $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
    $$('.nav-item, .bn-item').forEach((b) => b.classList.toggle('active', b.dataset.view === view));

    if (view === 'biome') {
      renderBiome();
      renderProgress();
    }
    if (view === 'dashboard') renderGreeting();
    if (view === 'calendar') renderCalendar();
    if (view === 'profile') renderProfile();

    hideSectionTutorial(false);
    showSectionTutorial(view, { manual: false });
  }

  // ============ DASHBOARD ============
  const LATE_NIGHT_GREETINGS = [
    (name) => (name ? `¡Modo búho activado, ${name}! 🦉` : '¡Modo búho activado! 🦉'),
    (name) => (name ? `¡Turno nocturno sin culpa, ${name}! 🌙` : '¡Turno nocturno sin culpa! 🌙'),
    (name) => (name ? `¿Aún en pie o madrugando, ${name}? ☕` : '¿Aún en pie o madrugando? ☕'),
    (name) => (name ? `¡El mundo duerme y tú avanzas, ${name}! ✨` : '¡El mundo duerme y tú avanzas! ✨'),
    (name) => (name ? `¡Guardia de madrugada en marcha, ${name}! 🌌` : '¡Guardia de madrugada en marcha! 🌌'),
  ];

  function getTimeGreeting(now = new Date(), first = '') {
    const h = now.getHours();
    if (h >= 0 && h < 5) {
      const slot = now.getFullYear() * 372 + now.getMonth() * 31 + now.getDate() + h;
      const pick = LATE_NIGHT_GREETINGS[slot % LATE_NIGHT_GREETINGS.length];
      return pick(first);
    }
    const base = h < 12 ? '¡Buenos días' : h < 19 ? '¡Buenas tardes' : '¡Buenas noches';
    return first ? `${base}, ${first}!` : `${base}!`;
  }

  function renderGreeting() {
    const first = (state.user.name || '').trim().split(' ')[0];
    if ($('#greeting')) $('#greeting').textContent = getTimeGreeting(new Date(), first);
  }

  function renderDashboard() {
    const u = state.user;
    renderGreeting();
    if ($('#sidebarName')) $('#sidebarName').textContent = u.name || 'Invitado';
    if ($('#sidebarLevel')) $('#sidebarLevel').textContent = `Nivel ${u.level}`;
    if ($('#sidebarAvatar')) $('#sidebarAvatar').textContent = (Array.from(u.name || '🌱')[0] || 'S').toUpperCase();
    if ($('#sidebarGuardianMini')) $('#sidebarGuardianMini').textContent = guardian();

    if ($('#dashDrops')) $('#dashDrops').textContent = state.biome.drops;
    if ($('#dropsCount')) $('#dropsCount').textContent = state.biome.drops;
    if ($('#earthCount')) $('#earthCount').textContent = state.biome.earth;
    if ($('#streakDays')) $('#streakDays').textContent = u.streak;
    if ($('#shieldsCount')) $('#shieldsCount').textContent = u.shields;
    if ($('#levelTag')) $('#levelTag').textContent = `Nivel ${u.level} · ${levelTitle(u.level)}`;
    if ($('#xpText')) $('#xpText').textContent = `${u.xp} / 300 XP`;
    if ($('#xpFill')) $('#xpFill').style.width = `${Math.min(100, Math.round((u.xp / 300) * 100))}%`;

    const schedTip = $('#scheduleTip');
    if (schedTip) {
      const map = {
        manana: '🌅 Tu mejor energía suele estar en la mañana. Protege tu primer bloque.',
        tarde: '☀️ Tu pico cognitivo está en la tarde. Reserva ahí tu misión principal.',
        noche: '🌙 Te concentras mejor de noche. Usa pausas 20-20-20 para cuidar tu vista.',
      };
      schedTip.textContent = map[state.profile.schedule] || '';
    }

    if ($('#previewFlower')) $('#previewFlower').textContent = seed().stages[3];
    if ($('#previewGuardian')) $('#previewGuardian').textContent = guardian();

    // Inyección dinámica de convenio institucional (B2B)
    const inst = resolveActiveInstitution();
    const wbHeading = $('#wellbeingHeading');
    if (wbHeading) wbHeading.textContent = inst.wellbeingLabel;
    const wbBadge = $('#institutionBadge');
    if (wbBadge) {
      if (inst.name) {
        wbBadge.textContent = `🏛️ Convenio: ${inst.name}`;
        wbBadge.classList.remove('hidden');
      } else {
        wbBadge.classList.add('hidden');
      }
    }
  }

  // ============ MISIONES (CRUD COMPLETO EN DASHBOARD) ============
  function renderActiveMission() {
    const m = state.missions.find((x) => x.id === state.focus.activeMission && !x.done);
    const lbl = $('#activeMissionLabel');
    if (lbl) {
      lbl.textContent = m ? `🎯 Misión activa: ${m.title}` : 'Sin misión vinculada: el bloque suma XP igual.';
    }
  }

  function renderMissions() {
    const list = $('#missionsList');
    if (!list) return;
    const dur = state.checkIn.lowEnergy ? '15 min (adaptado)' : '25 min';
    list.innerHTML =
      state.missions
        .map(
          (m) => `
        <div class="mission ${m.done ? 'done' : ''}" data-id="${m.id}">
          <button type="button" class="mission-check" aria-label="Completar: ${esc(m.title)}" aria-pressed="${m.done}">✓</button>
          <div class="mission-info">
            <div class="mission-title">${esc(m.title)}</div>
            <div class="mission-meta">
              <span class="pill violet">+${m.xp} XP</span>
              <span class="pill emerald">+${m.drops} Gotas</span>
              <span class="pill">${m.target > 1 ? `${m.progress}/${m.target} bloques` : dur}</span>
            </div>
          </div>
          <div class="mission-actions">
            <button type="button" class="btn ghost sm" data-start="${m.id}" ${m.done ? 'disabled' : ''}>${
              state.focus.activeMission === m.id ? 'Activa' : 'Iniciar'
            }</button>
            <button type="button" class="icon-btn mission-edit" data-edit="${m.id}" title="Editar misión" aria-label="Editar: ${esc(m.title)}">✎</button>
            <button type="button" class="icon-btn mission-del" data-del="${m.id}" title="Eliminar misión" aria-label="Eliminar: ${esc(m.title)}">✕</button>
          </div>
        </div>`
        )
        .join('') ||
      '<p class="muted small" style="margin:4px 2px">No tienes misiones hoy. Añade una abajo o usa el desglosador guiado.</p>';

    const count = $('#missionsCount');
    if (count) count.textContent = `${state.missions.filter((m) => m.done).length} / ${state.missions.length}`;
    renderActiveMission();
  }

  function editMission(id) {
    const m = state.missions.find((x) => x.id === id);
    if (!m) return;
    openInfo(
      'Editar misión',
      `<label class="field-label" for="missionEditInput">Nombre de la misión</label>
       <input class="input" id="missionEditInput" maxlength="80" value="${esc(m.title)}" />`,
      'Guardar',
      () => {
        const title = $('#missionEditInput')?.value.trim();
        if (!title) {
          toast('La misión necesita un nombre.');
          return false;
        }
        m.title = title;
        (state.calendar.slots || []).forEach((s) => {
          if (s.missionId === id) s.title = title;
        });
        saveState();
        renderMissions();
        renderCalTray();
        if ($('#view-calendar')?.classList.contains('active')) renderCalendar();
        toast('Misión actualizada.');
      }
    );
    requestAnimationFrame(() => {
      const inp = $('#missionEditInput');
      if (inp) {
        inp.focus();
        inp.select();
        inp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            $('#closeInfo')?.click();
          }
        });
      }
    });
  }

  function deleteMission(id) {
    const m = state.missions.find((x) => x.id === id);
    if (!m) return;
    if (T.running && state.focus.activeMission === id) {
      toast('Esta misión está vinculada a un bloque en curso. Pausa el bloque para eliminarla.');
      return;
    }
    state.missions = state.missions.filter((x) => x.id !== id);
    state.calendar.slots = (state.calendar.slots || []).filter((s) => s.missionId !== id);
    if (state.focus.activeMission === id) state.focus.activeMission = null;
    saveState();
    renderMissions();
    renderCalTray();
    renderDashboard();
    if ($('#view-calendar')?.classList.contains('active')) renderCalendar();
    toast('Misión eliminada.');
  }

  function completeMission(id) {
    const m = state.missions.find((x) => x.id === id);
    if (!m || m.done) return;
    m.done = true;
    m.progress = m.target;
    if (state.focus.activeMission === id) state.focus.activeMission = null;
    markActive();
    const ups = addXP(m.xp);
    addDrops(m.drops);
    markSlotsDone(id);
    saveState();
    renderDashboard();
    renderMissions();
    renderProgress();
    checkAchievements();
    celebrate(
      '¡Misión completada!',
      `+${m.xp} XP · +${m.drops} Gotas de riego${ups ? ` · ¡Nivel ${state.user.level}!` : ''}`
    );
  }

  // ============ CHECK-IN EMOCIONAL ============
  function initCheckIn() {
    const range = $('#energyRange');
    const valEl = $('#energyValue');
    if (range) {
      range.value = String(state.checkIn.energy || 5);
      if (valEl) valEl.textContent = String(state.checkIn.energy || 5);
      range.addEventListener('input', (e) => {
        state.checkIn.energy = Number(e.target.value);
        if (valEl) valEl.textContent = String(state.checkIn.energy);
      });
    }

    $$('#moodChips .chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.mood === state.checkIn.mood);
      chip.addEventListener('click', () => {
        state.checkIn.mood = chip.dataset.mood;
        $$('#moodChips .chip').forEach((c) => c.classList.toggle('active', c === chip));
      });
    });

    $('#saveCheckIn')?.addEventListener('click', async () => {
      const energy = Number($('#energyRange')?.value || 5);
      const mood = state.checkIn.mood || 'tranquilo';
      const note = ($('#journalText')?.value || '').trim();
      const lowEnergy = energy <= 4 || mood === 'agobiado' || mood === 'cansado';

      state.checkIn = { energy, mood, lowEnergy, date: keyOf() };
      state.stats.checkIns = (state.stats.checkIns || 0) + 1;
      state.moodLogs = (state.moodLogs || []).concat({ date: keyOf(), energy, mood }).slice(-30);

      if (note && Journal.ok()) {
        try {
          await Journal.add({ text: note, energy, mood });
          if ($('#journalText')) $('#journalText').value = '';
          state.achievements.journal_1 = state.achievements.journal_1 || Date.now();
        } catch {
          // ignore
        }
      }

      const m1 = state.missions.find((m) => m.id === 'm1' && !m.done);
      if (m1) {
        m1.done = true;
        m1.progress = 1;
        addXP(m1.xp);
        addDrops(m1.drops);
      }

      markActive();
      saveState();
      dbService.logMood({ energy, mood, loggedDate: keyOf() });
      updateTimerDuration();
      renderDashboard();
      renderMissions();
      checkAchievements();

      analyticsService.trackOnce('first_checkin', { energy, mood, low_energy: lowEnergy });
      analyticsService.track('checkin_saved', { energy, mood, low_energy: lowEnergy });

      const banner = $('#checkInBanner');
      if (banner) {
        banner.classList.remove('hidden');
        banner.textContent = lowEnergy
          ? '🌿 Modo ligero activado: ajustamos tus bloques a 15 min y priorizamos micro-pasos sin culpa.'
          : '✨ Check-in guardado. Tu espacio está calibrado para tu nivel de energía actual.';
      }
      toast('Check-in guardado ✓');
    });
  }

  // ============ DESGLOSADOR GUIADO & SINCROPLAN (con aiService) ============
  function initBreakdownAndPlan() {
    const updateIllusion = () => {
      const est = Math.max(1, Number($('#estHours')?.value || 10));
      const real = Math.max(0, Number($('#realHours')?.value || 6));
      const pct = Math.min(100, Math.round((real / est) * 100));
      if ($('#illusionFill')) $('#illusionFill').style.width = `${pct}%`;
      if ($('#illusionPill')) {
        $('#illusionPill').textContent = pct < 60 ? 'Ilusión de tiempo alta' : pct < 85 ? 'Estimación moderada' : 'Estimación realista';
      }
      if ($('#illusionText')) {
        $('#illusionText').textContent = `Crees tener ${est} h, pero realmente tienes ${real} h (${pct}%). Planifica con ${real} h.`;
      }
    };

    $('#estHours')?.addEventListener('input', updateIllusion);
    $('#realHours')?.addEventListener('input', updateIllusion);
    updateIllusion();

    $('#openBreakdownBtn')?.addEventListener('click', () => openOverlay($('#breakdownModal')));
    $('#closeBreakdownModal')?.addEventListener('click', () => closeOverlay($('#breakdownModal')));
    $('#cancelBreakdownModal')?.addEventListener('click', () => closeOverlay($('#breakdownModal')));

    $('#applyBreakdownBtn')?.addEventListener('click', async () => {
      const title = ($('#bdTaskTitle')?.value || '').trim();
      if (!title) {
        toast('Escribe el nombre de la tarea grande.');
        $('#bdTaskTitle')?.focus();
        return;
      }
      const tplKey = $('input[name="bdTemplate"]:checked')?.value || 'estudio';
      const res = await aiService.breakdownTask({ task: title, days: 7, lowEnergy: state.checkIn.lowEnergy });

      if (res.quotaExceeded) {
        toast(res.message);
        return;
      }

      const steps =
        res.source === 'edge-ai'
          ? res.steps.map((s) => s.title)
          : (BREAKDOWN_TEMPLATES[tplKey] || BREAKDOWN_TEMPLATES.estudio).map((s) => `${s} · ${title}`);

      steps.slice(0, 3).forEach((stTitle, idx) => {
        state.missions.push({
          id: 'bd_' + Date.now().toString(36) + idx,
          title: stTitle.slice(0, 80),
          xp: 25,
          drops: 6,
          target: 1,
          progress: 0,
          done: false,
        });
      });

      if ($('#bdTaskTitle')) $('#bdTaskTitle').value = '';
      saveState();
      renderMissions();
      renderCalTray();
      closeOverlay($('#breakdownModal'));
      toast(`✨ Añadimos ${Math.min(3, steps.length)} micro-pasos a tus misiones de hoy.`);
    });

    // SincroPlan vista completa (si el usuario navega a ella)
    $('#breakdownBtn')?.addEventListener('click', async () => {
      const task = ($('#taskInput')?.value || '').trim();
      const days = Math.max(1, Number($('#dateInput')?.value || 10));
      if (!task) {
        toast('Describe la tarea que deseas desglosar.');
        return;
      }
      const res = await aiService.breakdownTask({ task, days, lowEnergy: state.checkIn.lowEnergy });
      if (res.quotaExceeded) {
        toast(res.message);
        return;
      }
      state.plan.steps = res.steps;
      saveState();
      const list = $('#subtasksList');
      if (list) {
        list.innerHTML = res.steps
          .map((s, i) => `<div class="subtask-row"><span>Día ${s.day}: ${esc(s.title)}</span><button type="button" class="btn ghost sm" data-add-step="${i}">+ Hoy</button></div>`)
          .join('');
      }
    });

    $('#subtasksList')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add-step]');
      if (!btn) return;
      const step = state.plan.steps[Number(btn.dataset.addStep)];
      if (!step) return;
      state.missions.push({ id: 'sp_' + Date.now().toString(36), title: step.title.slice(0, 80), xp: 25, drops: 6, target: 1, progress: 0, done: false });
      saveState();
      renderMissions();
      toast('Paso añadido a Misiones de hoy.');
    });

    $('#mentalDumpBtn')?.addEventListener('click', async () => {
      const txt = ($('#mentalDump')?.value || '').trim();
      const reply = await aiService.validateMentalDump(txt);
      const box = $('#mentalDumpReply');
      if (box) {
        box.classList.remove('hidden');
        box.textContent = reply;
      }
    });
  }

  // ============ PROGRESO Y LOGROS ============
  function checkAchievements() {
    const unlock = (id) => {
      if (!state.achievements[id]) state.achievements[id] = Date.now();
    };
    if (state.stats.blocks >= 1) unlock('first_block');
    if (state.stats.checkIns >= 1) unlock('first_checkin');
    if (state.stats.noPerfBlocks >= 1) unlock('no_perf');
    if (state.stats.blocks >= 3) unlock('blocks_3');
    if (state.user.streak >= 3) unlock('streak_3');
    if (state.user.streak >= 7) unlock('streak_7');
    if (unlockedSpeciesCount() >= 4) unlock('species_4');
    if ((state.biome.waters || 0) >= 3) unlock('water_3');
    saveState();
  }

  function renderProgress() {
    const chart = $('#weeklyChart');
    const totalEl = $('#weeklyTotal');
    if (chart) {
      const max = Math.max(1, ...(state.weekly || [0]));
      chart.innerHTML = (state.weekly || [0, 0, 0, 0, 0, 0, 0])
        .map((h) => `<div class="chart-bar-wrap"><div class="chart-bar" style="height:${Math.max(8, Math.round((h / max) * 100))}%" title="${h} h"></div></div>`)
        .join('');
      const total = (state.weekly || []).reduce((a, b) => a + b, 0);
      if (totalEl) totalEl.textContent = `${total.toFixed(1)} h esta semana`;
    }

    const achList = $('#achList');
    const achCount = $('#achCount');
    if (achList) {
      const unlocked = ACHIEVEMENTS.filter((a) => achUnlocked(a.id)).length;
      if (achCount) achCount.textContent = `${unlocked} / ${ACHIEVEMENTS.length}`;
      achList.innerHTML = ACHIEVEMENTS.map(
        (a) => `
        <div class="ach-item ${achUnlocked(a.id) ? 'unlocked' : 'locked'}">
          <span class="ach-ico">${a.icon}</span>
          <div>
            <strong>${esc(a.name)}</strong>
            <p class="muted small">${esc(a.desc)}</p>
          </div>
        </div>`
      ).join('');
    }

    renderJournalTimeline();
  }

  // ============ PERFIL, SENSIBILIDAD MOUSELEAVE, OPT-IN IA Y GDPR ============
  function syncNotifUI() {
    const granted = Notify.supported() && Notification.permission === 'granted' && state.profile.notifications;
    const t1 = $('#notifToggle');
    const t2 = $('#pfNotif');
    if (t1) t1.checked = granted;
    if (t2) t2.checked = granted;
  }

  function renderProfile() {
    const u = state.user;
    const p = state.profile;
    const ses = authService.getSession() || {};

    if ($('#pfAvatar')) $('#pfAvatar').textContent = (Array.from(u.name || '🌱')[0] || 'S').toUpperCase();
    if ($('#pfGuardian')) $('#pfGuardian').textContent = guardian();
    if ($('#pfName')) $('#pfName').textContent = u.name || 'Estudiante';
    if ($('#pfHandle')) $('#pfHandle').textContent = ses.username ? `@${ses.username} · ${ses.email}` : ses.email || 'Modo prueba local';
    if ($('#pfMeta')) {
      $('#pfMeta').textContent =
        [ROLE_LABEL[p.role], p.ageRange && `${p.ageRange} años`, p.institution].filter(Boolean).join(' · ') ||
        'Completa tu perfil para personalizar SYNCRO.';
    }
    if ($('#pfLevel')) $('#pfLevel').textContent = `Nivel ${u.level} · ${levelTitle(u.level)}`;
    if ($('#pfStreak')) $('#pfStreak').textContent = `🔥 ${u.streak} días`;
    if ($('#pfAch')) $('#pfAch').textContent = `🏅 ${ACHIEVEMENTS.filter((a) => achUnlocked(a.id)).length}/${ACHIEVEMENTS.length} logros`;

    if ($('#pfBlocks')) $('#pfBlocks').textContent = state.stats.blocks;
    if ($('#pfHours')) $('#pfHours').textContent = (state.stats.minutes / 60).toFixed(1);
    if ($('#pfBest')) $('#pfBest').textContent = bestStreak();
    if ($('#pfDrops')) $('#pfDrops').textContent = (state.stats.dropsEarned || 0).toLocaleString('es-PE');

    if ($('#pfNameInput')) $('#pfNameInput').value = u.name || '';
    if ($('#pfUserInput')) $('#pfUserInput').value = ses.username || '';
    if ($('#pfEmailInput')) $('#pfEmailInput').value = ses.email || '';
    if ($('#pfRole')) $('#pfRole').value = p.role || '';
    if ($('#pfAge')) $('#pfAge').value = p.ageRange || '';
    if ($('#pfInstitution')) $('#pfInstitution').value = p.institution || '';
    if ($('#pfGoal')) $('#pfGoal').value = p.goal || '';
    if ($('#pfTrigger')) $('#pfTrigger').value = p.trigger || '';
    if ($('#pfSchedule')) $('#pfSchedule').value = p.schedule || '';
    if ($('#pfBlock')) $('#pfBlock').value = p.blockPref || 'classic';
    if ($('#pfSeed')) $('#pfSeed').value = p.seed || 'cantuta';
    if ($('#pfMouseLeave')) $('#pfMouseLeave').value = p.mouseleaveSensitivity || 'normal';
    if ($('#pfBienestar')) $('#pfBienestar').checked = Boolean(p.bienestarConsent);
    if ($('#pfJournalAiOptIn')) $('#pfJournalAiOptIn').checked = Boolean(p.journalAiOptIn);
    if ($('#pfReminder')) $('#pfReminder').checked = p.reminder !== false;

    const gSel = $('#pfGuardianSel');
    if (gSel) {
      gSel.innerHTML = Object.keys(GUARDIANS)
        .map((k) => {
          const lock = guardianLocked(k);
          const need = lock ? ACHIEVEMENTS.find((a) => a.id === GUARDIAN_LOCK[k])?.name || '' : '';
          return `<option value="${k}" ${lock ? 'disabled' : ''}>${GUARDIANS[k]} ${GUARDIAN_NAMES[k]}${
            lock ? ` · 🔒 logro “${need}”` : ''
          }</option>`;
        })
        .join('');
      gSel.value = p.guardian || 'alpaca';
    }

    const accInfo = $('#accountInfo');
    if (accInfo) {
      const planLbl = ses.plan === 'pro' ? 'SYNCRO Pro' : ses.plan === 'b2b' ? 'Licencia Institucional' : 'Plan Gratis (Esencial)';
      accInfo.textContent = ses.mode === 'guest' ? 'Sesión en modo prueba (almacenamiento local)' : `${ses.email || 'Cuenta activa'} · ${planLbl}`;
    }
    syncNotifUI();
  }

  function initProfile() {
    const toggleNotif = async (checked) => {
      if (!checked) {
        state.profile.notifications = false;
        saveState();
        syncNotifUI();
        return;
      }
      const perm = await Notify.request();
      state.profile.notifications = perm === 'granted';
      saveState();
      syncNotifUI();
      toast(perm === 'granted' ? '🔔 Notificaciones activadas.' : 'Tu navegador bloqueó las notificaciones.');
    };

    $('#notifToggle')?.addEventListener('change', (e) => toggleNotif(e.target.checked));
    $('#pfNotif')?.addEventListener('change', (e) => toggleNotif(e.target.checked));

    $('#profileForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const p = state.profile;
      const name = ($('#pfNameInput')?.value || '').trim();
      if (!name) {
        $('#pfNameInput')?.focus();
        toast('Escribe tu nombre.');
        return;
      }
      const oldBlock = p.blockPref;
      const goal = ($('#pfGoal')?.value || '').trim();
      state.user.name = name;

      Object.assign(p, {
        role: $('#pfRole')?.value || null,
        ageRange: $('#pfAge')?.value || '',
        institution: ($('#pfInstitution')?.value || '').trim(),
        goal,
        trigger: $('#pfTrigger')?.value || null,
        schedule: $('#pfSchedule')?.value || null,
        blockPref: $('#pfBlock')?.value || 'classic',
        seed: $('#pfSeed')?.value || 'cantuta',
        guardian: guardianLocked($('#pfGuardianSel')?.value) ? p.guardian : $('#pfGuardianSel')?.value || 'alpaca',
        mouseleaveSensitivity: $('#pfMouseLeave')?.value || 'normal',
        bienestarConsent: Boolean($('#pfBienestar')?.checked),
        journalAiOptIn: Boolean($('#pfJournalAiOptIn')?.checked),
        reminder: Boolean($('#pfReminder')?.checked),
      });

      if (p.blockPref !== oldBlock && !T.running) {
        state.focus.mode = p.blockPref;
        $$('input[name="mode"]').forEach((r) => (r.checked = r.value === p.blockPref));
        updateTimerDuration();
      }

      const gm = state.missions.find((m) => m.id === 'goal');
      if (goal && gm) gm.title = `Dar el primer paso en: ${goal}`;
      else if (goal) {
        state.missions.unshift({
          id: 'goal',
          base: true,
          title: `Dar el primer paso en: ${goal}`,
          xp: 40,
          drops: 10,
          target: 1,
          progress: 0,
          done: false,
        });
      } else if (gm && !gm.done) {
        state.missions = state.missions.filter((m) => m.id !== 'goal');
      }

      saveState();
      renderDashboard();
      renderMissions();
      renderProfile();
      renderCalTray();
      renderJournalTimeline();

      const savedMsg = $('#pfSaved');
      if (savedMsg) {
        savedMsg.textContent = 'Cambios guardados ✓';
        setTimeout(() => (savedMsg.textContent = ''), 2500);
      }
    });

    // Exportación JSON (portabilidad GDPR / LPDP)
    $('#pfExport')?.addEventListener('click', async () => {
      const ses = authService.getSession() || {};
      let journal = [];
      if (Journal.ok()) {
        try {
          journal = (await Journal.all()).map(({ iv, ct, ...rest }) => rest);
        } catch {
          // ignore
        }
      }
      const payload = JSON.stringify(
        {
          exportadoEl: new Date().toISOString(),
          cuenta: { nombre: ses.name, usuario: ses.username, correo: ses.email, proveedor: ses.provider },
          estado: state,
          diario: journal,
        },
        null,
        2
      );
      const blob = new Blob([payload], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `syncro-mis-datos-${keyOf()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast('Tus datos se descargaron como JSON.');
    });

    // Restaurar respaldo JSON
    let pendingRestore = null;
    $('#pfImportBtn')?.addEventListener('click', () => $('#pfImportInput')?.click());
    $('#pfImportInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(String(ev.target?.result || '{}'));
          const candidate = parsed.estado || parsed.state || (parsed.user && parsed.focus ? parsed : null);
          if (!candidate) {
            toast('El archivo no parece ser un respaldo válido de SYNCRO.');
            return;
          }
          pendingRestore = candidate;
          if ($('#rstUserName')) $('#rstUserName').textContent = candidate.user?.name || 'Usuario';
          if ($('#rstUserLevel')) $('#rstUserLevel').textContent = `Nivel ${candidate.user?.level || 1} · 🔥 ${candidate.user?.streak || 0} días`;
          if ($('#rstBlocks')) $('#rstBlocks').textContent = String(candidate.stats?.blocks || 0);
          if ($('#rstDate')) $('#rstDate').textContent = parsed.exportadoEl ? new Date(parsed.exportadoEl).toLocaleDateString('es-PE') : 'Reciente';
          openOverlay($('#restoreConfirmModal'));
        } catch {
          toast('Error al leer el archivo JSON.');
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file);
    });

    $('#cancelRestoreBtn')?.addEventListener('click', () => {
      pendingRestore = null;
      closeOverlay($('#restoreConfirmModal'));
    });
    $('#confirmRestoreBtn')?.addEventListener('click', () => {
      if (!pendingRestore) return;
      replaceState(pendingRestore);
      pendingRestore = null;
      closeOverlay($('#restoreConfirmModal'));
      renderDashboard();
      renderMissions();
      renderProfile();
      renderBiome();
      toast('Copia de seguridad restaurada ✓');
    });

    // Borrado de diario y derecho al olvido (borrado total de cuenta)
    $('#pfClearJournal')?.addEventListener('click', () => {
      openInfo(
        'Borrar diario emocional',
        '<p>Esta acción eliminará permanentemente todas las notas cifradas de tu diario en este dispositivo.</p>',
        'Sí, borrar diario',
        async () => {
          await Journal.clear();
          renderJournalTimeline();
          toast('Tu diario emocional fue borrado.');
        }
      );
    });

    $('#pfDeleteAccount')?.addEventListener('click', () => {
      openInfo(
        'Eliminar cuenta y todos tus datos',
        '<p>Se eliminarán permanentemente tu progreso, misiones, diario cifrado y cuenta local/remota (derecho al olvido). Esta acción no se puede deshacer.</p>',
        'Eliminar todo',
        async () => {
          await Journal.clear();
          await dbService.deleteAccountData();
          authService.deleteLocalAccount();
          location.href = 'index.html';
        }
      );
    });

    $('#bienestarBtn')?.addEventListener('click', () => {
      const inst = resolveActiveInstitution();
      openInfo(
        inst.wellbeingLabel,
        `<p>Si atraviesas días de sobrecarga sostenida, pedir apoyo es un acto de cuidado. Puedes contactar a un profesional de salud mental o a la línea de orientación gratuita de tu país.</p>
         <p class="muted small">SYNCRO es una herramienta de productividad y regulación cotidiana; no reemplaza atención psicológica profesional.</p>`
      );
    });
  }

  // ============ ONBOARDING & RESCATE ============
  function initOnboarding() {
    const modal = $('#onboarding');
    if (!modal) return;

    const completeOnboarding = (directFive = false) => {
      const name = ($('#nameInput')?.value || '').trim();
      const sched = $('input[name="schedule"]:checked')?.value || 'manana';
      const blockPref = directFive ? 'noPerfection' : $('input[name="blockPref"]:checked')?.value || 'classic';

      if (name) state.user.name = name;
      state.profile.schedule = sched;
      state.profile.blockPref = blockPref;
      state.focus.mode = blockPref;
      state.user.onboarded = true;
      saveState();

      $$('input[name="mode"]').forEach((r) => (r.checked = r.value === blockPref));
      updateTimerDuration();
      closeOverlay(modal);
      renderDashboard();
      analyticsService.trackOnce('onboarding_completed', { direct_five: directFive, block_pref: blockPref });

      if (directFive) {
        switchView('focus', true);
        startTimer();
        toast('✨ Modo Avance sin Perfección iniciado (5 min).');
      } else {
        setTimeout(() => showSectionTutorial('dashboard', { manual: false }), 320);
      }
    };

    $('#finishOnboarding')?.addEventListener('click', () => completeOnboarding(false));
    $('#onbDirectStartBtn')?.addEventListener('click', () => completeOnboarding(true));

    if (!state.user.onboarded) {
      if ($('#nameInput') && state.user.name) $('#nameInput').value = state.user.name;
      openOverlay(modal);
    }
  }

  function checkRescueModal() {
    if (!state.user.lastActive) return;
    const last = new Date(state.user.lastActive + 'T12:00:00');
    const diffDays = Math.floor((Date.now() - last.getTime()) / 86400000);
    if (diffDays >= 3) {
      if ($('#rescueGuardian')) $('#rescueGuardian').textContent = guardian();
      if ($('#rescueSub')) $('#rescueSub').textContent = `Han pasado ${diffDays} días. Sin culpa: tu progreso sigue intacto.`;
      openOverlay($('#rescueModal'));
    }
    $('#rescueGo')?.addEventListener('click', () => {
      closeOverlay($('#rescueModal'));
      state.focus.mode = 'noPerfection';
      updateTimerDuration();
      switchView('focus', true);
      startTimer();
    });
    $('#rescueLook')?.addEventListener('click', () => {
      closeOverlay($('#rescueModal'));
      switchView('biome', true);
    });
  }

  // ============ ARRANQUE PRINCIPAL ============
  async function bootstrap() {
    initModals();
    await authService.handleOAuthCallback();

    // Ocultar splash tras carga inicial
    const splash = $('#appSplash');
    if (splash) {
      setTimeout(() => { splash.classList.add('done'); splash.style.display = 'none'; }, 220);
    }

    // Banner de modo invitado
    const ses = authService.ensureGuestSession();
    if (ses.mode === 'guest') {
      $('#guestModeBanner')?.classList.remove('hidden');
    } else {
      analyticsService.checkRetention(ses.since);
    }

    // Navegación principal (sidebar + bottom nav + data-goto)
    $$('.nav-item, .bn-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $$('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.goto));
    });

    // Contraer/expandir barra lateral
    const applySidebar = () => {
      document.body.classList.toggle('sidebar-collapsed', Boolean(state.ui.sidebarCollapsed));
      $('#sidebarToggle')?.setAttribute('aria-expanded', String(!state.ui.sidebarCollapsed));
    };
    applySidebar();
    $('#sidebarToggle')?.addEventListener('click', () => {
      state.ui.sidebarCollapsed = !state.ui.sidebarCollapsed;
      saveState();
      applySidebar();
    });
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        state.ui.sidebarCollapsed = !state.ui.sidebarCollapsed;
        saveState();
        applySidebar();
      }
    });

    // Monitor Online/Offline
    const updateOnline = () => {
      $('#sidebarOfflineBadge')?.classList.toggle('hidden', navigator.onLine);
      $('#mobileOfflineBadge')?.classList.toggle('hidden', navigator.onLine);
    };
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    updateOnline();

    // Eventos de Misiones (CRUD en Dashboard)
    $('#missionsList')?.addEventListener('click', (e) => {
      const row = e.target.closest('.mission');
      if (!row) return;
      const id = row.dataset.id;
      if (e.target.closest('.mission-check')) return completeMission(id);
      if (e.target.closest('[data-edit]')) return editMission(id);
      if (e.target.closest('[data-del]')) return deleteMission(id);
      if (e.target.closest('[data-start]')) {
        state.focus.activeMission = id;
        saveState();
        renderMissions();
        switchView('focus');
        toast('Misión vinculada al temporizador 🎯');
      }
    });

    $('#missionForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('#missionNew');
      const title = (inp?.value || '').trim();
      if (!title) {
        toast('Escribe qué quieres lograr hoy.');
        inp?.focus();
        return;
      }
      state.missions.push({
        id: 'c' + Date.now().toString(36),
        title,
        xp: 20,
        drops: 5,
        target: 1,
        progress: 0,
        done: false,
      });
      inp.value = '';
      saveState();
      renderMissions();
      renderCalTray();
      renderDashboard();
      toast('Misión añadida.');
      inp.focus();
    });

    // Botón Anti-Parálisis 5 min
    $('#antiParalysisBtn')?.addEventListener('click', () => {
      state.focus.mode = 'noPerfection';
      $$('input[name="mode"]').forEach((r) => (r.checked = r.value === 'noPerfection'));
      updateTimerDuration();
      switchView('focus', true);
      startTimer();
      toast('✨ ¡5 minutos sin perfección! El reloj está oculto para quitar presión.');
    });

    // Tutorial contextual por sección
    initSectionTutorial();

    // Cerrar sesión
    $$('[data-logout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        authService.signOut();
        location.href = 'index.html';
      });
    });

    // Inicializar módulos
    initTimerModule({
      onComplete: () => {
        renderDashboard();
        renderMissions();
        renderBiome();
        renderProgress();
        checkAchievements();
      },
      onSwitchView: switchView,
    });
    initBiomeModule({
      onWatered: () => {
        renderDashboard();
        checkAchievements();
      },
    });
    initTheme();
    initCalendarModule();
    initCheckIn();
    initBreakdownAndPlan();
    initProfile();

    renderDashboard();
    renderMissions();
    renderBiome();
    renderProgress();
    setInterval(renderGreeting, 60000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) renderGreeting();
    });
    initOnboarding();
    checkRescueModal();
    if (state.user.onboarded) setTimeout(() => showSectionTutorial('dashboard', { manual: false }), 450);
    initChatbot({
      surface: 'app',
      getView: () => document.querySelector('.view.active')?.id?.replace('view-', '') || '',
    });
    initFocusToolsModule();

    // Sincronización inicial desde Supabase (si hay sesión autenticada)
    if (ses.mode !== 'guest' && ses.accessToken) {
      dbService.loadStateFromCloud().then((res) => {
        if (!res?.ok || res.empty || !res.state) return;
        const localUpdated = Number(state.updatedAt || 0);
        const localHasProgress = (state.stats?.minutes || 0) > 0 || (state.stats?.checkIns || 0) > 0;
        if (res.updatedAt > localUpdated || !localHasProgress) {
          replaceStateSilent(res.state);
          renderDashboard();
          renderMissions();
          renderBiome();
          renderProgress();
          renderCalendar();
        }
      }).catch(() => {});
    }

    // Registrar Service Worker PWA
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootstrap);
  else bootstrap();

})();
