/* 소리: Web Audio로 만든다(파일 없음). 현장 경보는 「확인」까지 반복, 상담원 차임은 한 번.
   세 화면 함께 보기에서는 바깥 화면 하나가 소리를 내고, 칸(iframe)은 바깥 것을 빌려 쓴다. */
(function () {
  'use strict';
  var App = (window.App = window.App || {});
  var ctx = null, enabled = false, alarming = false, timer = null, listeners = [];
  var wake = { lock: null, state: 'off' }; // off | on | unsupported | failed

  function notify() { listeners.slice().forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
  function unlock() {
    try { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return Promise.resolve(false); }
    return ctx.resume().then(function () {
      enabled = ctx.state === 'running';
      notify();
      if (enabled && alarming) beep();
      return enabled;
    }, function () { enabled = false; notify(); return false; });
  }
  function tone(freq, start, dur, gain, type) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.015);
    g.gain.setValueAtTime(gain, start + dur - 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(start); o.stop(start + dur + 0.02);
  }
  // 사무실에서 놀라지 않을 음량. 두 음 + 쉼
  function beep() {
    if (!enabled || !ctx) return;
    var t = ctx.currentTime + 0.02;
    tone(880, t, 0.22, 0.07); tone(660, t + 0.28, 0.22, 0.07);
  }
  function setAlarm(on) {
    if (on && !alarming) { alarming = true; beep(); timer = setInterval(beep, 1600); notify(); }
    else if (!on && alarming) { alarming = false; clearInterval(timer); timer = null; notify(); }
  }
  // 상담원 차임: 부드러운 사인파 두 음, 반복 없음
  function chime() {
    if (!enabled || !ctx) return;
    var t = ctx.currentTime + 0.02;
    tone(1046.5, t, 0.5, 0.06, 'sine'); tone(1318.5, t + 0.16, 0.7, 0.05, 'sine');
  }
  function test() { if (enabled) beep(); }

  // 화면 꺼짐 방지
  function keepAwake() {
    if (!('wakeLock' in navigator)) { wake.state = 'unsupported'; notify(); return Promise.resolve(false); }
    return navigator.wakeLock.request('screen').then(function (l) {
      wake.lock = l; wake.state = 'on'; notify();
      l.addEventListener('release', function () { wake.lock = null; if (wake.state === 'on') { wake.state = 'off'; notify(); } });
      return true;
    }, function () { wake.state = 'failed'; notify(); return false; });
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && enabled && !wake.lock && wake.state !== 'unsupported') keepAwake();
  });

  var local = {
    unlock: unlock, setAlarm: setAlarm, chime: chime, test: test, keepAwake: keepAwake,
    isOn: function () { return enabled; }, isAlarming: function () { return alarming; },
    wakeState: function () { return wake.state; },
    onChange: function (f) { listeners.push(f); }
  };

  // 세 화면 함께 보기 안의 칸이면 바깥 화면의 소리를 쓴다
  var host = null;
  try { if (window.parent !== window && window.parent.App && window.parent.App.isTri) host = window.parent.App.sound; } catch (e) { host = null; }
  App.sound = host || local;
  App.soundIsHosted = !!host;
})();
