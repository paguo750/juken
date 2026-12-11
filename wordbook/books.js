/* ぱぐおと受験：複数単語帳＋受験科目の共通部品（2026-12-12 追加ハブ）
   保存キー paguo-juken-wordbook-v1 に books / activeBookId / examSubjects を
   追加する。旧形式（marks のみ）は「メイン」単語帳へ移行する。
   WB.marks は常に「使用中の単語帳」の鏡として保つ（旧あいことば互換）。 */
(function(){
"use strict";
var SUBJECTS = [
  { id:"kokugo",    name:"国語",                    kyouka:"国語",     sets:["kyotsu-kokugo"] },
  { id:"chiri",     name:"地理総合・地理探究",      kyouka:"地理歴史", sets:["kyotsu-chiri"] },
  { id:"nihonshi",  name:"歴史総合・日本史探究",    kyouka:"地理歴史", sets:["kyotsu-nihonshi"] },
  { id:"sekaishi",  name:"歴史総合・世界史探究",    kyouka:"地理歴史", sets:["kyotsu-sekaishi"] },
  { id:"rinri",     name:"公共・倫理",              kyouka:"公民",     sets:["kyotsu-rinri"] },
  { id:"seikei",    name:"公共・政治経済",          kyouka:"公民",     sets:["kyotsu-seikei"] },
  { id:"chireki",   name:"地理総合・歴史総合・公共", kyouka:"公民",    sets:["kyotsu-chireki-koumin"] },
  { id:"sugaku1",   name:"数学Ⅰ",                   kyouka:"数学",     sets:["kyotsu-sugaku1"] },
  { id:"sugaku1a",  name:"数学Ⅰ・数学A",           kyouka:"数学",     sets:["kyotsu-sugaku1a"] },
  { id:"sugaku2bc", name:"数学Ⅱ・数学B・数学C",    kyouka:"数学",     sets:["kyotsu-sugaku2bc"] },
  { id:"rikakiso",  name:"理科基礎（4分野から2分野選択）", kyouka:"理科", sets:["kyotsu-butsuri-kiso","kyotsu-kagaku-kiso","kyotsu-seibutsu-kiso","kyotsu-chigaku-kiso"] },
  { id:"butsuri",   name:"物理",                    kyouka:"理科",     sets:["kyotsu-butsuri"] },
  { id:"kagaku",    name:"化学",                    kyouka:"理科",     sets:["kyotsu-kagaku"] },
  { id:"seibutsu",  name:"生物",                    kyouka:"理科",     sets:["kyotsu-seibutsu"] },
  { id:"chigaku",   name:"地学",                    kyouka:"理科",     sets:["kyotsu-chigaku"] },
  { id:"eigo",      name:"英語",                    kyouka:"外国語",
    sets:["kyotsu-eigo-s","kyotsu-eigo-a","kyotsu-eigo-b","kyotsu-eigo-c",
          "kyotsu-eigo-hojo","kyotsu-eigo-theme","kyotsu-eigo-jukugo"] },
  { id:"doitsugo",  name:"ドイツ語",                kyouka:"外国語",   sets:["kyotsu-doitsugo"] },
  { id:"furansugo", name:"フランス語",              kyouka:"外国語",   sets:["kyotsu-furansugo"] },
  { id:"chugokugo", name:"中国語",                  kyouka:"外国語",   sets:["kyotsu-chugokugo"] },
  { id:"kankokugo", name:"韓国語",                  kyouka:"外国語",   sets:["kyotsu-kankokugo"] },
  { id:"joho",      name:"情報Ⅰ",                   kyouka:"情報",     sets:["kyotsu-joho"] }
];
var subjectById = {};
SUBJECTS.forEach(function(s){ subjectById[s.id] = s; });
var setToSubject = {};
SUBJECTS.forEach(function(s){ s.sets.forEach(function(id){ setToSubject[id] = s.id; }); });

function uniq(list){
  var seen = {}, out = [];
  (list || []).forEach(function(r){ if (r && !seen[r]) { seen[r] = true; out.push(r); } });
  return out;
}
/* 旧形式→新形式の移行。何度呼んでも安全。
   books が無い（旧セーブ・旧あいことば）場合は marks を「メイン」にする。
   books がある場合は使用中の単語帳を marks へ鏡写しする。 */
function migrate(wb){
  if (!wb || typeof wb !== "object") wb = {};
  if (!Array.isArray(wb.marks)) wb.marks = [];
  if (!Array.isArray(wb.books) || !wb.books.length) {
    wb.books = [{ id: "main", name: "メイン", marks: uniq(wb.marks) }];
    wb.activeBookId = "main";
  }
  wb.books = wb.books.filter(function(b){ return b && b.id; }).map(function(b){
    return { id: String(b.id), name: String(b.name || "単語帳").slice(0, 30),
             marks: uniq(Array.isArray(b.marks) ? b.marks : []) };
  });
  if (!wb.books.length) wb.books = [{ id: "main", name: "メイン", marks: uniq(wb.marks) }];
  var active = null;
  wb.books.forEach(function(b){ if (b.id === wb.activeBookId) active = b; });
  if (!active) { active = wb.books[0]; wb.activeBookId = active.id; }
  wb.marks = active.marks.slice();
  if (!Array.isArray(wb.examSubjects)) wb.examSubjects = [];
  wb.examSubjects = wb.examSubjects.filter(function(id){ return !!subjectById[id]; });
  return wb;
}
/* 学習画面側が WB.marks を直接いじった後に呼ぶ：使用中の単語帳へ書き戻す */
function syncFromMarks(wb){
  /* migrate は marks を上書きするので、ここでは呼ばない。
     books が無ければ marks から「メイン」を作り、あれば marks を書き戻す。 */
  if (!Array.isArray(wb.books) || !wb.books.length) return migrate(wb);
  var active = activeBook(wb);
  if (!active) return migrate(wb);
  wb.activeBookId = active.id;
  active.marks = uniq(wb.marks);
  wb.marks = active.marks.slice();
  if (!Array.isArray(wb.examSubjects)) wb.examSubjects = [];
  return wb;
}
function activeBook(wb){
  var found = null;
  (wb.books || []).forEach(function(b){ if (b.id === wb.activeBookId) found = b; });
  return found || (wb.books || [])[0] || null;
}
function bookById(wb, id){
  var found = null;
  (wb.books || []).forEach(function(b){ if (b.id === id) found = b; });
  return found;
}
function setActive(wb, id){
  syncFromMarks(wb);
  var b = bookById(wb, id);
  if (!b) return null;
  wb.activeBookId = b.id;
  wb.marks = b.marks.slice();
  return b;
}
function createBook(wb, name){
  syncFromMarks(wb);
  var id = "book-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e6).toString(36);
  var b = { id: id, name: String(name || "新しい単語帳").slice(0, 30) || "新しい単語帳", marks: [] };
  wb.books.push(b);
  return b;
}
function renameBook(wb, id, name){
  var b = bookById(wb, id);
  if (!b) return null;
  b.name = String(name || "").slice(0, 30) || b.name;
  return b;
}
function deleteBook(wb, id){
  syncFromMarks(wb);
  if (wb.books.length <= 1) return false;
  var before = wb.books.length;
  wb.books = wb.books.filter(function(b){ return b.id !== id; });
  if (wb.books.length === before) return false;
  if (wb.activeBookId === id) {
    wb.activeBookId = wb.books[0].id;
    wb.marks = wb.books[0].marks.slice();
  }
  return true;
}
/* 指定した単語帳へ refs を追加。実際に追加された枚数を返す */
function addRefs(wb, bookId, refs){
  syncFromMarks(wb);
  var b = bookById(wb, bookId) || activeBook(wb);
  var have = {};
  b.marks.forEach(function(r){ have[r] = true; });
  var added = 0;
  (refs || []).forEach(function(r){
    if (r && !have[r]) { have[r] = true; b.marks.push(r); added++; }
  });
  if (b.id === wb.activeBookId) wb.marks = b.marks.slice();
  return added;
}
/* 全単語帳を通したユニーク枚数（節目・コイン連携用） */
function totalUnique(wb){
  syncFromMarks(wb);
  var seen = {}, n = 0;
  wb.books.forEach(function(b){
    b.marks.forEach(function(r){ if (!seen[r]) { seen[r] = true; n++; } });
  });
  return n;
}
window.JukenBooks = {
  SUBJECTS: SUBJECTS, subjectById: subjectById, setToSubject: setToSubject,
  migrate: migrate, syncFromMarks: syncFromMarks, activeBook: activeBook,
  bookById: bookById, setActive: setActive, createBook: createBook,
  renameBook: renameBook, deleteBook: deleteBook, addRefs: addRefs,
  totalUnique: totalUnique
};
})();
