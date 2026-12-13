(function (global) {
  'use strict';

  function renderDonutChart(container, completed, total) {
    if (!container) return;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const radius = 48;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (pct / 100) * circumference;

    container.innerHTML = `
      <svg width="124" height="124" viewBox="0 0 124 124" role="img" aria-label="Overall progress ${pct}%" style="display:block;margin:0 auto;">
        <defs>
          <linearGradient id="donutGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#3b82f6" />
            <stop offset="100%" stop-color="#a855f7" />
          </linearGradient>
        </defs>
        <circle cx="62" cy="62" r="${radius}" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="10" />
        <circle
          cx="62"
          cy="62"
          r="${radius}"
          fill="none"
          stroke="url(#donutGrad)"
          stroke-width="10"
          stroke-linecap="round"
          stroke-dasharray="${circumference.toFixed(2)}"
          stroke-dashoffset="${offset.toFixed(2)}"
          transform="rotate(-90 62 62)"
          style="transition: stroke-dashoffset 450ms ease;"
        />
        <text x="62" y="60" text-anchor="middle" fill="#eef0f6" font-family="JetBrains Mono, monospace" font-size="20" font-weight="700">${pct}%</text>
        <text x="62" y="77" text-anchor="middle" fill="#656d80" font-family="Inter, sans-serif" font-size="10.5">${completed}/${total}</text>
      </svg>
    `;
  }

  function renderLevelBarsChart(container, levelStats) {
    if (!container) return;
    container.innerHTML = levelStats
      .map((lvl) => {
        return `
          <div class="chart-bar-item">
            <div class="chart-bar-item__label">
              <span>${lvl.code}: ${lvl.name}</span>
              <span class="mono-text">${lvl.completed}/${lvl.total} (${lvl.percent}%)</span>
            </div>
            <div class="chart-bar-track">
              <div class="chart-bar-fill" style="width: ${lvl.percent}%; background: ${lvl.accent};"></div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderActivityChart(container, totalLabelEl, studyLogByDate) {
    if (!container) return;
    const days = [];
    const now = new Date();
    const dayNames = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = global.JarvisStorage.getTodayKey(d);
      const minutes = Number(studyLogByDate[key] || 0);
      days.push({
        key,
        label: i === 0 ? 'Today' : dayNames[d.getDay()],
        minutes
      });
    }

    const maxMinutes = Math.max(30, ...days.map((d) => d.minutes));
    const totalAllTime = Object.values(studyLogByDate).reduce((sum, val) => sum + Number(val || 0), 0);

    if (totalLabelEl) {
      totalLabelEl.textContent = `${totalAllTime}m total`;
    }

    container.innerHTML = `
      <div class="activity-bars">
        ${days
          .map((d) => {
            const heightPct = d.minutes > 0 ? Math.max(10, Math.round((d.minutes / maxMinutes) * 100)) : 0;
            return `
              <div class="activity-col" title="${d.key}: ${d.minutes} minutes">
                <span class="activity-col__val">${d.minutes > 0 ? `${d.minutes}` : '0'}</span>
                <div class="activity-col__bar-wrap">
                  <div class="activity-col__bar" style="height: ${heightPct}%;"></div>
                </div>
                <span class="activity-col__day">${d.label}</span>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  global.JarvisCharts = {
    renderDonutChart,
    renderLevelBarsChart,
    renderActivityChart
  };
})(window);
