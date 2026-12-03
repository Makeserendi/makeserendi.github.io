/* 저장소: 서버 대신 브라우저 localStorage 하나에 모두 담는다. */
(function () {
  'use strict';
  var KEY = 'ucr-demo-v1';
  var D = window.UCR_DATA;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function seed() {
    return {
      users: clone(D.USERS),
      cars: clone(D.CARS),
      rules: [clone(D.RULES_V1)],
      applyMode: 'latest',
      session: null,
      seq: 100
    };
  }

  var state;
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      state = raw ? JSON.parse(raw) : seed();
      if (!state || !state.cars || !state.rules) state = seed();
    } catch (e) { state = seed(); }
    return state;
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }
  function reset() {
    state = seed();
    save();
    return state;
  }

  var S = {
    get: function () { return state || load(); },
    save: save,
    reset: reset,
    nextId: function (p) { state.seq += 1; return p + state.seq; },
    rules: function () { return state.rules[state.rules.length - 1]; },
    rulesById: function (v) {
      for (var i = 0; i < state.rules.length; i++) if (state.rules[i].version === v) return state.rules[i];
      return S.rules();
    },
    /* 리포트에 쓸 기준: '발급 당시 기준 유지'이면 발급 때 버전, 아니면 최신 */
    rulesFor: function (car) {
      if (state.applyMode === 'frozen' && car.report && car.report.ruleVersion) return S.rulesById(car.report.ruleVersion);
      return S.rules();
    },
    car: function (id) { return state.cars.filter(function (c) { return c.id === id; })[0] || null; },
    carByToken: function (t) { return state.cars.filter(function (c) { return c.report && c.report.token === t; })[0] || null; },
    user: function (id) { return state.users.filter(function (u) { return u.id === id; })[0] || null; },
    me: function () { return state.session ? S.user(state.session) : null; },
    branch: function (id) { return D.BRANCHES.filter(function (b) { return b.id === id; })[0] || { id: id, name: '-' }; }
  };

  load();
  window.UCR_STORE = S;
})();
