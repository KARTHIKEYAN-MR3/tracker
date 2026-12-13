(function (global) {
  'use strict';

  function playCompletionChime() {
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);
        gain.gain.setValueAtTime(0.001, now + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.12 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.5);
      });
    } catch (_err) {
      // Audio context blocked or unavailable; ignore gracefully
    }
  }

  function createTimerController({ onTick, onComplete, onLogMinutes }) {
    let totalSeconds = 25 * 60;
    let remainingSeconds = 25 * 60;
    let running = false;
    let intervalId = null;
    let endTimestamp = null;
    let modeLabel = 'Focus 25m';
    let isBreak = false;

    function formatTime(secs) {
      const clamped = Math.max(0, Math.ceil(secs));
      const m = Math.floor(clamped / 60);
      const s = clamped % 60;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    function getSnapshot() {
      const elapsedSeconds = Math.max(0, totalSeconds - remainingSeconds);
      const progressRatio = totalSeconds > 0 ? remainingSeconds / totalSeconds : 0;
      return {
        totalSeconds,
        remainingSeconds,
        elapsedSeconds,
        formatted: formatTime(remainingSeconds),
        running,
        modeLabel,
        isBreak,
        progressRatio
      };
    }

    function stopInterval() {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    }

    function pause() {
      if (!running) return;
      remainingSeconds = Math.max(0, Math.round((endTimestamp - Date.now()) / 1000));
      running = false;
      endTimestamp = null;
      stopInterval();
      onTick(getSnapshot());
    }

    function start() {
      if (running) return;
      if (remainingSeconds <= 0) {
        remainingSeconds = totalSeconds;
      }
      running = true;
      endTimestamp = Date.now() + remainingSeconds * 1000;
      intervalId = setInterval(() => {
        const diff = Math.round((endTimestamp - Date.now()) / 1000);
        if (diff <= 0) {
          remainingSeconds = 0;
          running = false;
          endTimestamp = null;
          stopInterval();
          playCompletionChime();
          const completedMinutes = Math.max(1, Math.round(totalSeconds / 60));
          onTick(getSnapshot());
          onComplete({ minutes: completedMinutes, isBreak });
        } else {
          remainingSeconds = diff;
          onTick(getSnapshot());
        }
      }, 250);
      onTick(getSnapshot());
    }

    function toggle() {
      if (running) pause();
      else start();
    }

    function reset() {
      pause();
      remainingSeconds = totalSeconds;
      onTick(getSnapshot());
    }

    function setDuration(minutes) {
      const mins = Math.max(1, Math.min(180, Number(minutes) || 25));
      pause();
      totalSeconds = mins * 60;
      remainingSeconds = totalSeconds;
      isBreak = mins === 5;
      modeLabel = isBreak ? 'Break 5m' : `Focus ${mins}m`;
      onTick(getSnapshot());
    }

    function logElapsedNow() {
      if (running) pause();
      const elapsedSeconds = totalSeconds - remainingSeconds;
      const elapsedMins = Math.round(elapsedSeconds / 60);
      if (elapsedMins < 1) {
        return 0;
      }
      if (!isBreak) {
        onLogMinutes(elapsedMins);
      }
      remainingSeconds = totalSeconds;
      onTick(getSnapshot());
      return elapsedMins;
    }

    return {
      start,
      pause,
      toggle,
      reset,
      setDuration,
      logElapsedNow,
      getSnapshot
    };
  }

  global.JarvisTimer = {
    createTimerController
  };
})(window);
