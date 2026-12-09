/* 共テ満点への道学生ロスター30人＋イラスト
   - レア度1〜5 各6人。レア度（見た目の華やかさ）と学力の伸びは別軸（Ikeda指示 2026-12-07）
   - イラストは半リアルなアニメ調の個別WebP（students/<id>.webp、384px、写真base64埋め込みなし）
     2026-12-07 Ikeda指示「もう少しリアルな人間っぽく」でSVGパラメータ生成から描き直し。
     元シートと切り分けスクリプトは hidden_files/juken/student-art/
   - 全員、学ラン／セーラー服の制服姿。デザインはキャラごとに色・小物で個性を出す
   - 可愛い系の顔で統一。レア度が高いほど可愛くカッコよく（背景の華やかさと縁の色で差を付ける）
   - fav: 得意科目index（0国語1社会2数学3理科4英語5情報）、-1 は全科目得意 */
(function () {
  "use strict";
  var STUDENTS = [
    // レア度1（伸びやすい逆転枠）
    {id:"manabu", name:"まなぶ", rarity:1, type:"優等生学生", base:0.02, fav:2, growth:1.40, desc:"優等生学生。見た目は地味だが、学力の伸びは全学生で一番。",
     uni:"g", uniColor:"#2b3a55", hair:"short", hairColor:"#2e2620", skin:"#ffe3c2", eye:"#3a2c22", acc:"glasses", mouth:"smile"},
    {id:"paguo", name:"ぱぐお", rarity:1, type:"努力家学生", base:0.00, fav:0, growth:1.35, desc:"強がるけど、しっぽは正直。地味に伸びる努力家。",
     uni:"g", uniColor:"#2b3a55", hair:"pug", hairColor:"#e8d3ae", skin:"#f3e2c0", eye:"#2e2620", acc:"none", mouth:"pug"},
    {id:"gaku", name:"がく", rarity:1, type:"ヤンキー学生", base:0.00, fav:1, growth:1.25, desc:"ヤンキー学生。やると決めたら伸びる。社会が得意。",
     uni:"g", uniColor:"#3a3a42", hair:"spiky", hairColor:"#c9a13b", skin:"#ffd9ae", eye:"#3a2c22", acc:"earring", mouth:"grin"},
    {id:"nemu", name:"ねむ", rarity:1, type:"眠い学生", base:0.01, fav:5, growth:1.28, desc:"いつも眠そうだが、情報の授業だけ目が覚める。",
     uni:"s", uniColor:"#33506e", ribbon:"#7fa8c9", hair:"bob", hairColor:"#4a3628", skin:"#ffe9d2", eye:"#3a2c22", acc:"none", mouth:"sleepy"},
    {id:"gen", name:"げん", rarity:1, type:"ゲーマー学生", base:0.01, fav:5, growth:1.30, desc:"ゲームで鍛えた集中力を勉強に回すと伸びる。",
     uni:"g", uniColor:"#2b3a55", hair:"messy", hairColor:"#3b3b4a", skin:"#ffe3c2", eye:"#3a2c22", acc:"headphones", mouth:"smile"},
    {id:"taku", name:"たく", rarity:1, type:"帰宅部学生", base:0.00, fav:1, growth:1.27, desc:"帰宅部。放課後の時間を全部勉強に使えるのが強み。",
     uni:"g", uniColor:"#44506b", hair:"buzz", hairColor:"#241d18", skin:"#ffd9ae", eye:"#3a2c22", acc:"none", mouth:"flat"},
    // レア度2
    {id:"taiga", name:"たいが", rarity:2, type:"体育会学生", base:0.01, fav:3, growth:1.20, desc:"体育会学生。体力と根性で模試を回す。理科が得意。",
     uni:"g", uniColor:"#274b3a", hair:"buzz", hairColor:"#241d18", skin:"#f0c08a", eye:"#3a2c22", acc:"headband", mouth:"grin"},
    {id:"sora", name:"そら", rarity:2, type:"コツコツ学生", base:0.00, fav:4, growth:1.22, desc:"英語の音読が日課のコツコツ型。",
     uni:"s", uniColor:"#33506e", ribbon:"#c95f83", hair:"ponytail", hairColor:"#5a4030", skin:"#ffe9d2", eye:"#4a3226", acc:"none", mouth:"smile"},
    {id:"umi", name:"うみ", rarity:2, type:"暗記学生", base:0.02, fav:1, growth:1.18, desc:"歴史の年号を語呂で覚える暗記型。",
     uni:"s", uniColor:"#3d4a6b", ribbon:"#e0a83c", hair:"twintail", hairColor:"#6b4a2f", skin:"#ffe3c2", eye:"#4a3226", acc:"ribbon", mouth:"smile"},
    {id:"oto", name:"おと", rarity:2, type:"吹奏楽学生", base:0.02, fav:0, growth:1.16, desc:"吹奏楽部。リズム感で古文の暗唱も得意。",
     uni:"s", uniColor:"#4a3a5e", ribbon:"#b48fd6", hair:"long", hairColor:"#33261e", skin:"#ffe9d2", eye:"#3a2c22", acc:"pin", mouth:"smile"},
    {id:"iro", name:"いろ", rarity:2, type:"美術部学生", base:0.01, fav:1, growth:1.15, desc:"美術部。資料集の図版を眺めるのが好き。",
     uni:"s", uniColor:"#33506e", ribbon:"#5ca88a", hair:"bob", hairColor:"#7a4a3a", skin:"#ffe3c2", eye:"#4a3226", acc:"beret", mouth:"small"},
    {id:"aji", name:"あじ", rarity:2, type:"料理学生", base:0.02, fav:3, growth:1.19, desc:"料理好き。化学の計算はレシピの分量換算で鍛えた。",
     uni:"g", uniColor:"#5e4a33", hair:"curly", hairColor:"#4a3628", skin:"#ffd9ae", eye:"#3a2c22", acc:"none", mouth:"grin"},
    // レア度3
    {id:"hana", name:"はな", rarity:3, type:"読書学生", base:0.03, fav:0, growth:1.08, desc:"国語の読解が速い読書家。",
     uni:"s", uniColor:"#33506e", ribbon:"#c95f83", hair:"long", hairColor:"#4a3628", skin:"#ffe9d2", eye:"#5a3a2a", acc:"flower", mouth:"smile"},
    {id:"kaze", name:"かぜ", rarity:3, type:"計算学生", base:0.02, fav:2, growth:1.10, desc:"数学の計算が正確。",
     uni:"g", uniColor:"#2b3a55", hair:"center", hairColor:"#2e2620", skin:"#ffe3c2", eye:"#3a2c22", acc:"glasses", mouth:"small"},
    {id:"hoshi", name:"ほし", rarity:3, type:"実験学生", base:0.04, fav:3, growth:1.05, desc:"理科の実験が好き。",
     uni:"s", uniColor:"#2e5e5a", ribbon:"#8fd0c9", hair:"bun", hairColor:"#33261e", skin:"#ffe9d2", eye:"#3a4a5a", acc:"starpin", mouth:"smile"},
    {id:"bancho", name:"ばんちょう", rarity:3, type:"つっぱり番長学生", base:0.02, fav:1, growth:1.14, desc:"つっぱり番長。見た目は怖いが心は優しく、家庭のために受験を志した。家族を楽にしたい一心で、誰よりも真剣に勉強に取り組む。社会が得意。",
     uni:"g", uniColor:"#2e2e38", hair:"pompadour", hairColor:"#241d18", skin:"#ffd9ae", eye:"#3a2c22", acc:"none", mouth:"cool"},
    {id:"ei", name:"えい", rarity:3, type:"英語学生", base:0.03, fav:4, growth:1.09, desc:"洋楽で鍛えたリスニングが武器。",
     uni:"s", uniColor:"#33506e", ribbon:"#4db2e8", hair:"ponytail", hairColor:"#8a6a3b", skin:"#ffe9d2", eye:"#3a5a7a", acc:"earring", mouth:"grin"},
    {id:"piko", name:"ぴこ", rarity:3, type:"情報学生", base:0.02, fav:5, growth:1.12, desc:"プログラミングが趣味。情報は任せて。",
     uni:"g", uniColor:"#33334d", hair:"ahoge", hairColor:"#4a4a6b", skin:"#ffe3c2", eye:"#3a3a5e", acc:"headphones", mouth:"smile"},
    // レア度4
    {id:"tensai", name:"てんさい", rarity:4, type:"天才学生", base:0.09, fav:-1, growth:0.85, desc:"なんでもできる天才くん。全科目が得意で素質が高い。",
     uni:"g", uniColor:"#1f2c47", hair:"center", hairColor:"#1e1a24", skin:"#ffe9d2", eye:"#2b3a6b", acc:"glasses", mouth:"cool"},
    {id:"sakura", name:"さくら", rarity:4, type:"才色兼備学生", base:0.06, fav:0, growth:0.90, desc:"小論文も得意な文系の星。華やかさと実力を両立。",
     uni:"s", uniColor:"#5e3350", ribbon:"#e58aa5", hair:"long", hairColor:"#3b2d2d", skin:"#fff0e0", eye:"#6b3a4a", acc:"flower", mouth:"smile"},
    {id:"ryu", name:"りゅう", rarity:4, type:"人気者学生", base:0.07, fav:3, growth:0.88, desc:"理系の人気者。素質は高い。",
     uni:"g", uniColor:"#274b6b", hair:"spiky", hairColor:"#2e2620", skin:"#ffd9ae", eye:"#3a2c22", acc:"none", mouth:"grin"},
    {id:"tsuki", name:"つき", rarity:4, type:"帰国子女学生", base:0.07, fav:4, growth:0.92, desc:"英語はネイティブ級。素質は高い。",
     uni:"s", uniColor:"#33506e", ribbon:"#d6c25e", hair:"wavy", hairColor:"#a87a3f", skin:"#fff0e0", eye:"#3a6b8a", acc:"earring", mouth:"smile"},
    {id:"hayate", name:"はやて", rarity:4, type:"スポーツ万能学生", base:0.06, fav:3, growth:0.89, desc:"運動神経抜群で、理科の力学も得意。",
     uni:"g", uniColor:"#6b2733", hair:"short", hairColor:"#241d18", skin:"#f0c08a", eye:"#3a2c22", acc:"headband", mouth:"grin"},
    {id:"on", name:"おん", rarity:4, type:"ピアノ学生", base:0.06, fav:0, growth:0.91, desc:"ピアノ歴12年。集中力と国語の感性が武器。",
     uni:"s", uniColor:"#2b2b3d", ribbon:"#e8e3f5", hair:"bun", hairColor:"#241d20", skin:"#fff0e0", eye:"#4a3a5e", acc:"pin", mouth:"small"},
    // レア度5（華やかだが伸びはゆっくり）
    {id:"mirei", name:"みれい", rarity:5, type:"モデル激美人学生", base:0.08, fav:4, growth:0.70, desc:"モデル激美人学生。華やかさは随一、学力の伸びはゆっくり。",
     uni:"s", uniColor:"#7a2b4a", ribbon:"#f2c14e", hair:"wavy", hairColor:"#5a3226", skin:"#fff2e4", eye:"#7a3a5e", acc:"earring", mouth:"smile"},
    {id:"airi", name:"あいり", rarity:5, type:"アイドル学生", base:0.08, fav:0, growth:0.68, desc:"アイドル学生。ステージと勉強の二刀流、伸びはゆっくり。",
     uni:"s", uniColor:"#8a4a8a", ribbon:"#ff8fb3", hair:"twintail", hairColor:"#b45a7a", skin:"#fff2e4", eye:"#8a3a6b", acc:"ribbon", mouth:"grin"},
    {id:"ren", name:"れん", rarity:5, type:"高身長モデルイケメン学生", base:0.08, fav:2, growth:0.72, desc:"高身長モデルイケメン学生。見た目は華やか、伸びはゆっくり。",
     uni:"g", uniColor:"#1f2c47", hair:"center", hairColor:"#3b2d22", skin:"#ffe9d2", eye:"#4a3226", acc:"earring", mouth:"cool"},
    {id:"yume", name:"ゆめ", rarity:5, type:"子役俳優学生", base:0.08, fav:0, growth:0.69, desc:"子役出身の俳優学生。表現力は抜群、伸びはゆっくり。",
     uni:"g", uniColor:"#3a2b55", hair:"wavy", hairColor:"#2e2620", skin:"#fff0e0", eye:"#5a3a2a", acc:"starpin", mouth:"smile"},
    {id:"rizumu", name:"りずむ", rarity:5, type:"ダンサー学生", base:0.08, fav:4, growth:0.71, desc:"ダンスの大会で優勝する実力派。伸びはゆっくり。",
     uni:"s", uniColor:"#2b6b6b", ribbon:"#ffd23c", hair:"ponytail", hairColor:"#6b3a8a", skin:"#ffe3c2", eye:"#5a3a7a", acc:"earring", mouth:"grin"},
    {id:"kira", name:"きら", rarity:5, type:"インフルエンサー学生", base:0.08, fav:5, growth:0.67, desc:"フォロワー多数のインフルエンサー学生。伸びはゆっくり。",
     uni:"s", uniColor:"#b3541e", ribbon:"#ffe9a8", hair:"long", hairColor:"#c98a3b", skin:"#fff2e4", eye:"#8a5a2b", acc:"starpin", mouth:"grin"}
  ];

  var RING = {1:"#b9c6d0", 2:"#7fc49b", 3:"#4db2e8", 4:"#b48fd6", 5:"#e0b83c"};

  // イラスト表示（旧SVG生成と互換のため関数名は svg のまま）
  function svg(def, size) {
    size = size || 96;
    return '<img src="students/' + def.id + '.webp" width="' + size + '" height="' + size + '"'
      + ' alt="' + def.name + 'のイラスト" loading="lazy"'
      + ' style="object-fit:cover;border-radius:18%;border:' + (def.rarity >= 5 ? 3 : 2) + 'px solid ' + RING[def.rarity] + ';box-sizing:border-box;background:#eef2f5">';
  }

  function src(def) { return "students/" + def.id + ".webp"; }

  window.JukenStudents = { list: STUDENTS, svg: svg, src: src };
})();
