(function (global) {
  'use strict';

  const { LEVELS, TOPICS, MOTIVATION_POOL } = global.JarvisData;
  const Storage = global.JarvisStorage;
  const Charts = global.JarvisCharts;
  const Timer = global.JarvisTimer;

  let state = Storage.loadState();

  const ui = {
    activeTab: 'checklist',
    chartOpen: false,
    topicSearch: '',
    topicStatus: 'all',
    topicLevel: 'all',
    topicPriority: 'all',
    taskSearch: '',
    taskStatus: 'all',
    taskPriority: 'all',
    plannerDate: Storage.getTodayKey(),
    editingTopicId: null,
    editingTaskId: null
  };

  const el = {};

  function cacheElements() {
    el.motivationMessage = document.getElementById('motivationMessage');
    el.nextMotivationBtn = document.getElementById('nextMotivationBtn');
    el.dbStatusBadge = document.getElementById('dbStatusBadge');
    el.dbStatusText = document.getElementById('dbStatusText');
    el.headerTimerPill = document.getElementById('headerTimerPill');
    el.headerTimerText = document.getElementById('headerTimerText');

    el.exportJsonBtn = document.getElementById('exportJsonBtn');
    el.importJsonBtn = document.getElementById('importJsonBtn');
    el.importJsonInput = document.getElementById('importJsonInput');
    el.resetProgressBtn = document.getElementById('resetProgressBtn');

    el.statTotalTopics = document.getElementById('statTotalTopics');
    el.statCompletedTopics = document.getElementById('statCompletedTopics');
    el.statPendingTopics = document.getElementById('statPendingTopics');
    el.statProgressPercent = document.getElementById('statProgressPercent');
    el.statStreak = document.getElementById('statStreak');
    el.statStreakBest = document.getElementById('statStreakBest');
    el.statCurrentLevel = document.getElementById('statCurrentLevel');
    el.statCurrentLevelName = document.getElementById('statCurrentLevelName');

    el.heroProgressBar = document.getElementById('heroProgressBar');
    el.heroProgressFill = document.getElementById('heroProgressFill');
    el.progressHeroCaption = document.getElementById('progressHeroCaption');
    el.toggleChartBtn = document.getElementById('toggleChartBtn');
    el.chartDrawer = document.getElementById('chartDrawer');

    el.donutChartContainer = document.getElementById('donutChartContainer');
    el.levelBarsChartContainer = document.getElementById('levelBarsChartContainer');
    el.activityChartContainer = document.getElementById('activityChartContainer');
    el.totalStudyTimeLabel = document.getElementById('totalStudyTimeLabel');

    el.levelsGrid = document.getElementById('levelsGrid');

    el.tabButtons = Array.from(document.querySelectorAll('.seg-tab[data-tab]'));
    el.tabPanels = {
      checklist: document.getElementById('tab-checklist'),
      tasks: document.getElementById('tab-tasks'),
      planner: document.getElementById('tab-planner')
    };
    el.tabTopicsCount = document.getElementById('tabTopicsCount');
    el.tabTasksCount = document.getElementById('tabTasksCount');

    // Checklist controls
    el.topicSearchInput = document.getElementById('topicSearchInput');
    el.topicLevelSelect = document.getElementById('topicLevelSelect');
    el.topicPrioritySelect = document.getElementById('topicPrioritySelect');
    el.curriculumContainer = document.getElementById('curriculumContainer');

    // Personal tasks controls
    el.personalTaskForm = document.getElementById('personalTaskForm');
    el.taskTitleInput = document.getElementById('taskTitleInput');
    el.taskPriorityInput = document.getElementById('taskPriorityInput');
    el.taskDueDateInput = document.getElementById('taskDueDateInput');
    el.taskLevelInput = document.getElementById('taskLevelInput');
    el.taskNotesInput = document.getElementById('taskNotesInput');
    el.taskSearchInput = document.getElementById('taskSearchInput');
    el.taskPrioritySelect = document.getElementById('taskPrioritySelect');
    el.personalTasksList = document.getElementById('personalTasksList');

    // Planner & Timer controls
    el.fullTimerStateBadge = document.getElementById('fullTimerStateBadge');
    el.fullTimerDisplay = document.getElementById('fullTimerDisplay');
    el.fullTimerToggle = document.getElementById('fullTimerToggle');
    el.fullTimerReset = document.getElementById('fullTimerReset');
    el.fullTimerLog = document.getElementById('fullTimerLog');
    el.customTimerForm = document.getElementById('customTimerForm');
    el.customMinutesInput = document.getElementById('customMinutesInput');
    el.fullTodayMinutes = document.getElementById('fullTodayMinutes');
    el.fullSessionsCount = document.getElementById('fullSessionsCount');
    el.fullTotalMinutes = document.getElementById('fullTotalMinutes');

    el.plannerDateInput = document.getElementById('plannerDateInput');
    el.plannerDateSubtitle = document.getElementById('plannerDateSubtitle');
    el.plannerForm = document.getElementById('plannerForm');
    el.plannerTimeInput = document.getElementById('plannerTimeInput');
    el.plannerTextInput = document.getElementById('plannerTextInput');
    el.plannerDurationInput = document.getElementById('plannerDurationInput');
    el.plannerStatsRow = document.getElementById('plannerStatsRow');
    el.plannerItemsList = document.getElementById('plannerItemsList');

    // Modals
    el.noteModal = document.getElementById('noteModal');
    el.noteModalEyebrow = document.getElementById('noteModalEyebrow');
    el.noteModalTitle = document.getElementById('noteModalTitle');
    el.noteModalContext = document.getElementById('noteModalContext');
    el.noteModalPriority = document.getElementById('noteModalPriority');
    el.noteModalDueDate = document.getElementById('noteModalDueDate');
    el.noteModalTextarea = document.getElementById('noteModalTextarea');
    el.noteModalForm = document.getElementById('noteModalForm');

    el.editTaskModal = document.getElementById('editTaskModal');
    el.editTaskForm = document.getElementById('editTaskForm');
    el.editTaskTitle = document.getElementById('editTaskTitle');
    el.editTaskPriority = document.getElementById('editTaskPriority');
    el.editTaskDueDate = document.getElementById('editTaskDueDate');
    el.editTaskLevel = document.getElementById('editTaskLevel');
    el.editTaskNotes = document.getElementById('editTaskNotes');

    el.confirmResetModal = document.getElementById('confirmResetModal');
    el.confirmResetActionBtn = document.getElementById('confirmResetActionBtn');

    el.toastContainer = document.getElementById('toastContainer');
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, variant = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast--${variant}`;
    toast.textContent = message;
    el.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  function computeMetrics() {
    const totalTopics = TOPICS.length;
    let completedTopics = 0;

    const levelStats = LEVELS.map((lvl, idx) => {
      const levelTopics = TOPICS.filter((t) => t.level === lvl.id);
      const doneCount = levelTopics.filter((t) => state.topics[t.id]?.completed).length;
      completedTopics += doneCount;
      const percent = levelTopics.length > 0 ? Math.round((doneCount / levelTopics.length) * 100) : 0;
      const completedAll = levelTopics.length > 0 && doneCount === levelTopics.length;
      return {
        ...lvl,
        total: levelTopics.length,
        completed: doneCount,
        pending: levelTopics.length - doneCount,
        percent,
        completedAll,
        unlocked: idx === 0
      };
    });

    for (let i = 1; i < levelStats.length; i += 1) {
      levelStats[i].unlocked = levelStats[i - 1].completedAll;
    }

    const pendingTopics = totalTopics - completedTopics;
    const overallPercent = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    let currentLevelObj = levelStats.find((l) => l.unlocked && !l.completedAll);
    let allMastered = false;
    if (!currentLevelObj) {
      currentLevelObj = levelStats[levelStats.length - 1];
      allMastered = completedTopics === totalTopics;
    }

    return {
      totalTopics,
      completedTopics,
      pendingTopics,
      overallPercent,
      levelStats,
      currentLevelObj,
      currentLevelLabel: allMastered ? 'Mastered' : currentLevelObj.code,
      currentLevelSub: allMastered ? 'JARVIS Ready' : currentLevelObj.name,
      allMastered
    };
  }

  function getDueTag(dateStr, isCompleted) {
    if (!dateStr) return '';
    const today = Storage.getTodayKey();
    let cls = 'due-tag';
    if (!isCompleted) {
      if (dateStr < today) cls += ' due-tag--overdue';
      else if (dateStr === today) cls += ' due-tag--today';
    }
    return `<span class="${cls}">${escapeHtml(dateStr)}</span>`;
  }

  function renderSummaryAndLevels(metrics) {
    el.motivationMessage.textContent = metrics.allMastered
      ? 'All 40 Python topics complete — ready to build JARVIS.'
      : MOTIVATION_POOL[state.motivationIndex % MOTIVATION_POOL.length];

    el.statTotalTopics.textContent = String(metrics.totalTopics);
    el.statCompletedTopics.textContent = String(metrics.completedTopics);
    el.statPendingTopics.textContent = String(metrics.pendingTopics);
    el.statProgressPercent.textContent = `${metrics.overallPercent}%`;
    el.statStreak.textContent = `${state.streak.current}d`;
    el.statStreakBest.textContent = `Best: ${state.streak.best}d`;
    el.statCurrentLevel.textContent = metrics.currentLevelLabel;
    el.statCurrentLevelName.textContent = metrics.currentLevelSub;

    el.heroProgressBar.setAttribute('aria-valuenow', String(metrics.overallPercent));
    el.heroProgressFill.style.width = `${metrics.overallPercent}%`;

    if (metrics.allMastered) {
      el.progressHeroCaption.textContent = '100% completed — all 4 levels mastered.';
    } else {
      const nextLocked = metrics.levelStats.find((l) => !l.unlocked);
      el.progressHeroCaption.textContent = nextLocked
        ? `Complete ${LEVELS[nextLocked.id - 2].code} to unlock ${nextLocked.code} visually.`
        : 'All 4 levels unlocked.';
    }

    el.tabTopicsCount.textContent = `${metrics.completedTopics}/${metrics.totalTopics}`;
    const pendingPersonal = state.personalTasks.filter((t) => !t.completed).length;
    el.tabTasksCount.textContent = String(pendingPersonal);

    // 4 Minimal Level Cards
    el.levelsGrid.innerHTML = metrics.levelStats
      .map((lvl) => {
        const isSelected = String(ui.topicLevel) === String(lvl.id);
        const cls = [
          'level-card',
          lvl.completedAll ? 'level-card--completed' : lvl.unlocked ? '' : 'level-card--locked',
          isSelected ? 'active' : ''
        ]
          .filter(Boolean)
          .join(' ');

        const stateHtml = lvl.completedAll
          ? '<span class="level-state level-state--done">Done</span>'
          : lvl.unlocked
          ? '<span class="level-state level-state--open">Unlocked</span>'
          : '<span class="level-state">Locked</span>';

        return `
          <button class="${cls}" data-filter-level="${lvl.id}" type="button">
            <div class="level-card__top">
              <span class="level-code">${lvl.code}</span>
              ${stateHtml}
            </div>
            <div class="level-card__name">${escapeHtml(lvl.name)}</div>
            <div class="level-card__meta">
              <span>${lvl.completed}/${lvl.total}</span>
              <span class="mono-text">${lvl.percent}%</span>
            </div>
            <div class="mini-track">
              <div class="mini-fill" style="width: ${lvl.percent}%; background: ${lvl.accent};"></div>
            </div>
          </button>
        `;
      })
      .join('');

    // Charts
    Charts.renderDonutChart(el.donutChartContainer, metrics.completedTopics, metrics.totalTopics);
    Charts.renderLevelBarsChart(el.levelBarsChartContainer, metrics.levelStats);
    Charts.renderActivityChart(el.activityChartContainer, el.totalStudyTimeLabel, state.studyLogByDate);

    // Timer stats
    const todayKey = Storage.getTodayKey();
    const todayMins = state.studyLogByDate[todayKey] || 0;
    const totalMins = Object.values(state.studyLogByDate).reduce((sum, v) => sum + Number(v || 0), 0);
    el.fullTodayMinutes.textContent = `${todayMins} min`;
    el.fullSessionsCount.textContent = String(state.sessionsCompleted);
    el.fullTotalMinutes.textContent = `${totalMins} min`;
  }

  function renderChecklist(metrics) {
    const query = ui.topicSearch.trim().toLowerCase();

    const groupsHtml = metrics.levelStats
      .filter((lvl) => ui.topicLevel === 'all' || String(lvl.id) === String(ui.topicLevel))
      .map((lvl) => {
        const items = TOPICS.filter((t) => {
          if (t.level !== lvl.id) return false;
          const meta = state.topics[t.id];
          if (ui.topicStatus === 'completed' && !meta.completed) return false;
          if (ui.topicStatus === 'pending' && meta.completed) return false;
          if (ui.topicPriority !== 'all' && meta.priority !== ui.topicPriority) return false;
          if (query) {
            const hay = `${t.id} ${t.title} ${t.jarvisUse} ${meta.notes}`.toLowerCase();
            if (!hay.includes(query)) return false;
          }
          return true;
        });

        const lockTag = lvl.completedAll
          ? '<span class="lock-tag lock-tag--done">Completed</span>'
          : lvl.unlocked
          ? '<span class="lock-tag lock-tag--open">Unlocked</span>'
          : `<span class="lock-tag">Locked (Finish L${lvl.id - 1})</span>`;

        const rowsHtml =
          items.length === 0
            ? '<div class="empty-state">No topics match this filter.</div>'
            : items
                .map((t) => {
                  const meta = state.topics[t.id];
                  const hasNote = Boolean(meta.notes && meta.notes.trim());
                  return `
                    <div class="check-row ${meta.completed ? 'check-row--done' : ''}">
                      <label class="custom-check" aria-label="Mark ${escapeHtml(t.title)} completed">
                        <input type="checkbox" data-toggle-topic="${t.id}" ${meta.completed ? 'checked' : ''} />
                        <span class="custom-check__box">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
                        </span>
                      </label>

                      <div class="check-main">
                        <div class="check-title-line">
                          <span class="check-num">${String(t.id).padStart(2, '0')}</span>
                          <span class="check-title">${escapeHtml(t.title)}</span>
                        </div>
                        ${hasNote ? `<div class="check-note-preview">${escapeHtml(meta.notes)}</div>` : ''}
                      </div>

                      <div class="check-actions">
                        <span class="prio-dot prio-dot--${meta.priority}">${meta.priority}</span>
                        ${getDueTag(meta.dueDate, meta.completed)}
                        <button class="row-btn ${hasNote ? 'row-btn--has-note' : ''}" data-open-topic-note="${t.id}" type="button">
                          ${hasNote ? 'Note' : '+ Note'}
                        </button>
                      </div>
                    </div>
                  `;
                })
                .join('');

        return `
          <section class="level-group">
            <div class="level-group__head">
              <h2 class="level-group__title">${escapeHtml(lvl.fullTitle)} ${lockTag}</h2>
              <span class="mono-text muted-text">${lvl.completed}/${lvl.total}</span>
            </div>
            <div>${rowsHtml}</div>
          </section>
        `;
      })
      .join('');

    el.curriculumContainer.innerHTML = groupsHtml || '<div class="empty-state">No matching topics.</div>';
  }

  function renderPersonalTasks() {
    const query = ui.taskSearch.trim().toLowerCase();
    const filtered = state.personalTasks.filter((task) => {
      if (ui.taskStatus === 'completed' && !task.completed) return false;
      if (ui.taskStatus === 'pending' && task.completed) return false;
      if (ui.taskPriority !== 'all' && task.priority !== ui.taskPriority) return false;
      if (query) {
        const hay = `${task.title} ${task.notes}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      el.personalTasksList.innerHTML = `
        <div class="empty-state">
          ${state.personalTasks.length === 0 ? 'No personal tasks yet. Add one above.' : 'No tasks match your filters.'}
        </div>
      `;
      return;
    }

    el.personalTasksList.innerHTML = filtered
      .map((task) => {
        const hasNote = Boolean(task.notes && task.notes.trim());
        return `
          <div class="check-row ${task.completed ? 'check-row--done' : ''}">
            <label class="custom-check" aria-label="Toggle ${escapeHtml(task.title)}">
              <input type="checkbox" data-toggle-task="${escapeHtml(task.id)}" ${task.completed ? 'checked' : ''} />
              <span class="custom-check__box">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
              </span>
            </label>

            <div class="check-main">
              <div class="check-title-line">
                <span class="check-title">${escapeHtml(task.title)}</span>
                <span class="check-num">L${task.level}</span>
              </div>
              ${hasNote ? `<div class="check-note-preview">${escapeHtml(task.notes)}</div>` : ''}
            </div>

            <div class="check-actions">
              <span class="prio-dot prio-dot--${task.priority}">${task.priority}</span>
              ${getDueTag(task.dueDate, task.completed)}
              <button class="row-btn" data-edit-task="${escapeHtml(task.id)}" type="button">Edit</button>
              <button class="row-btn row-btn--danger" data-delete-task="${escapeHtml(task.id)}" type="button">Delete</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderPlanner() {
    el.plannerDateInput.value = ui.plannerDate;
    const isToday = ui.plannerDate === Storage.getTodayKey();
    el.plannerDateSubtitle.textContent = isToday ? `Today (${ui.plannerDate})` : ui.plannerDate;

    const items = (state.plannerByDate[ui.plannerDate] || [])
      .slice()
      .sort((a, b) => a.time.localeCompare(b.time));

    const totalPlanned = items.reduce((sum, i) => sum + Number(i.duration || 0), 0);
    const doneCount = items.filter((i) => i.done).length;
    el.plannerStatsRow.innerHTML = `
      <span>Blocks: <strong class="mono-text">${doneCount}/${items.length}</strong></span>
      <span>Planned: <strong class="mono-text">${totalPlanned} min</strong></span>
    `;

    if (items.length === 0) {
      el.plannerItemsList.innerHTML = '<div class="empty-state">No study blocks for this day.</div>';
      return;
    }

    el.plannerItemsList.innerHTML = items
      .map((item) => `
        <div class="check-row ${item.done ? 'check-row--done' : ''}">
          <label class="custom-check" aria-label="Toggle study block">
            <input type="checkbox" data-toggle-planner="${escapeHtml(item.id)}" ${item.done ? 'checked' : ''} />
            <span class="custom-check__box">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
            </span>
          </label>
          <div class="check-main">
            <div class="check-title-line">
              <span class="planner-time">${escapeHtml(item.time)}</span>
              <span class="check-title">${escapeHtml(item.text)}</span>
              <span class="check-num">(${item.duration}m)</span>
            </div>
          </div>
          <div class="check-actions">
            <button class="row-btn row-btn--danger" data-delete-planner="${escapeHtml(item.id)}" type="button">Delete</button>
          </div>
        </div>
      `)
      .join('');
  }

  function renderAll() {
    const metrics = computeMetrics();
    renderSummaryAndLevels(metrics);
    renderChecklist(metrics);
    renderPersonalTasks();
    renderPlanner();
  }

  function switchTab(tabName) {
    if (!el.tabPanels[tabName]) return;
    ui.activeTab = tabName;

    Object.keys(el.tabPanels).forEach((k) => {
      el.tabPanels[k].hidden = k !== tabName;
    });

    el.tabButtons.forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
  }

  function openModal(id) {
    const m = document.getElementById(id);
    if (m) m.hidden = false;
  }

  function closeModal(id) {
    const m = document.getElementById(id);
    if (m) m.hidden = true;
  }

  function openTopicNoteModal(topicId) {
    const topic = TOPICS.find((t) => t.id === topicId);
    if (!topic) return;
    const meta = state.topics[topicId];
    ui.editingTopicId = topicId;

    el.noteModalEyebrow.textContent = `Topic #${String(topic.id).padStart(2, '0')} • Level ${topic.level}`;
    el.noteModalTitle.textContent = topic.title;
    el.noteModalContext.textContent = `JARVIS: ${topic.jarvisUse}`;
    el.noteModalPriority.value = meta.priority;
    el.noteModalDueDate.value = meta.dueDate || '';
    el.noteModalTextarea.value = meta.notes || '';
    openModal('noteModal');
  }

  function openEditTaskModal(taskId) {
    const task = state.personalTasks.find((t) => t.id === taskId);
    if (!task) return;
    ui.editingTaskId = taskId;

    el.editTaskTitle.value = task.title;
    el.editTaskPriority.value = task.priority;
    el.editTaskDueDate.value = task.dueDate || '';
    el.editTaskLevel.value = String(task.level);
    el.editTaskNotes.value = task.notes || '';
    openModal('editTaskModal');
  }

  function logStudyMinutes(minutes, isSessionComplete = false) {
    const today = Storage.getTodayKey();
    state.studyLogByDate[today] = (state.studyLogByDate[today] || 0) + minutes;
    if (isSessionComplete) {
      state.sessionsCompleted += 1;
    }
    Storage.recordActivityToday(state);
    Storage.saveState(state);
    renderAll();
  }

  const timerCtrl = Timer.createTimerController({
    onTick(snap) {
      el.headerTimerText.textContent = snap.formatted;
      el.fullTimerDisplay.textContent = snap.formatted;
      el.headerTimerPill.classList.toggle('running', snap.running);
      el.fullTimerToggle.textContent = snap.running ? 'Pause' : 'Start';
      el.fullTimerStateBadge.textContent = snap.running ? 'Running' : 'Ready';
    },
    onComplete({ minutes, isBreak }) {
      if (isBreak) {
        showToast('Break finished.', 'info');
      } else {
        logStudyMinutes(minutes, true);
        showToast(`+${minutes} min logged to your streak.`, 'success');
      }
    },
    onLogMinutes(minutes) {
      logStudyMinutes(minutes, false);
      showToast(`Logged ${minutes} min.`, 'success');
    }
  });

  function bindEvents() {
    el.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    el.headerTimerPill.addEventListener('click', () => switchTab('planner'));

    el.toggleChartBtn.addEventListener('click', () => {
      ui.chartOpen = !ui.chartOpen;
      el.chartDrawer.hidden = !ui.chartOpen;
      el.toggleChartBtn.textContent = ui.chartOpen ? 'Hide Chart' : 'Show Chart';
      el.toggleChartBtn.setAttribute('aria-expanded', String(ui.chartOpen));
    });

    el.nextMotivationBtn.addEventListener('click', () => {
      state.motivationIndex = (state.motivationIndex + 1) % MOTIVATION_POOL.length;
      Storage.saveState(state);
      el.motivationMessage.textContent = MOTIVATION_POOL[state.motivationIndex];
    });

    // Level card click toggles level filter & switches to Checklist tab
    el.levelsGrid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-filter-level]');
      if (!card) return;
      const clicked = card.dataset.filterLevel;
      ui.topicLevel = ui.topicLevel === clicked ? 'all' : clicked;
      el.topicLevelSelect.value = ui.topicLevel;
      switchTab('checklist');
      renderAll();
    });

    // Checklist search & filters
    el.topicSearchInput.addEventListener('input', (e) => {
      ui.topicSearch = e.target.value;
      renderChecklist(computeMetrics());
    });

    document.querySelectorAll('[data-topic-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.topicStatus = btn.dataset.topicStatus;
        document.querySelectorAll('[data-topic-status]').forEach((b) => b.classList.toggle('active', b === btn));
        renderChecklist(computeMetrics());
      });
    });

    el.topicLevelSelect.addEventListener('change', (e) => {
      ui.topicLevel = e.target.value;
      renderAll();
    });

    el.topicPrioritySelect.addEventListener('change', (e) => {
      ui.topicPriority = e.target.value;
      renderChecklist(computeMetrics());
    });

    // Checklist topic checkbox & note modal
    el.curriculumContainer.addEventListener('change', (e) => {
      const checkbox = e.target.closest('[data-toggle-topic]');
      if (!checkbox) return;
      const topicId = Number(checkbox.dataset.toggleTopic);
      const prevMetrics = computeMetrics();
      const meta = state.topics[topicId];
      meta.completed = checkbox.checked;
      meta.completedAt = checkbox.checked ? new Date().toISOString() : null;

      if (checkbox.checked) {
        Storage.recordActivityToday(state);
      }

      Storage.saveState(state);
      const nextMetrics = computeMetrics();

      nextMetrics.levelStats.forEach((lvl, idx) => {
        if (lvl.unlocked && !prevMetrics.levelStats[idx].unlocked) {
          showToast(`${lvl.code}: ${lvl.name} unlocked!`, 'success');
        }
      });

      if (nextMetrics.allMastered && !prevMetrics.allMastered) {
        showToast('All 40 Python topics mastered — JARVIS ready!', 'success');
      }

      renderAll();
    });

    el.curriculumContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open-topic-note]');
      if (!btn) return;
      openTopicNoteModal(Number(btn.dataset.openTopicNote));
    });

    el.noteModalForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!ui.editingTopicId) return;
      const meta = state.topics[ui.editingTopicId];
      meta.priority = el.noteModalPriority.value;
      meta.dueDate = el.noteModalDueDate.value;
      meta.notes = el.noteModalTextarea.value.trim();
      Storage.saveState(state);
      closeModal('noteModal');
      showToast('Saved.', 'success');
      renderAll();
    });

    // Personal Tasks
    el.personalTaskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = el.taskTitleInput.value.trim();
      if (!title) return;

      state.personalTasks.unshift({
        id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        completed: false,
        priority: el.taskPriorityInput.value,
        dueDate: el.taskDueDateInput.value,
        level: Number(el.taskLevelInput.value),
        notes: el.taskNotesInput.value.trim(),
        createdAt: new Date().toISOString()
      });

      Storage.saveState(state);
      el.personalTaskForm.reset();
      el.taskPriorityInput.value = 'Medium';
      showToast('Task added.', 'success');
      renderAll();
    });

    el.taskSearchInput.addEventListener('input', (e) => {
      ui.taskSearch = e.target.value;
      renderPersonalTasks();
    });

    document.querySelectorAll('[data-task-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.taskStatus = btn.dataset.taskStatus;
        document.querySelectorAll('[data-task-status]').forEach((b) => b.classList.toggle('active', b === btn));
        renderPersonalTasks();
      });
    });

    el.taskPrioritySelect.addEventListener('change', (e) => {
      ui.taskPriority = e.target.value;
      renderPersonalTasks();
    });

    el.personalTasksList.addEventListener('change', (e) => {
      const checkbox = e.target.closest('[data-toggle-task]');
      if (!checkbox) return;
      const task = state.personalTasks.find((t) => t.id === checkbox.dataset.toggleTask);
      if (!task) return;
      task.completed = checkbox.checked;
      if (task.completed) Storage.recordActivityToday(state);
      Storage.saveState(state);
      renderAll();
    });

    el.personalTasksList.addEventListener('click', (e) => {
      const editBtn = e.target.closest('[data-edit-task]');
      if (editBtn) {
        openEditTaskModal(editBtn.dataset.editTask);
        return;
      }
      const delBtn = e.target.closest('[data-delete-task]');
      if (delBtn) {
        state.personalTasks = state.personalTasks.filter((t) => t.id !== delBtn.dataset.deleteTask);
        Storage.saveState(state);
        showToast('Task deleted.', 'info');
        renderAll();
      }
    });

    el.editTaskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const task = state.personalTasks.find((t) => t.id === ui.editingTaskId);
      if (!task) return;
      const title = el.editTaskTitle.value.trim();
      if (!title) return;

      task.title = title;
      task.priority = el.editTaskPriority.value;
      task.dueDate = el.editTaskDueDate.value;
      task.level = Number(el.editTaskLevel.value);
      task.notes = el.editTaskNotes.value.trim();
      Storage.saveState(state);
      closeModal('editTaskModal');
      showToast('Task updated.', 'success');
      renderAll();
    });

    // Planner
    el.plannerDateInput.addEventListener('change', (e) => {
      ui.plannerDate = e.target.value || Storage.getTodayKey();
      renderPlanner();
    });

    el.plannerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = el.plannerTextInput.value.trim();
      if (!text) return;
      if (!state.plannerByDate[ui.plannerDate]) {
        state.plannerByDate[ui.plannerDate] = [];
      }
      state.plannerByDate[ui.plannerDate].push({
        id: `plan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        time: el.plannerTimeInput.value || '19:00',
        text,
        duration: Number(el.plannerDurationInput.value) || 45,
        done: false
      });
      Storage.saveState(state);
      el.plannerTextInput.value = '';
      showToast('Study block added.', 'success');
      renderPlanner();
    });

    el.plannerItemsList.addEventListener('change', (e) => {
      const checkbox = e.target.closest('[data-toggle-planner]');
      if (!checkbox) return;
      const item = (state.plannerByDate[ui.plannerDate] || []).find((i) => i.id === checkbox.dataset.togglePlanner);
      if (!item) return;
      item.done = checkbox.checked;
      if (item.done) Storage.recordActivityToday(state);
      Storage.saveState(state);
      renderAll();
    });

    el.plannerItemsList.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-delete-planner]');
      if (!delBtn) return;
      state.plannerByDate[ui.plannerDate] = (state.plannerByDate[ui.plannerDate] || []).filter(
        (i) => i.id !== delBtn.dataset.deletePlanner
      );
      Storage.saveState(state);
      renderPlanner();
    });

    // Timer
    document.querySelectorAll('[data-timer-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mins = Number(btn.dataset.timerPreset);
        document.querySelectorAll('[data-timer-preset]').forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.timerPreset) === mins);
        });
        timerCtrl.setDuration(mins);
      });
    });

    el.customTimerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const mins = Number(el.customMinutesInput.value);
      if (!Number.isFinite(mins) || mins < 1 || mins > 180) {
        showToast('Enter 1–180 minutes.', 'warning');
        return;
      }
      document.querySelectorAll('[data-timer-preset]').forEach((b) => b.classList.remove('active'));
      timerCtrl.setDuration(mins);
    });

    el.fullTimerToggle.addEventListener('click', () => timerCtrl.toggle());
    el.fullTimerReset.addEventListener('click', () => timerCtrl.reset());
    el.fullTimerLog.addEventListener('click', () => {
      const mins = timerCtrl.logElapsedNow();
      if (mins < 1) {
        showToast('Run timer for at least 1 minute first.', 'warning');
      }
    });

    // Export / Import / Reset
    el.exportJsonBtn.addEventListener('click', () => {
      const metrics = computeMetrics();
      const payload = Storage.buildExportPayload(state, metrics);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jarvis-python-progress-${Storage.getTodayKey()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Exported JSON.', 'success');
    });

    el.importJsonBtn.addEventListener('click', () => el.importJsonInput.click());

    el.importJsonInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          const rawState = parsed && parsed.data ? parsed.data : parsed;
          state = Storage.normalizeState(rawState);
          Storage.saveState(state);
          renderAll();
          showToast('Imported JSON.', 'success');
        } catch (_err) {
          showToast('Invalid JSON file.', 'warning');
        } finally {
          el.importJsonInput.value = '';
        }
      };
      reader.readAsText(file);
    });

    el.resetProgressBtn.addEventListener('click', () => openModal('confirmResetModal'));

    el.confirmResetActionBtn.addEventListener('click', async () => {
      timerCtrl.reset();
      state = await Storage.resetAllState();
      closeModal('confirmResetModal');
      showToast('Progress reset.', 'info');
      renderAll();
    });

    // Modal close helpers
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.hidden = true;
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop').forEach((m) => {
          m.hidden = true;
        });
      }
    });
  }

  function updateDbBadge(mode) {
    if (!el.dbStatusBadge || !el.dbStatusText) return;
    const isSqlite = mode === 'sqlite';
    el.dbStatusBadge.classList.toggle('sqlite', isSqlite);
    el.dbStatusText.textContent = isSqlite ? 'SQLite DB' : 'Browser DB';
    el.dbStatusBadge.title = isSqlite
      ? 'Connected to local SQLite database (jarvis_tracker.db)'
      : 'Saved in browser IndexedDB + localStorage (run server.py for SQLite DB)';
  }

  async function refreshFromStorage() {
    const hydrated = await Storage.hydrateFromDatabase();
    state = hydrated.state;
    updateDbBadge(hydrated.mode);
    renderAll();
  }

  function setupCrossTabSync() {
    if (typeof global.BroadcastChannel === 'function') {
      const ch = new global.BroadcastChannel(Storage.CHANNEL_NAME);
      ch.addEventListener('message', () => {
        state = Storage.loadState();
        renderAll();
      });
    }

    global.addEventListener('storage', (e) => {
      if (e.key === Storage.STORAGE_KEY) {
        state = Storage.loadState();
        renderAll();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        refreshFromStorage();
      }
    });
  }

  function init() {
    cacheElements();
    bindEvents();
    setupCrossTabSync();
    const snap = timerCtrl.getSnapshot();
    el.headerTimerText.textContent = snap.formatted;
    el.fullTimerDisplay.textContent = snap.formatted;
    updateDbBadge(Storage.getStorageMode());
    renderAll();
    refreshFromStorage();
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
