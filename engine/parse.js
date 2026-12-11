/* parse.js — 台本テキストを設計図に変える部分。
   動画を書き出す側（1_plan.js）と、ブラウザの見本ページの両方がこの1本を読む。
   別々に書くと、見本で確かめた結果と出来上がりが食い違う。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KOBO_PARSE = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var FIG_TYPES = ['リスト', '流れ', '対比', '手順', '数字'];

  function parse(text) {
    var scene = { title: '', byline: '', color: '標準', chapters: [] };
    var cur = null;
    text.split('\n').forEach(function (raw, i) {
      var line = raw.trim(), m;
      if (!line) return;
      if ((m = line.match(/^#\s*題:\s*(.+)$/))) { scene.title = m[1].trim(); return; }
      if ((m = line.match(/^#\s*肩書:\s*(.+)$/))) { scene.byline = m[1].trim(); return; }
      if ((m = line.match(/^#\s*色:\s*(.+)$/))) { scene.color = m[1].trim(); return; }
      if ((m = line.match(/^##\s*章:\s*(.+)$/))) {
        cur = { title: m[1].trim(), figure: { type: 'リスト', items: [] }, lines: [] };
        scene.chapters.push(cur); return;
      }
      if ((m = line.match(/^図:\s*(.+)$/))) {
        if (!cur) throw new Error((i + 1) + '行目: 「図:」より先に「## 章:」が必要です');
        if (FIG_TYPES.indexOf(m[1].trim()) < 0)
          throw new Error((i + 1) + '行目: 図の種類「' + m[1].trim() + '」は使えません（使えるのは ' + FIG_TYPES.join(' / ') + '）');
        cur.figure.type = m[1].trim(); return;
      }
      if ((m = line.match(/^-\s*(.+)$/))) {
        if (!cur) throw new Error((i + 1) + '行目: 項目より先に「## 章:」が必要です');
        cur.figure.items.push(m[1].trim()); return;
      }
      if ((m = line.match(/^語り:\s*(.+)$/))) {
        if (!cur) throw new Error((i + 1) + '行目: 語りより先に「## 章:」が必要です');
        cur.lines.push(m[1].trim()); return;
      }
      if (line.charAt(0) === '#') return;
      throw new Error((i + 1) + '行目: 書式が分かりません → ' + line);
    });
    return scene;
  }

  function validate(scene) {
    var ng = [];
    if (!scene.title) ng.push('「# 題:」がありません');
    if (!scene.chapters.length) ng.push('「## 章:」が1つもありません');
    scene.chapters.forEach(function (c, i) {
      if (!c.lines.length) ng.push('第' + (i + 1) + '章「' + c.title + '」に語りが1文もありません');
      if (!c.figure.items.length) ng.push('第' + (i + 1) + '章「' + c.title + '」に図の項目がありません');
      if (c.figure.items.length > 6) ng.push('第' + (i + 1) + '章の図の項目が' + c.figure.items.length + '個あります（6個まで）');
      if (c.title.length > 26) ng.push('第' + (i + 1) + '章の章名が' + c.title.length + '字あります（26字まで）');
      c.lines.forEach(function (l, j) {
        if (l.length > 42) ng.push('第' + (i + 1) + '章の' + (j + 1) + '文目が' + l.length + '字あります（字幕が2行で収まる42字まで）');
      });
    });
    return ng;
  }

  // 語りの進み方に合わせて、図の項目を1つずつ出す
  function cuts(scene) {
    var list = [], t = 0;
    scene.chapters.forEach(function (c, ci) {
      var n = c.figure.items.length;
      c.lines.forEach(function (text, li) {
        var denom = Math.max(1, c.lines.length - 1);
        var reveal = li === 0 ? 0 : Math.min(n, Math.ceil(li / denom * n));
        list.push({ index: t++, chapter: ci, lineInChapter: li, text: text, reveal: reveal,
          isChapterHead: li === 0, isLast: li === c.lines.length - 1 });
      });
    });
    return list;
  }

  // 語りの字数から尺を見積もる（実測の読み上げ速度 5.84字/秒・文のあとの間 0.35秒）
  function estimate(scene, cps, pause) {
    cps = cps || 5.84; pause = pause == null ? 0.35 : pause;
    var n = 0, chars = 0;
    scene.chapters.forEach(function (c) { c.lines.forEach(function (l) { n++; chars += l.length; }); });
    return { lines: n, chars: chars, sec: +(chars / cps + n * pause).toFixed(1) };
  }

  return { parse: parse, validate: validate, cuts: cuts, estimate: estimate, FIG_TYPES: FIG_TYPES };
});
