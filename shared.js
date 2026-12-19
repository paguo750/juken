/* ぱぐおと大学受験 共通ストア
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
      // 連続ログイン特典（2026-12-12 Ikeda決定）: JST暦日で1日1回、5日連続ごとに
      // 通常ガチャチケット1枚。付与分は pending に貯め、相棒育成ページで受け取る。
      // 追加フィールドのみ（旧セーブ・旧あいことばは既定0で読める）。
      loginStreak: 0, loginLastDay: "", loginPendingTickets: 0, loginTotalDays: 0,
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
        goalCards: 20,    // 今日の学習目標（カード枚数、2026-12-11追加）
        goalWeekly: 140,  // 週間目標（カード枚数、2026-12-11第2段階）
        cardsTotal: 0,    // めくったカード累計（当日重複除く、2026-12-11第2段階）
        rewardsClaimed: {} // 目標達成報酬の受取記録（2026-12-11第2段階）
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
      f.stats = Object.assign(fresh().stats, (parsed.stats && typeof parsed.stats === "object" && !Array.isArray(parsed.stats)) ? parsed.stats : {});
      S = f;
      /* 防御（2026-12-18夜）：数値フィールドの形崩れ（文字列等）で
         コイン表示や加算が壊れる経路を塞ぐ。保存キー・形式は不変。 */
      ["coins","loginStreak","loginPendingTickets","loginTotalDays","earnStudy","earnKaisetsu"].forEach(function(k){
        if (typeof S[k] !== "number" || !isFinite(S[k])) S[k] = 0;
      });
      ["flipKeys","completeKeys"].forEach(function(k){ if (!Array.isArray(S[k])) S[k] = []; });
      Object.keys(S.stats).forEach(function(k){
        if (k === "daily" || k === "rewardsClaimed") {
          if (!S.stats[k] || typeof S.stats[k] !== "object" || Array.isArray(S.stats[k])) S.stats[k] = {};
        } else if (k !== "lastStudyDay" && typeof S.stats[k] !== "number") {
          S.stats[k] = fresh().stats[k];
        }
      });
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

  /* ---- 連続ログイン特典（2026-12-12 Ikeda決定）----
     JST暦日で1日1回だけ数える。昨日も来ていれば+1、1日でも空けば1日目から
     数え直す（コイン・チケットが減る等の罰はない）。5日目・10日目…に通常
     ガチャチケット1枚を pending に積み、相棒育成ページで受け取る（二重付与防止:
     同日再訪・再読み込みでは増えない。受け取り済み分は pending から消える）。
     数えるのは共通ストアを読むページ（単語帳・相棒育成・ドリル・解説）を開いた日。 */
  function jstDayStr(now) {
    var d = new Date((now ? now.getTime() : Date.now()) + 9 * 60 * 60 * 1000);
    return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2)
      + "-" + ("0" + d.getUTCDate()).slice(-2);
  }
  function loginNextState(prev, today) {
    var streak = prev.streak || 0, last = prev.lastDay || "";
    if (last === today) return { streak: streak, lastDay: last, granted: 0, counted: false };
    var diff = last ? Math.round((Date.parse(today) - Date.parse(last)) / 86400000) : null;
    if (diff !== null && diff < 0) // 端末時計が巻き戻っている場合は数えない
      return { streak: streak, lastDay: last, granted: 0, counted: false };
    streak = (diff === 1) ? streak + 1 : 1;
    return { streak: streak, lastDay: today,
             granted: (streak % 5 === 0) ? 1 : 0, counted: true };
  }
  function touchLogin() {
    var r = loginNextState(
      { streak: S.loginStreak || 0, lastDay: S.loginLastDay || "" }, jstDayStr());
    if (!r.counted) return 0;
    S.loginStreak = r.streak;
    S.loginLastDay = r.lastDay;
    S.loginTotalDays = (S.loginTotalDays || 0) + 1;
    if (r.granted) S.loginPendingTickets = (S.loginPendingTickets || 0) + r.granted;
    save();
    return r.granted;
  }
  function loginInfo() {
    var streak = S.loginStreak || 0;
    return { streak: streak, lastDay: S.loginLastDay || "",
             pending: S.loginPendingTickets || 0,
             totalDays: S.loginTotalDays || 0,
             cycleDay: streak ? ((streak - 1) % 5) + 1 : 0,
             daysToNext: streak ? (5 - (streak % 5)) : 5 };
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
    if (kind === "flip") S.stats.cardsTotal = (S.stats.cardsTotal || 0) + 1;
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
    checkRewards();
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


  /* ---- 週間目標・経験値・バッジ・目標達成報酬（2026-12-11 第2段階）----
     追加フィールドのみ（goalWeekly/cardsTotal/rewardsClaimed）。
     経験値は既存累計から導出するので旧セーブでもそのまま表示できる。
     報酬は日次目標+10／週間目標+50コイン、各期間1回だけ（rewardsClaimedで判定）。 */
  function parseDayStr(str) {
    var p = String(str || "").split("-");
    if (p.length !== 3) return null;
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function dayKeyOf(d) { return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function mondayOf(d) {
    var m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var dow = (m.getDay() + 6) % 7; // 月曜=0
    m.setDate(m.getDate() - dow);
    return m;
  }
  function weekInfo() {
    var daily = (S.stats.daily && typeof S.stats.daily === "object") ? S.stats.daily : {};
    var mon = mondayOf(new Date());
    var cards = 0, learned = 0, seconds = 0;
    for (var i = 0; i < 7; i++) {
      var d = new Date(mon); d.setDate(d.getDate() + i);
      var e = daily[dayKeyOf(d)] || {};
      cards += e.cards || 0; learned += e.learned || 0; seconds += e.seconds || 0;
    }
    var goal = S.stats.goalWeekly || 140;
    return { monday: dayKeyOf(mon), cards: cards, learned: learned, seconds: seconds,
             goal: goal, pct: Math.min(100, Math.round(cards / goal * 100)),
             achieved: cards >= goal };
  }
  function expInfo() {
    var st = S.stats;
    var exp = (st.cardsTotal || 0) + (st.learnedTotal || 0) * 2
            + (st.completeTotal || 0) * 5 + (st.kaisetsuTotal || 0);
    var level = Math.floor(Math.sqrt(exp / 50)) + 1;
    var base = 50 * (level - 1) * (level - 1), next = 50 * level * level;
    var titles = [[1, "駆け出しの受験生"], [3, "コツコツ勉強家"], [5, "復習の達人"],
                  [8, "継続マスター"], [12, "知識の探検家"], [16, "共テの挑戦者"], [20, "満点への道標"]];
    var title = titles[0][1];
    for (var i = 0; i < titles.length; i++) if (level >= titles[i][0]) title = titles[i][1];
    return { exp: exp, level: level, title: title, base: base, next: next,
             pct: Math.min(100, Math.round((exp - base) / (next - base) * 100)) };
  }
  function effectiveStreakShared() {
    var st = S.stats;
    if (!st.streak || !st.lastStudyDay) return 0;
    var last = parseDayStr(st.lastStudyDay); if (!last) return 0;
    var now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var diff = Math.round((today - last) / 86400000);
    return (diff === 0 || diff === 1) ? st.streak : 0;
  }
  function badges() {
    var st = S.stats, eff = effectiveStreakShared(), wk = weekInfo();
    var claimed = (st.rewardsClaimed && typeof st.rewardsClaimed === "object") ? st.rewardsClaimed : {};
    var dayGoals = 0, weekGoals = 0;
    for (var k in claimed) {
      if (k.indexOf("goal-day-") === 0) dayGoals++;
      if (k.indexOf("goal-week-") === 0) weekGoals++;
    }
    function b(icon, label, got, hint) { return { icon: icon, label: label, got: !!got, hint: hint }; }
    return [
      b("🌱", "はじめの一歩", (st.cardsTotal || 0) >= 1 || (st.learnedTotal || 0) >= 1, "カードを1枚勉強する"),
      b("📚", "カード100枚", (st.cardsTotal || 0) >= 100, "累計100枚めくる"),
      b("📖", "カード500枚", (st.cardsTotal || 0) >= 500, "累計500枚めくる"),
      b("🏛️", "カード1,000枚", (st.cardsTotal || 0) >= 1000, "累計1,000枚めくる"),
      b("✅", "覚えた100枚", (st.learnedTotal || 0) >= 100, "「覚えた」累計100回"),
      b("🎯", "覚えた500枚", (st.learnedTotal || 0) >= 500, "「覚えた」累計500回"),
      b("🔥", "3日連続", eff >= 3 || (st.streak || 0) >= 3, "3日連続で勉強する"),
      b("⭐", "7日連続", eff >= 7 || (st.streak || 0) >= 7, "7日連続で勉強する"),
      b("👑", "30日連続", eff >= 30 || (st.streak || 0) >= 30, "30日連続で勉強する"),
      b("🏁", "1周完走10回", (st.completeTotal || 0) >= 10, "セットを10回完走する"),
      b("🎉", "今日の目標達成", dayGoals >= 1, "今日の目標を達成する"),
      b("🗓️", "週間目標達成", weekGoals >= 1 || wk.achieved, "週間目標を達成する")
    ];
  }
  var pendingRewards = [];
  function checkRewards() {
    rollDay();
    if (!S.stats.rewardsClaimed || typeof S.stats.rewardsClaimed !== "object") S.stats.rewardsClaimed = {};
    var claimed = S.stats.rewardsClaimed, granted = [];
    var daily = (S.stats.daily && typeof S.stats.daily === "object") ? S.stats.daily : {};
    var todayCards = (daily[todayStr()] || {}).cards || 0;
    var dayKey = "goal-day-" + todayStr();
    if (todayCards >= (S.stats.goalCards || 20) && !claimed[dayKey]) {
      claimed[dayKey] = 10; S.coins += 10;
      granted.push("🎉 今日の目標達成！ +10コイン");
    }
    var wk = weekInfo(), weekKey = "goal-week-" + wk.monday;
    if (wk.achieved && !claimed[weekKey]) {
      claimed[weekKey] = 50; S.coins += 50;
      granted.push("🗓️ 週間目標達成！ +50コイン");
    }
    var keys = Object.keys(claimed);
    if (keys.length > 150) {
      keys.sort();
      for (var i = 0; i < keys.length - 150; i++) delete claimed[keys[i]];
    }
    if (granted.length) {
      pendingRewards = pendingRewards.concat(granted);
      dailyEntry().coins += granted.length === 2 ? 60 : (granted[0].indexOf("週間") >= 0 ? 50 : 10);
      save();
    }
    return granted;
  }
  function partnerSummaryData() {
    rollDay();
    var daily = (S.stats.daily && typeof S.stats.daily === "object") ? S.stats.daily : {};
    var totalCards = 0, studyDays = 0;
    for (var k in daily) {
      totalCards += daily[k].cards || 0;
      if ((daily[k].cards || 0) > 0 || (daily[k].learned || 0) > 0) studyDays += 1;
    }
    var today = daily[todayStr()] || { cards: 0, learned: 0, coins: 0, seconds: 0 };
    return { exp: expInfo(), week: weekInfo(), badges: badges(),
             streak: effectiveStreakShared(), studyDays: studyDays,
             totalCards: totalCards, cardsTotal: S.stats.cardsTotal || 0,
             learnedTotal: S.stats.learnedTotal || 0,
             completeTotal: S.stats.completeTotal || 0,
             todayCards: today.cards || 0, goalCards: S.stats.goalCards || 20 };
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
  /* 回答イベント（2026-12-11 第4段階）: 単語帳の判定とドリルの○×で共用。
     answer_submit と answer_correct / answer_incorrect を対で送る。
     パラメータは科目・セットID等の集計用のみ（個人情報なし）。 */
  function trackAnswer(source, correct, params) {
    var o = { source: source, result: correct ? "correct" : "incorrect" };
    if (params) for (var k in params) o[k] = params[k];
    track("answer_submit", o);
    track(correct ? "answer_correct" : "answer_incorrect", o);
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

  /* ---- 解説クラスタ閲覧計測 kaisetsu-analytics-v1（2026-12-13）----
     解説頁（/wordbook/*-kaisetsu*.html、一覧ハブ kaisetsu-index は除く）で
     kaisetsu_view を1回だけ送る。全解説頁がこの shared.js を読むため
     ここに置く。page_view では読めない流入経路（単語帳→解説か検索直着地か）・
     科目・用語アンカー着地を正規化して送る。referrer は分類のみで URL は送らない。
     保存データには触れない。 */
  function kaisetsuSubject(file) {
    var prefix = file.split("-kaisetsu")[0];
    var bases = ["chireki-koumin", "butsuri-kiso", "kagaku-kiso",
      "seibutsu-kiso", "chigaku-kiso", "butsurikiso", "kagakukiso",
      "seibutsukiso", "chigakukiso", "rikakiso", "chugokugo", "kankokugo",
      "doitsugo", "furansugo", "nihonshi", "sekaishi", "sugaku2bc",
      "sugaku1a", "sugaku1", "butsuri", "seibutsu", "chigaku", "kokugo",
      "kagaku", "seikei", "chireki", "rinri", "chiri", "eigo", "joho",
      "rika", "shakai", "sugaku"];
    var alias = { "chireki-koumin": "chireki", "butsuri-kiso": "rikakiso",
      "kagaku-kiso": "rikakiso", "seibutsu-kiso": "rikakiso",
      "chigaku-kiso": "rikakiso", "butsurikiso": "rikakiso",
      "kagakukiso": "rikakiso", "seibutsukiso": "rikakiso",
      "chigakukiso": "rikakiso", "rika": "rikakiso" };
    for (var i = 0; i < bases.length; i++) {
      if (prefix.indexOf(bases[i]) === 0) return alias[bases[i]] || bases[i];
    }
    return "other";
  }
  function kaisetsuViewInit() {
    try {
      if (window.__paguoKaisetsuView) return;
      var m = location.pathname.match(/\/wordbook\/([^\/]*-kaisetsu[^\/]*\.html)$/);
      if (!m) return;
      window.__paguoKaisetsuView = true;
      var source = "direct";
      if (document.referrer) {
        try {
          var ref = new URL(document.referrer);
          if (ref.hostname !== location.hostname) source = "external";
          else if (ref.pathname === "/wordbook/" ||
                   ref.pathname === "/wordbook/index.html") source = "wordbook";
          else if (ref.pathname === "/wordbook/kaisetsu-index.html") source = "kaisetsu_index";
          else if (/\/wordbook\/[^\/]*-kaisetsu[^\/]*\.html$/.test(ref.pathname)) source = "kaisetsu";
          else source = "internal";
        } catch (e) { source = "direct"; }
      }
      track("kaisetsu_view", {
        site: location.hostname,
        host: location.hostname,
        page_path: location.pathname,
        subject: kaisetsuSubject(m[1]),
        source: source,
        has_anchor: location.hash && location.hash.length > 1 ? 1 : 0
      });
    } catch (e) { /* ignore */ }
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
    setWeeklyGoal: function (n) {
      if (typeof n !== "number" || n < 10 || n > 2000) return;
      S.stats.goalWeekly = Math.round(n); save();
    },
    loginInfo: loginInfo,
    touchLogin: touchLogin,
    /* 未受け取りのログイン特典チケットを受け取る（相棒育成ページで1回だけ呼ぶ）。
       受け取った枚数を返し、pending は0になるので再読み込みで二重に増えない。 */
    claimLoginTickets: function () {
      var n = S.loginPendingTickets || 0;
      if (n > 0) { S.loginPendingTickets = 0; save(); }
      return n;
    },
    checkRewards: checkRewards,
    popRewards: function () { var r = pendingRewards; pendingRewards = []; return r; },
    badges: badges,
    partnerSummary: partnerSummaryData,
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
      checkRewards();
      return { today: today, last7: last7, totalCards: totalCards, studyDays: studyDays,
               goalCards: S.stats.goalCards || 20,
               learnedTotal: S.stats.learnedTotal || 0, streak: S.stats.streak || 0,
               week: weekInfo(), exp: expInfo(), badges: badges() };
    },
    track: track,
    trackAnswer: trackAnswer,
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
      S = f; existed = true; save();
      touchLogin(); // 読み込んだ日もログイン1日分として数える（同日分は二重にならない）
      return true;
    },
    save: save
  };
  rollDay(); save();
  touchLogin();
  analyticsInit();
  kaisetsuViewInit();
})();
