/* app.js — 見本ページの動かす部分。
   台本の読み取り（engine/parse.js）も絵（engine/draw.js）も、動画を書き出すときと同じファイルを読む。 */
(function () {
  'use strict';
  var ta = document.getElementById('daihon');
  var stage = document.getElementById('stage');
  var slider = document.getElementById('pos');
  var statEl = document.getElementById('stat');
  var errEl = document.getElementById('err');
  var checkEl = document.getElementById('check');
  var scene = null, cuts = [];

  function fit() {
    var box = document.getElementById('stagewrap');
    stage.style.transform = 'scale(' + (box.clientWidth / 1920) + ')';
  }
  window.addEventListener('resize', fit);

  function redraw() {
    if (!cuts.length) return;
    var i = Math.min(cuts.length - 1, +slider.value);
    var c = cuts[i];
    window.KOBO.draw({ mode: 'yoko', scene: scene, chapter: c.chapter, cutText: c.text,
      reveal: c.reveal, animT: 1, progress: i / Math.max(1, cuts.length - 1),
      watermark: '見本（架空の例です）',
      clock: String(Math.floor(i / cuts.length * (est().sec) / 60)).padStart(2, '0') + ':' +
             String(Math.floor(i / cuts.length * est().sec % 60)).padStart(2, '0') }, stage);
    fit();
    document.getElementById('poslabel').textContent = (i + 1) + ' / ' + cuts.length + ' カット目';
  }
  function est() { return window.KOBO_PARSE.estimate(scene); }

  function load() {
    errEl.textContent = '';
    try {
      scene = window.KOBO_PARSE.parse(ta.value);
      var ng = window.KOBO_PARSE.validate(scene);
      if (ng.length) { errEl.innerHTML = '<div class="note">台本で止まりました:<br>・' + ng.join('<br>・') + '</div>'; return; }
      cuts = window.KOBO_PARSE.cuts(scene);
      slider.max = String(cuts.length - 1);
      if (+slider.value > cuts.length - 1) slider.value = '0';
      var e = est();
      var mm = Math.floor(e.sec / 60), ss = Math.round(e.sec % 60);
      statEl.innerHTML = '<div>章 <b>' + scene.chapters.length + '</b></div>' +
        '<div>カット <b>' + cuts.length + '</b></div>' +
        '<div>語り <b>' + e.chars + '</b> 字</div>' +
        '<div>見込みの尺 <b>' + mm + '分' + (ss < 10 ? '0' : '') + ss + '秒</b></div>' +
        '<div>' + (e.sec >= 480 ? '動画内広告を入れられる長さ（8分以上）' : '8分に足りません（あと約' + Math.ceil((480 - e.sec) / 5.84) + '字）') + '</div>';
      redraw();
    } catch (ex) { errEl.innerHTML = '<div class="note">' + ex.message + '</div>'; }
  }

  function check() {
    if (!cuts.length) return;
    var bad = [], n = 0;
    cuts.forEach(function (c, i) {
      [0, 0.5, 1].forEach(function (t) {
        window.KOBO.draw({ mode: 'yoko', scene: scene, chapter: c.chapter, cutText: c.text,
          reveal: c.reveal, animT: t, progress: i / cuts.length, watermark: '見本（架空の例です）', clock: '00:00' }, stage);
        n++;
        window.KOBO.overflow(stage).forEach(function (b) { bad.push({ cut: i + 1, t: t, b: b }); });
      });
    });
    redraw();
    var rows = bad.slice(0, 12).map(function (x) {
      return '<tr><td>' + x.cut + '</td><td>' + x.b.kind + '</td><td>' + x.b.text + (x.b.text2 ? ' ／ ' + x.b.text2 : '') + '</td></tr>';
    }).join('');
    checkEl.innerHTML = '<p class="' + (bad.length ? 'ng' : 'ok') + '"><b>' + n + 'コマを点検。見つかった事故 ' + bad.length + '件</b></p>' +
      (bad.length ? '<table><tr><th>カット</th><th>種類</th><th>場所</th></tr>' + rows + '</table>' :
       '<p class="cap">画面外へのはみ出しも、文字同士の重なりもありませんでした。</p>');
  }

  document.getElementById('apply').addEventListener('click', load);
  document.getElementById('check').previousElementSibling; // no-op
  document.getElementById('run').addEventListener('click', check);
  slider.addEventListener('input', redraw);
  fetch('daihon.txt').then(function (r) { return r.text(); })
    .then(function (t) { ta.value = t; load(); })
    .catch(function () { load(); });


  // 実測値（facts.json）は工房の out/check.json と out/make.json からの転記
  fetch('facts.json').then(function (r) { return r.json(); }).then(function (f) {
    var el = document.getElementById('facts');
    if (!el) return;
    var mm = Math.floor(f.honpen.duration / 60), ss = Math.round(f.honpen.duration % 60);
    var tm = Math.floor(f.total_sec / 60), ts = Math.round(f.total_sec % 60);
    el.innerHTML =
      '<div>本編 <b>' + mm + '分' + (ss < 10 ? '0' : '') + ss + '秒</b></div>' +
      '<div>画面 <b>' + f.honpen.width + '×' + f.honpen.height + '</b></div>' +
      '<div>ショート <b>' + f.shorts.map(function (s) { return s.duration + '秒'; }).join(' / ') + '</b></div>' +
      '<div>1回のコマンドにかかった時間 <b>' + tm + '分' + (ts < 10 ? '0' : '') + ts + '秒</b></div>' +
      '<div>検査 <b>' + f.checks_passed + ' / ' + f.checks_total + ' 通過</b></div>';
  }).catch(function () {});
})();
