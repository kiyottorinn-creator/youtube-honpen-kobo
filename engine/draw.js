/* draw.js — 絵を描く部分。動画の書き出しと、ブラウザの見本ページで同じこの1本を使う。
   コマ飛びを避けるため、CSSのアニメーションやtransitionは一切使わない。
   「今が何コマ目か」を外から渡して、その瞬間の見た目をこちらで全部決める。 */
(function (global) {
  'use strict';

  var SIZES = {
    yoko: { w: 1920, h: 1080 },
    tate: { w: 1080, h: 1920 },
    thumb: { w: 1280, h: 720 }
  };

  var THEMES = {
    標準:   { bg: '#0d1526', bg2: '#16213c', ink: '#f4f7ff', sub: '#9fb0d4', accent: '#4ea8ff', accent2: '#ffc34d', line: '#2a3a60' },
    暖色:   { bg: '#1d1206', bg2: '#30200c', ink: '#fff8ee', sub: '#d8bb92', accent: '#ff9d3c', accent2: '#ffe08a', line: '#50381a' },
    寒色:   { bg: '#06161d', bg2: '#0c2733', ink: '#eefaff', sub: '#8fc0d0', accent: '#2fd4d4', accent2: '#b6ff7a', line: '#1b4350' }
  };

  function el(tag, style, text) {
    var n = document.createElement(tag);
    if (style) for (var k in style) n.style[k] = style[k];
    if (text != null) n.textContent = text;
    return n;
  }
  function ease(t) { return t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 3); }
  var FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",sans-serif';

  // 1行あたりの字数で折り返す（字幕は2行まで）
  function wrap(text, per) {
    var out = [], s = String(text);
    while (s.length > per) {
      var cut = per;
      for (var i = per; i > per - 8 && i > 0; i--) {
        if ('、。」）'.indexOf(s[i - 1]) >= 0) { cut = i; break; }
      }
      out.push(s.slice(0, cut)); s = s.slice(cut);
    }
    if (s) out.push(s);
    // 最後の行が1字だけになると、題名が1行増えて下の並びに当たる。前の行から1字送る。
    if (out.length > 1 && out[out.length - 1].length === 1) {
      var prev = out[out.length - 2];
      out[out.length - 2] = prev.slice(0, prev.length - 1);
      out[out.length - 1] = prev.slice(prev.length - 1) + out[out.length - 1];
    }
    return out;
  }

  // ── 図の種類ごとの描き方 ─────────────────────────
  function figure(box, type, items, reveal, animT, th, scale) {
    var wrapEl = el('div', { position: 'absolute', left: box.x + 'px', top: box.y + 'px',
      width: box.w + 'px', height: box.h + 'px' });
    var shown = items.slice(0, reveal);
    var n = shown.length;
    if (!n) return wrapEl;

    // 最後に出た項目だけ動かす
    function stateOf(i) {
      if (i < n - 1) return { o: 1, dy: 0, s: 1 };
      var t = ease(animT);
      return { o: t, dy: (1 - t) * 26 * scale, s: 0.97 + 0.03 * t };
    }

    var gap = 18 * scale;
    if (type === '対比') {
      var cols = [[], []];
      shown.forEach(function (raw, i) {
        var p = raw.split(/[:：]/);
        var head = p.length > 1 ? p[0].trim() : '';
        var body = p.length > 1 ? p.slice(1).join(':').trim() : raw;
        cols[/人|確認|見る/.test(head) ? 1 : 0].push({ head: head, body: body, i: i });
      });
      var cw = (box.w - gap) / 2;
      [0, 1].forEach(function (c) {
        var head = c === 0 ? '任せてよい' : '人が見る';
        var color = c === 0 ? th.accent : th.accent2;
        var col = el('div', { position: 'absolute', left: (c * (cw + gap)) + 'px', top: '0px', width: cw + 'px' });
        col.appendChild(el('div', { font: '700 ' + (34 * scale) + 'px ' + FONT, color: color,
          marginBottom: (18 * scale) + 'px', letterSpacing: '.04em' }, head));
        cols[c].forEach(function (it) {
          var st = stateOf(it.i);
          var card = el('div', { background: 'rgba(255,255,255,.06)', border: '2px solid ' + th.line,
            borderLeft: '8px solid ' + color, borderRadius: (14 * scale) + 'px',
            padding: (22 * scale) + 'px ' + (24 * scale) + 'px', marginBottom: (16 * scale) + 'px',
            font: '600 ' + (38 * scale) + 'px ' + FONT, color: th.ink, lineHeight: '1.35',
            opacity: st.o, transform: 'translateY(' + st.dy + 'px)' }, it.body);
          col.appendChild(card);
        });
        wrapEl.appendChild(col);
      });
      return wrapEl;
    }

    if (type === '数字') {
      shown.forEach(function (raw, i) {
        var m = raw.match(/^(.*?)[\s　]+([0-9０-９]+\S*)$/);
        var label = m ? m[1] : raw, value = m ? m[2] : '';
        var st = stateOf(i);
        var card = el('div', { background: 'rgba(255,255,255,.06)', border: '2px solid ' + th.line,
          borderRadius: (18 * scale) + 'px', padding: (26 * scale) + 'px ' + (30 * scale) + 'px',
          marginBottom: gap + 'px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          opacity: st.o, transform: 'translateY(' + st.dy + 'px)' });
        card.appendChild(el('div', { font: '600 ' + (40 * scale) + 'px ' + FONT, color: th.sub }, label));
        card.appendChild(el('div', { font: '800 ' + (76 * scale) + 'px ' + FONT, color: th.accent2,
          letterSpacing: '.02em' }, value));
        wrapEl.appendChild(card);
      });
      return wrapEl;
    }

    shown.forEach(function (raw, i) {
      var st = stateOf(i);
      var row = el('div', { display: 'flex', alignItems: 'center', marginBottom: gap + 'px',
        opacity: st.o, transform: 'translateY(' + st.dy + 'px) scale(' + st.s + ')', transformOrigin: 'left center' });
      var badge;
      if (type === '手順') {
        badge = el('div', { flex: '0 0 auto', width: (62 * scale) + 'px', height: (62 * scale) + 'px',
          borderRadius: '50%', background: th.accent, color: '#06101f',
          font: '800 ' + (34 * scale) + 'px ' + FONT, display: 'flex', alignItems: 'center',
          justifyContent: 'center', marginRight: (22 * scale) + 'px' }, String(i + 1));
      } else if (type === '流れ') {
        badge = el('div', { flex: '0 0 auto', width: (62 * scale) + 'px', height: (62 * scale) + 'px',
          color: th.accent, font: '800 ' + (46 * scale) + 'px ' + FONT, display: 'flex',
          alignItems: 'center', justifyContent: 'center', marginRight: (22 * scale) + 'px' }, i === 0 ? '▶' : '↓');
      } else {
        badge = el('div', { flex: '0 0 auto', width: (22 * scale) + 'px', height: (22 * scale) + 'px',
          borderRadius: '50%', background: th.accent, marginRight: (28 * scale) + 'px' });
      }
      row.appendChild(badge);
      row.appendChild(el('div', { font: '600 ' + (44 * scale) + 'px ' + FONT, color: th.ink,
        lineHeight: '1.3', background: 'rgba(255,255,255,.05)', border: '2px solid ' + th.line,
        borderRadius: (14 * scale) + 'px', padding: (18 * scale) + 'px ' + (26 * scale) + 'px', flex: '1 1 auto' }, raw));
      wrapEl.appendChild(row);
    });
    return wrapEl;
  }

  // ── 表紙（YouTubeのサムネ用・1280x720）────────────
  function drawThumb(state, mount) {
    var th = THEMES[(state.scene && state.scene.color) || '標準'] || THEMES['標準'];
    var root = mount || document.getElementById('stage');
    root.textContent = '';
    root.style.cssText = 'position:relative;overflow:hidden;width:1280px;height:720px;' +
      'background:linear-gradient(135deg,' + th.bg + ' 0%,' + th.bg2 + ' 100%);font-family:' + FONT + ';';
    root.appendChild(el('div', { position: 'absolute', left: '0px', top: '0px', width: '18px',
      height: '720px', background: th.accent2 }));
    var BW = 740, lines = null, fs2 = 82;
    [82, 72, 64, 56, 48, 42].some(function (f) {   // 3行に収まる一番大きい字を選ぶ
      var cand = wrap(state.scene.title, Math.floor(BW / f));
      if (cand.length <= 3) { lines = cand; fs2 = f; return true; }
      return false;
    });
    if (!lines) { lines = wrap(state.scene.title, Math.floor(BW / 42)).slice(0, 3); fs2 = 42; }
    var box = el('div', { position: 'absolute', left: '72px', top: '110px', width: BW + 'px' });
    lines.forEach(function (l) {
      box.appendChild(el('div', { font: '900 ' + fs2 + 'px ' + FONT, color: th.ink, lineHeight: '1.18',
        letterSpacing: '-.02em', whiteSpace: 'nowrap' }, l));
    });
    box.appendChild(el('div', { marginTop: '30px', font: '700 34px ' + FONT, color: th.accent2,
      whiteSpace: 'nowrap' }, state.lead || ''));
    root.appendChild(box);
    var rail = el('div', { position: 'absolute', right: '64px', top: '150px', width: '380px' });
    (state.points || []).slice(0, 3).forEach(function (t, i) {
      var row = el('div', { display: 'flex', alignItems: 'center', marginBottom: '22px' });
      row.appendChild(el('div', { flex: '0 0 auto', width: '52px', height: '52px', borderRadius: '13px',
        background: th.accent, color: '#06101f', font: '800 28px ' + FONT, display: 'flex',
        alignItems: 'center', justifyContent: 'center', marginRight: '18px' }, String(i + 1)));
      row.appendChild(el('div', { font: '700 30px ' + FONT, color: th.ink, lineHeight: '1.3' }, t));
      rail.appendChild(row);
    });
    root.appendChild(rail);
    root.appendChild(el('div', { position: 'absolute', left: '72px', bottom: '40px', width: '1140px',
      font: '700 26px ' + FONT, color: th.sub, whiteSpace: 'nowrap', overflow: 'hidden',
      textOverflow: 'ellipsis' }, state.byline || ''));
    return root;
  }

  // ── 1コマを描く ─────────────────────────────────
  // state = { mode, scene, chapter, cutText, reveal, animT, progress, chapterNo, watermark }
  function draw(state, mount) {
    var mode = state.mode || 'yoko';
    var size = SIZES[mode];
    var th = THEMES[(state.scene && state.scene.color) || '標準'] || THEMES['標準'];
    var scale = mode === 'yoko' ? 1 : mode === 'tate' ? 0.92 : 0.8;
    var root = mount || document.getElementById('stage');
    root.textContent = '';
    root.style.cssText = 'position:relative;overflow:hidden;width:' + size.w + 'px;height:' + size.h + 'px;' +
      'background:linear-gradient(145deg,' + th.bg + ' 0%,' + th.bg2 + ' 100%);font-family:' + FONT + ';';

    var ch = state.scene.chapters[state.chapter] || { title: '', figure: { type: 'リスト', items: [] } };
    var pad = mode === 'tate' ? 64 : 96;

    // 上の帯: 題と章番号
    var head = el('div', { position: 'absolute', left: pad + 'px', top: (mode === 'tate' ? 60 : 44) + 'px',
      width: (size.w - pad * 2) + 'px', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' });
    head.appendChild(el('div', { font: '600 ' + (30 * scale) + 'px ' + FONT, color: th.sub,
      letterSpacing: '.02em' }, state.scene.title));
    head.appendChild(el('div', { font: '700 ' + (28 * scale) + 'px ' + FONT, color: th.accent },
      '第' + (state.chapter + 1) + '章 / ' + state.scene.chapters.length));
    root.appendChild(head);

    // 章タイトルと図
    var titleTop = mode === 'tate' ? 180 : 190;
    if (mode === 'yoko') {
      var tw = 620;
      var tbox = el('div', { position: 'absolute', left: pad + 'px', top: titleTop + 'px', width: tw + 'px' });
      tbox.appendChild(el('div', { width: '96px', height: '10px', background: th.accent2,
        borderRadius: '6px', marginBottom: '28px' }));
      wrap(ch.title, 11).forEach(function (l) {
        tbox.appendChild(el('div', { font: '800 62px ' + FONT, color: th.ink, lineHeight: '1.26',
          letterSpacing: '-.01em' }, l));
      });
      root.appendChild(tbox);
      // 章の並び（今どこを話しているかを出しておく。長い動画ほどこれが効く）
      // 章が増えても字幕の帯に当たらないように、入る高さから1行の高さを決める
      // 開始位置は決め打ちにしない。章名が3行になる回があり、固定値だと下の並びに重なった。
      var railTop = titleTop + Math.ceil(tbox.getBoundingClientRect().height) + 34;
      var railRoom = (size.h - 230 - 44) - railTop;       // 字幕の帯の手前で止める
      var rowH = Math.max(26, Math.min(48, Math.floor(railRoom / state.scene.chapters.length)));
      var badge = Math.min(34, rowH - 6), fsz = Math.min(26, Math.round(rowH * 0.56));
      var rail = el('div', { position: 'absolute', left: pad + 'px', top: railTop + 'px', width: tw + 'px' });
      state.scene.chapters.forEach(function (c, i) {
        var on = i === state.chapter;
        var row = el('div', { display: 'flex', alignItems: 'center', height: rowH + 'px', opacity: on ? 1 : 0.42 });
        row.appendChild(el('div', { flex: '0 0 auto', width: badge + 'px', height: badge + 'px', borderRadius: '9px',
          background: on ? th.accent : 'transparent', border: '2px solid ' + (on ? th.accent : th.line),
          color: on ? '#06101f' : th.sub, font: '800 ' + Math.round(badge * 0.56) + 'px ' + FONT, display: 'flex',
          alignItems: 'center', justifyContent: 'center', marginRight: '16px', boxSizing: 'border-box' }, String(i + 1)));
        row.appendChild(el('div', { font: (on ? '700 ' : '500 ') + fsz + 'px ' + FONT,
          color: on ? th.ink : th.sub, whiteSpace: 'nowrap', overflow: 'hidden',
          textOverflow: 'ellipsis', maxWidth: (tw - badge - 30) + 'px' }, c.title));
        rail.appendChild(row);
      });
      root.appendChild(rail);
      root.appendChild(figure({ x: pad + tw + 70, y: titleTop - 10, w: size.w - pad * 2 - tw - 70, h: 620 },
        ch.figure.type, ch.figure.items, state.reveal, state.animT, th, 1));
    } else {
      var tbox2 = el('div', { position: 'absolute', left: pad + 'px', top: titleTop + 'px', width: (size.w - pad * 2) + 'px' });
      tbox2.appendChild(el('div', { width: '88px', height: '10px', background: th.accent2,
        borderRadius: '6px', marginBottom: '24px' }));
      wrap(ch.title, 14).forEach(function (l) {
        tbox2.appendChild(el('div', { font: '800 64px ' + FONT, color: th.ink, lineHeight: '1.26' }, l));
      });
      root.appendChild(tbox2);
      root.appendChild(figure({ x: pad, y: titleTop + 260, w: size.w - pad * 2, h: 900 },
        ch.figure.type, ch.figure.items, state.reveal, state.animT, th, 0.92));
    }

    // 字幕（最大2行）
    var subT = ease(Math.min(1, state.animT * 2.5));
    var band = el('div', { position: 'absolute', left: '0px',
      top: (mode === 'tate' ? size.h - 420 : size.h - 230) + 'px', width: size.w + 'px',
      padding: '0 ' + pad + 'px', boxSizing: 'border-box', textAlign: 'center' });
    var inner = el('div', { display: 'inline-block', background: 'rgba(3,8,18,.72)',
      border: '2px solid ' + th.line, borderRadius: '18px', padding: '20px 36px',
      maxWidth: (size.w - pad * 2) + 'px', opacity: 0.25 + 0.75 * subT });
    wrap(state.cutText || '', mode === 'tate' ? 19 : 30).slice(0, 2).forEach(function (l) {
      inner.appendChild(el('div', { font: '700 ' + (mode === 'tate' ? 50 : 48) + 'px ' + FONT,
        color: th.ink, lineHeight: '1.42', whiteSpace: 'nowrap' }, l));
    });
    inner.dataset.koboRole = 'subtitle';
    band.appendChild(inner);
    root.appendChild(band);

    // 進行バーと透かし
    root.appendChild(el('div', { position: 'absolute', left: '0px', bottom: '0px',
      width: Math.round(size.w * (state.progress || 0)) + 'px', height: '10px', background: th.accent }));
    root.appendChild(el('div', { position: 'absolute', right: pad + 'px',
      bottom: (mode === 'tate' ? 150 : 40) + 'px', font: '600 ' + (24 * scale) + 'px ' + FONT,
      color: 'rgba(255,255,255,.34)' }, state.watermark || ''));
    if (state.clock) root.appendChild(el('div', { position: 'absolute', left: pad + 'px',
      bottom: (mode === 'tate' ? 150 : 40) + 'px', font: '700 ' + (24 * scale) + 'px ' + FONT,
      color: 'rgba(255,255,255,.34)', letterSpacing: '.06em' }, state.clock));
    return root;
  }

  // 検査1: 画面の外に出ている文字   検査2: 文字同士が重なっている所
  // 「字幕とだけ比べる」書き方にしていたせいで、表紙の題と肩書の重なりを見逃した。
  // 文字の入った箱を総当たりで比べる形に直してある（1コマ30個ほどなので十分速い）。
  function overflow(mount) {
    var root = mount || document.getElementById('stage');
    var box = root.getBoundingClientRect();
    var bad = [], boxes = [];
    root.querySelectorAll('div').forEach(function (n) {
      if (!n.textContent || n.children.length) return;
      var r = n.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      var at = { text: n.textContent.slice(0, 24), left: Math.round(r.left - box.left),
        right: Math.round(r.right - box.left), top: Math.round(r.top - box.top), bottom: Math.round(r.bottom - box.top) };
      if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) {
        bad.push(Object.assign({ kind: 'はみ出し' }, at)); return;
      }
      boxes.push(at);
    });
    for (var i = 0; i < boxes.length; i++) {
      for (var j = i + 1; j < boxes.length; j++) {
        var a = boxes[i], b = boxes[j];
        var ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        var oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 4 && oy > 4) bad.push({ kind: '重なり', text: a.text, text2: b.text,
          left: a.left, right: a.right, top: a.top, bottom: a.bottom, overlap: ox + 'x' + oy });
      }
    }
    return bad;
  }

  global.KOBO = { draw: draw, drawThumb: drawThumb, overflow: overflow, SIZES: SIZES, THEMES: THEMES, wrap: wrap };
})(window);
