(function (global) {
  'use strict';

  const STORAGE_KEY = 'jarvis_python_mastery_v1';
  const IDB_NAME = 'jarvis_python_mastery_db';
  const IDB_STORE = 'state_store';
  const IDB_KEY = 'current';
  const CHANNEL_NAME = 'jarvis_tracker_sync';

  let activeApiBase = null;
  let storageMode = 'browser'; // 'sqlite' | 'indexeddb' | 'localStorage'

  function getApiCandidates() {
    const candidates = [];
    if (global.location && /^https?:$/i.test(global.location.protocol)) {
      candidates.push(global.location.origin);
    }
    const localDefault = 'http://127.0.0.1:8765';
    if (!candidates.includes(localDefault)) {
      candidates.push(localDefault);
    }
    return candidates;
  }

  function getTodayKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function diffDays(keyA, keyB) {
    const a = parseDateKey(keyA);
    const b = parseDateKey(keyB);
    return Math.round((b - a) / 86400000);
  }

  function createDefaultTopicMeta() {
    const map = {};
    global.JarvisData.TOPICS.forEach((t) => {
      map[t.id] = {
        completed: false,
        completedAt: null,
        priority: t.defaultPriority || 'Medium',
        dueDate: '',
        notes: ''
      };
    });
    return map;
  }

  function createInitialState() {
    return {
      version: 1,
      topics: createDefaultTopicMeta(),
      personalTasks: [],
      plannerByDate: {},
      studyLogByDate: {},
      sessionsCompleted: 0,
      streak: {
        current: 0,
        best: 0,
        lastActiveDate: null,
        activeDates: []
      },
      motivationIndex: 0
    };
  }

  function recomputeStreak(streakObj) {
    const uniqueDates = Array.from(new Set(streakObj.activeDates || [])).sort();
    if (uniqueDates.length === 0) {
      return { current: 0, best: 0, lastActiveDate: null, activeDates: [] };
    }

    let best = 1;
    let run = 1;
    for (let i = 1; i < uniqueDates.length; i += 1) {
      if (diffDays(uniqueDates[i - 1], uniqueDates[i]) === 1) {
        run += 1;
        if (run > best) best = run;
      } else {
        run = 1;
      }
    }

    const today = getTodayKey();
    const lastDate = uniqueDates[uniqueDates.length - 1];
    const gapFromToday = diffDays(lastDate, today);

    let current = 0;
    if (gapFromToday === 0 || gapFromToday === 1) {
      current = 1;
      for (let i = uniqueDates.length - 1; i > 0; i -= 1) {
        if (diffDays(uniqueDates[i - 1], uniqueDates[i]) === 1) {
          current += 1;
        } else {
          break;
        }
      }
    }

    return {
      current,
      best: Math.max(best, streakObj.best || 0),
      lastActiveDate: lastDate,
      activeDates: uniqueDates
    };
  }

  function normalizeState(raw) {
    const base = createInitialState();
    if (!raw || typeof raw !== 'object') return base;

    const mergedTopics = createDefaultTopicMeta();
    if (raw.topics && typeof raw.topics === 'object') {
      Object.keys(mergedTopics).forEach((id) => {
        const incoming = raw.topics[id];
        if (incoming && typeof incoming === 'object') {
          mergedTopics[id] = {
            completed: Boolean(incoming.completed),
            completedAt: incoming.completedAt || null,
            priority: ['High', 'Medium', 'Low'].includes(incoming.priority)
              ? incoming.priority
              : mergedTopics[id].priority,
            dueDate: typeof incoming.dueDate === 'string' ? incoming.dueDate : '',
            notes: typeof incoming.notes === 'string' ? incoming.notes : ''
          };
        }
      });
    }

    const personalTasks = Array.isArray(raw.personalTasks)
      ? raw.personalTasks
          .filter((t) => t && typeof t.title === 'string')
          .map((t) => ({
            id: String(t.id || `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
            title: t.title.trim(),
            completed: Boolean(t.completed),
            priority: ['High', 'Medium', 'Low'].includes(t.priority) ? t.priority : 'Medium',
            dueDate: typeof t.dueDate === 'string' ? t.dueDate : '',
            level: [1, 2, 3, 4].includes(Number(t.level)) ? Number(t.level) : 1,
            notes: typeof t.notes === 'string' ? t.notes : '',
            createdAt: t.createdAt || new Date().toISOString()
          }))
      : [];

    const plannerByDate = {};
    if (raw.plannerByDate && typeof raw.plannerByDate === 'object') {
      Object.keys(raw.plannerByDate).forEach((dateKey) => {
        if (Array.isArray(raw.plannerByDate[dateKey])) {
          plannerByDate[dateKey] = raw.plannerByDate[dateKey]
            .filter((item) => item && typeof item.text === 'string')
            .map((item) => ({
              id: String(item.id || `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
              time: typeof item.time === 'string' ? item.time : '19:00',
              text: item.text.trim(),
              duration: Number(item.duration) > 0 ? Number(item.duration) : 30,
              done: Boolean(item.done)
            }));
        }
      });
    }

    const studyLogByDate = {};
    if (raw.studyLogByDate && typeof raw.studyLogByDate === 'object') {
      Object.keys(raw.studyLogByDate).forEach((dateKey) => {
        const mins = Number(raw.studyLogByDate[dateKey]);
        if (Number.isFinite(mins) && mins >= 0) {
          studyLogByDate[dateKey] = Math.round(mins);
        }
      });
    }

    const streak = recomputeStreak(raw.streak || {});

    return {
      version: 1,
      topics: mergedTopics,
      personalTasks,
      plannerByDate,
      studyLogByDate,
      sessionsCompleted: Number.isFinite(Number(raw.sessionsCompleted)) ? Math.max(0, Number(raw.sessionsCompleted)) : 0,
      streak,
      motivationIndex: Number.isFinite(Number(raw.motivationIndex)) ? Number(raw.motivationIndex) : 0
    };
  }

  function hasAnyData(state) {
    if (!state) return false;
    const anyTopicChanged = Object.values(state.topics || {}).some(
      (t) => t.completed || (t.notes && t.notes.trim()) || t.dueDate
    );
    return (
      anyTopicChanged ||
      (state.personalTasks && state.personalTasks.length > 0) ||
      Object.keys(state.plannerByDate || {}).length > 0 ||
      Object.keys(state.studyLogByDate || {}).length > 0 ||
      state.sessionsCompleted > 0
    );
  }

  // IndexedDB helpers (async persistent browser DB fallback)
  function openIdb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = global.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function readFromIdb() {
    try {
      const db = await openIdb();
      return await new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(IDB_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch (_err) {
      return null;
    }
  }

  async function writeToIdb(state) {
    try {
      const db = await openIdb();
      return await new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        store.put(state, IDB_KEY);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (_err) {
      return false;
    }
  }

  function loadState() {
    try {
      const serialized = global.localStorage.getItem(STORAGE_KEY);
      if (!serialized) return createInitialState();
      return normalizeState(JSON.parse(serialized));
    } catch (err) {
      console.error('Failed to load state from localStorage:', err);
      return createInitialState();
    }
  }

  function broadcastUpdate() {
    try {
      if (typeof global.BroadcastChannel === 'function') {
        const ch = new global.BroadcastChannel(CHANNEL_NAME);
        ch.postMessage({ type: 'state-updated', ts: Date.now() });
        ch.close();
      }
    } catch (_err) {
      // Ignore BroadcastChannel errors
    }
  }

  let pendingSyncTimer = null;

  async function syncToBackend(state) {
    if (!activeApiBase || typeof global.fetch !== 'function') return false;
    try {
      const res = await global.fetch(`${activeApiBase}/api/state`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state),
        keepalive: true
      });
      return res.ok;
    } catch (_err) {
      return false;
    }
  }

  function saveState(state, options = {}) {
    const normalized = normalizeState(state);
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    } catch (err) {
      console.error('Failed to save state to localStorage:', err);
    }

    writeToIdb(normalized);
    if (!options.silentBroadcast) {
      broadcastUpdate();
    }

    if (activeApiBase && !options.skipBackend) {
      if (options.immediate !== false) {
        clearTimeout(pendingSyncTimer);
        syncToBackend(normalized);
      } else {
        clearTimeout(pendingSyncTimer);
        pendingSyncTimer = setTimeout(() => {
          syncToBackend(normalized);
        }, 120);
      }
    }
    return true;
  }

  async function detectApiBase() {
    if (typeof global.fetch !== 'function') return null;
    const candidates = getApiCandidates();
    for (const base of candidates) {
      try {
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 1200) : null;
        const res = await global.fetch(`${base}/api/health`, {
          cache: 'no-store',
          signal: controller ? controller.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (res.ok) {
          const info = await res.json();
          if (info && info.ok) return base;
        }
      } catch (_err) {
        // Candidate unreachable; try next
      }
    }
    return null;
  }

  async function hydrateFromDatabase() {
    const localSnapshot = loadState();
    const idbSnapshot = await readFromIdb();
    const browserBest = idbSnapshot && hasAnyData(idbSnapshot)
      ? normalizeState(idbSnapshot)
      : localSnapshot;

    const base = await detectApiBase();
    if (base) {
      activeApiBase = base;
      storageMode = 'sqlite';
      try {
        const res = await global.fetch(`${base}/api/state`, { cache: 'no-store' });
        if (res.ok) {
          const payload = await res.json();
          if (payload && payload.initialized && payload.data) {
            const dbState = normalizeState(payload.data);
            saveState(dbState, { silentBroadcast: true, skipBackend: true });
            return { state: dbState, mode: storageMode };
          }
          // DB is brand new: migrate browser progress if any, otherwise initialize empty
          await syncToBackend(browserBest);
          return { state: browserBest, mode: storageMode };
        }
      } catch (_err) {
        // Fall through to browser DB
      }
    }

    activeApiBase = null;
    storageMode = idbSnapshot ? 'indexeddb' : 'localStorage';
    if (idbSnapshot) {
      const normalized = normalizeState(idbSnapshot);
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      } catch (_err) {
        // Ignore
      }
      return { state: normalized, mode: storageMode };
    }
    return { state: browserBest, mode: storageMode };
  }

  function recordActivityToday(state) {
    const today = getTodayKey();
    const dates = state.streak.activeDates || [];
    if (!dates.includes(today)) {
      dates.push(today);
    }
    state.streak = recomputeStreak({
      ...state.streak,
      activeDates: dates
    });
  }

  async function resetAllState() {
    const fresh = createInitialState();
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch (_err) {
      // Ignore
    }
    await writeToIdb(fresh);
    if (activeApiBase && typeof global.fetch === 'function') {
      try {
        await global.fetch(`${activeApiBase}/api/reset`, { method: 'POST' });
      } catch (_err) {
        // Ignore
      }
    }
    broadcastUpdate();
    return fresh;
  }

  function getStorageMode() {
    return storageMode;
  }

  function buildExportPayload(state, metrics) {
    return {
      exportedAt: new Date().toISOString(),
      app: 'Python Mastery – JARVIS Learning Tracker',
      summary: {
        totalTopics: metrics.totalTopics,
        completedTopics: metrics.completedTopics,
        pendingTopics: metrics.pendingTopics,
        progressPercentage: metrics.overallPercent,
        currentLevel: metrics.currentLevelLabel,
        dailyStreak: state.streak.current,
        bestStreak: state.streak.best,
        personalTasksCount: state.personalTasks.length,
        sessionsCompleted: state.sessionsCompleted
      },
      data: state
    };
  }

  global.JarvisStorage = {
    STORAGE_KEY,
    CHANNEL_NAME,
    getTodayKey,
    loadState,
    saveState,
    hydrateFromDatabase,
    getStorageMode,
    recordActivityToday,
    resetAllState,
    normalizeState,
    buildExportPayload
  };
})(window);
