/* 소리와 화면 꺼짐 방지
   - 소리 파일 없이 Web Audio API로 경보음을 만든다.
   - 브라우저는 사용자가 한 번 누르기 전에는 소리를 막으므로 "소리 켜기"에서 AudioContext를 연다. */
(function () {
  let ctx = null;
  let alarmTimer = null;
  let wakeLock = null;
  let wantWake = false;
  const state = { unlocked: false, alarming: false, wake: 'off' };
  const subs = new Set();

  function notify() { subs.forEach((fn) => fn(state)); }

  function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume();
    state.unlocked = true;
    beep(0, 1046, 0.12, 0.18); // 눌렀다는 확인용 짧은 소리
    notify();
    return true;
  }

  function beep(delay, freq, dur, vol) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /* 경보 한 묶음: 높-낮-높-낮 (공장 소음 속에서도 들리게 사각파) */
  function burst(urgent) {
    const f1 = urgent ? 1175 : 988, f2 = urgent ? 880 : 740;
    beep(0, f1, 0.16, 0.22); beep(0.2, f2, 0.16, 0.22);
    beep(0.4, f1, 0.16, 0.22); beep(0.6, f2, 0.2, 0.22);
    if (navigator.vibrate) { try { navigator.vibrate([180, 80, 180]); } catch (e) { /* 무시 */ } }
  }

  function startAlarm(urgent) {
    if (alarmTimer && state.urgent === !!urgent) return;
    stopAlarm(true);
    state.alarming = true; state.urgent = !!urgent;
    if (state.unlocked) burst(urgent);
    alarmTimer = setInterval(() => { if (state.unlocked) burst(state.urgent); }, urgent ? 1400 : 2000);
    notify();
  }

  function stopAlarm(silent) {
    if (alarmTimer) clearInterval(alarmTimer);
    alarmTimer = null;
    if (state.alarming) { state.alarming = false; if (!silent) notify(); }
  }

  /* 결과 도착 알림(CS 쪽) — 짧은 딩동 */
  function chime() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') { ctx.resume().catch(() => {}); }
    const t = ctx.currentTime;
    [[0, 1318], [0.16, 1046]].forEach(([d, f]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.25, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.5);
      o.connect(g).connect(ctx.destination); o.start(t + d); o.stop(t + d + 0.55);
    });
  }

  async function requestWake() {
    wantWake = true;
    if (!('wakeLock' in navigator)) { state.wake = 'unsupported'; notify(); return; }
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      state.wake = 'on';
      wakeLock.addEventListener('release', () => { state.wake = wantWake ? 'paused' : 'off'; notify(); });
    } catch (e) {
      state.wake = 'denied';
    }
    notify();
  }

  function releaseWake() {
    wantWake = false;
    if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
    state.wake = 'off'; notify();
  }

  // 탭을 다시 보면 화면 꺼짐 방지를 다시 건다(브라우저가 탭 전환 때 풀어 버림)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && wantWake && (!wakeLock || wakeLock.released)) requestWake();
    if (document.visibilityState === 'visible' && ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  });

  window.Sound = { state, unlock, startAlarm, stopAlarm, chime, requestWake, releaseWake,
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); } };
})();
