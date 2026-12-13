(function (global) {
  'use strict';

  const STORAGE_KEY = 'jarvis_python_mastery_v1';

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

  function saveState(state) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.error('Failed to save state to localStorage:', err);
      return false;
    }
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

  function resetAllState() {
    const fresh = createInitialState();
    saveState(fresh);
    return fresh;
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
    getTodayKey,
    loadState,
    saveState,
    recordActivityToday,
    resetAllState,
    normalizeState,
    buildExportPayload
  };
})(window);
