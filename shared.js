/* ぱぐおと受験 共通ストア
   単語帳と相棒育成でコイン残高・学習統計を共有するための単一の保存先。
   - 保存キー: paguo-juken-shared-v1（単語帳 paguo-juken-wordbook-v1 / 相棒育成 jukenSlotGameV1 とは別キー）
   - コイン仕様は資格・ビジと整合: 裏面を開く+1（1カード1日1回）/ 覚えた初回+2 / 1周完走+5（勉強分は1日上限50）
     ＋解説閲覧+1（1日上限10）
   - 学習統計（覚えた・解説・完走の当日分と累計、ストリーク）もここで一元管理し、
     相棒育成のミッション判定はこの統計を読む。
   - あいことば: 単語帳 JWB1- / 相棒育成 JSLT1- のどちらにも shared のスナップショットを含める。
     旧形式（shared を含まない平坦なセーブ）の読み込みも受け付ける（後方互換）。 */
(function () {
  "use strict";
  var KEY = "paguo-juken-shared-v1";
  var EARN = { flip: 1, learned: 2, complete: 5, kaisetsu: 1 };
  var CAP = { study: 50, kaisetsu: 10 };

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  function fresh() {
    return {
      v: 1,
      coins: 0,
      earnDay: todayStr(), earnStudy: 0, earnKaisetsu: 0,
      flipDay: todayStr(), flipKeys: [],       // 裏面+1 を付けたカード（当日分）
      completeDay: todayStr(), completeKeys: [], // 完走+5 を付けた範囲（当日分）
      statsDay: todayStr(),
      stats: {
        learned: 0, kaisetsu: 0, complete: 0,           // 当日分（ミッション用）
        learnedTotal: 0, kaisetsuTotal: 0, completeTotal: 0,
        marks: 0, marksMax: 0,  // 自作単語帳の★追加数（現在数と到達した最大数。ミッション判定は marksMax）
        streak: 0, lastStudyDay: "",
        daily: {},        // 日別学習ログ "Y-M-D" -> {cards,learned,kaisetsu,complete,coins,seconds}（2026-12-11追加、直近60日）
        goalCards: 20     // 今日の学習目標（カード枚数、2026-12-11追加）
      }
    };
  }

  var existed = false;
  var S = fresh();
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) {
      existed = true;
      var parsed = JSON.parse(raw);
      var f = fresh();
      for (var k in f) if (typeof parsed[k] !== "undefined") f[k] = parsed[k];
      f.stats = Object.assign(fresh().stats, parsed.stats || {});
      S = f;
    }
  } catch (e) { /* ignore */ }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
    paintCoins();
  }
  /* コイン残高を両ページで常に見える形にする（Ikeda優先事項 2026-12-07）。
     [data-coin-balance] 要素へ現在残高を描く。勉強・消費のたびに save() 経由で更新される。 */
  function paintCoins() {
    try {
      var els = document.querySelectorAll("[data-coin-balance]");
      for (var i = 0; i < els.length; i++) els[i].textContent = S.coins.toLocaleString();
    } catch (e) { /* ignore */ }
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paintCoins);
    else paintCoins();
  }
  function rollDay() {
    var t = todayStr();
    if (S.earnDay !== t) { S.earnDay = t; S.earnStudy = 0; S.earnKaisetsu = 0; }
    if (S.flipDay !== t) { S.flipDay = t; S.flipKeys = []; }
    if (S.completeDay !== t) { S.completeDay = t; S.completeKeys = []; }
    if (S.statsDay !== t) {
      S.statsDay = t;
      S.stats.learned = 0; S.stats.kaisetsu = 0; S.stats.complete = 0;
    }
  }
  function touchStreak() {
    var t = todayStr();
    if (S.stats.lastStudyDay === t) return;
    var d = new Date(); d.setDate(d.getDate() - 1);
    var y = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
    S.stats.streak = (S.stats.lastStudyDay === y) ? S.stats.streak + 1 : 1;
    S.stats.lastStudyDay = t;
  }

  /* 学習行動を記録してコインを付ける。kind: flip/learned/complete/kaisetsu
     opts.key: flip はカード参照、complete は範囲キー（当日1回だけ付ける判定に使う）
     戻り値: 実際に付いたコイン数 */
  function earn(kind, opts) {
    opts = opts || {};
    rollDay();
    touchStreak();
    var amt = EARN[kind] || 0;
    if (kind === "flip" && opts.key) {
      if (S.flipKeys.indexOf(opts.key) >= 0) { save(); return 0; }
      S.flipKeys.push(opts.key);
    }
    if (kind === "complete" && opts.key) {
      if (S.completeKeys.indexOf(opts.key) >= 0) { save(); return 0; }
      S.completeKeys.push(opts.key);
    }
    // 統計は上限到達後も数える（ミッションは学習行動そのものを見る）
    if (kind === "learned") { S.stats.learned += 1; S.stats.learnedTotal += 1; }
    if (kind === "kaisetsu") { S.stats.kaisetsu += 1; S.stats.kaisetsuTotal += 1; }
    if (kind === "complete") { S.stats.complete += 1; S.stats.completeTotal += 1; }
    var paid = 0;
    if (kind === "kaisetsu") {
      paid = Math.min(amt, Math.max(0, CAP.kaisetsu - S.earnKaisetsu));
      S.earnKaisetsu += paid;
    } else {
      paid = Math.min(amt, Math.max(0, CAP.study - S.earnStudy));
      S.earnStudy += paid;
    }
    S.coins += paid;
    recordDaily(kind, paid);
    save();
    return paid;
  }


  /* ---- 学習履歴の日別ログ（2026-12-11 第1段階）----
     追加フィールドのみ。旧セーブ・旧あいことばは daily={} 既定で読める。
     記録は導入日から（過去分は遡れない）。直近60日を超えた分は剪定する。 */
  function dailyEntry() {
    if (!S.stats.daily || typeof S.stats.daily !== "object") S.stats.daily = {};
    var t = todayStr();
    if (!S.stats.daily[t]) S.stats.daily[t] = { cards: 0, learned: 0, kaisetsu: 0, complete: 0, coins: 0, seconds: 0 };
    var keys = Object.keys(S.stats.daily);
    if (keys.length > 60) {
      keys.sort(function (a, b) {
        var pa = a.split("-"), pb = b.split("-");
        return (pa[0] * 372 + pa[1] * 31 + +pa[2]) - (pb[0] * 372 + pb[1] * 31 + +pb[2]);
      });
      for (var i = 0; i < keys.length - 60; i++) delete S.stats.daily[keys[i]];
    }
    return S.stats.daily[t];
  }
  function recordDaily(kind, paid) {
    var d = dailyEntry();
    if (kind === "flip") d.cards += 1;
    if (kind === "learned") d.learned += 1;
    if (kind === "kaisetsu") d.kaisetsu += 1;
    if (kind === "complete") d.complete += 1;
    d.coins += paid || 0;
  }

  /* ---- GA4 計測（2026-12-11）----
     return_visit はここで一元発火する（単語帳・相棒育成・ドリルのどこから
     来ても1日1回だけ）。旧: 相棒育成ページ内だけで発火していたため、
     単語帳だけ使う人の再訪が測れなかった。計測用メタは新規キー
     paguo-juken-analytics-v1 のみで、既存セーブキーには触れない。
     旧キー jukenSlotGameMetaV1.last があれば初回だけ引き継いで差分を測る。 */
  var ANALYTICS_KEY = "paguo-juken-analytics-v1";
  function track(name, params) {
    try {
      if (typeof window.gtag !== "function") return;
      var o = {};
      if (params) for (var k in params) o[k] = params[k];
      window.gtag("event", name, o);
    } catch (e) { /* ignore */ }
  }
  function trackOnceSession(name, params, sessionKey) {
    try {
      if (sessionStorage.getItem(sessionKey)) return false;
      sessionStorage.setItem(sessionKey, "1");
    } catch (e) { /* sessionStorage 不可でも1回は送る */ }
    track(name, params);
    return true;
  }
  function isoDay(d) {
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function pageArea() {
    try {
      var p = location.pathname;
      if (p.indexOf("/wordbook/") >= 0) return "wordbook";
      if (p.indexOf("/game/") >= 0) return "partner";
      if (p.indexOf("/drill/") >= 0) return "drill";
      return "other";
    } catch (e) { return "other"; }
  }
  function analyticsInit() {
    var meta = {};
    try { meta = JSON.parse(localStorage.getItem(ANALYTICS_KEY) || "{}") || {}; } catch (e) { meta = {}; }
    var last = meta.lastVisit || "";
    if (!last) {
      try {
        var legacy = JSON.parse(localStorage.getItem("jukenSlotGameMetaV1") || "{}") || {};
        if (legacy.last) last = legacy.last;
      } catch (e) { /* ignore */ }
    }
    var td = isoDay(new Date());
    if (last && last < td) {
      var days = Math.round((Date.parse(td) - Date.parse(last)) / 86400000);
      if (days >= 1) {
        track("return_visit", {
          days_since: Math.min(days, 365),
          return_bucket: days === 1 ? "next_day" : days <= 6 ? "2_6_days" : days === 7 ? "7_days" : days <= 29 ? "8_29_days" : "30_plus_days",
          page_area: pageArea()
        });
      }
    }
    if (meta.lastVisit !== td) {
      meta.lastVisit = td;
      try { localStorage.setItem(ANALYTICS_KEY, JSON.stringify(meta)); } catch (e) { /* ignore */ }
    }
  }

  window.JukenShared = {
    existed: existed,
    EARN: EARN, CAP: CAP,
    get coins() { rollDay(); return S.coins; },
    get stats() { rollDay(); return S.stats; },
    today: function () {
      rollDay();
      return { earnStudy: S.earnStudy, earnKaisetsu: S.earnKaisetsu, capStudy: CAP.study, capKaisetsu: CAP.kaisetsu,
               flipsToday: S.flipKeys.length }; // 今日めくった枚数（カード単位で当日1回だけ数える）
    },
    earn: earn,
    /* 学習時間の加算（単語帳で学習開始後、表示中のみ15秒ごとに呼ぶ） */
    addStudySeconds: function (n) {
      if (typeof n !== "number" || n <= 0) return;
      dailyEntry().seconds += Math.min(n, 60);
      save();
    },
    setGoal: function (n) {
      if (typeof n !== "number" || n < 1 || n > 500) return;
      S.stats.goalCards = Math.round(n); save();
    },
    /* 学習ダッシュボード用集計（今日・累計・過去7日） */
    dashboard: function () {
      rollDay();
      var daily = (S.stats.daily && typeof S.stats.daily === "object") ? S.stats.daily : {};
      var today = daily[todayStr()] || { cards: 0, learned: 0, kaisetsu: 0, complete: 0, coins: 0, seconds: 0 };
      var last7 = [], totalCards = 0, studyDays = 0;
      for (var k in daily) {
        totalCards += daily[k].cards || 0;
        if ((daily[k].cards || 0) > 0 || (daily[k].learned || 0) > 0) studyDays += 1;
      }
      for (var i = 6; i >= 0; i--) {
        var d = new Date(); d.setDate(d.getDate() - i);
        var key = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
        var e = daily[key] || {};
        last7.push({ day: key, label: (d.getMonth() + 1) + "/" + d.getDate(),
                     cards: e.cards || 0, learned: e.learned || 0,
                     seconds: e.seconds || 0, coins: e.coins || 0 });
      }
      return { today: today, last7: last7, totalCards: totalCards, studyDays: studyDays,
               goalCards: S.stats.goalCards || 20,
               learnedTotal: S.stats.learnedTotal || 0, streak: S.stats.streak || 0 };
    },
    track: track,
    trackOnceSession: trackOnceSession,
    /* 自作単語帳の★追加数を同期する。外しても到達記録 marksMax は減らない
       （追加→削除→再追加の繰り返しで水増しできない形） */
    setMarks: function (n) {
      if (typeof n !== "number" || n < 0) return;
      S.stats.marks = n;
      if (n > (S.stats.marksMax || 0)) S.stats.marksMax = n;
      save();
    },
    spend: function (n) {
      rollDay();
      if (S.coins < n) return false;
      S.coins -= n; save(); return true;
    },
    addCoins: function (n) { rollDay(); S.coins += n; save(); },
    /* 旧相棒育成セーブ（コイン・統計を内蔵）からの移行用。shared が無いときだけ呼ぶ */
    seedFromLegacy: function (coins, stats) {
      if (existed) return false;
      if (typeof coins === "number") S.coins = coins;
      if (stats) S.stats = Object.assign(S.stats, stats);
      existed = true; save(); return true;
    },
    snapshot: function () { rollDay(); return JSON.parse(JSON.stringify(S)); },
    restore: function (snap) {
      if (!snap || typeof snap.coins !== "number") return false;
      var f = fresh();
      for (var k in f) if (typeof snap[k] !== "undefined") f[k] = snap[k];
      f.stats = Object.assign(fresh().stats, snap.stats || {});
      S = f; existed = true; save(); return true;
    },
    save: save
  };
  rollDay(); save();
  analyticsInit();
})();
