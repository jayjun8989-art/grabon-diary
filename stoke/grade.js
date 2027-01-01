/* 스토크 난이도 계산 (w1130 메인 벽). 앱(관리자 '홀드 등록' 저장)과 일괄 재계산이 함께 쓴다.
   홀드의 g: j 저그, n 보통, p 핀치, c 크림프, s 슬로퍼, t 발홀드(아주 작음). 없으면 보통.
   실제 완등 검증 전의 추정값이라 기준(CUT)은 체감 난이도 투표가 쌓이면 다시 맞춘다. */
(function (root) {
  var W = 1591, H = 1670, BOTTOM = 1660, PANEL = 75;
  var ANGLES = [39, 45, 49, 53, 56.5, 60, 64, 68].map(function (r) { return 90 - r; });
  var HEIGHTS = ANGLES.map(function (a) { return PANEL * Math.cos(a * Math.PI / 180); });
  var CM = HEIGHTS.reduce(function (s, h) { return s + h; }, 0) / (BOTTOM - 40);
  var BASE = { j: 0.2, n: 1.4, p: 2.2, c: 2.6, s: 3.1, t: 4.5 };
  /* 점수 → V1~V11 경계. V9 이상은 완등 자료가 없는 추정치(2027-01-01). 위쪽은 주대업·코치가 낸 문제 4개(V4~V6)에 맞춤(2026-12-31) */
  var CUT = [6.6, 7.6, 8.5, 10.8, 13.5, 16, 19, 20.8, 22.6, 24.4];

  /* 사진 y(픽셀) → 벽을 따라 잰 거리(cm)와 그 자리의 오버행 각도 */
  function surface(y) {
    var seen = (BOTTOM - y) * CM, len = 0;
    for (var i = 0; i < HEIGHTS.length; i++) {
      if (seen <= HEIGHTS[i]) return len + PANEL * Math.max(0, seen) / HEIGHTS[i];
      seen -= HEIGHTS[i]; len += PANEL;
    }
    return len;
  }
  function angle(y) { return ANGLES[Math.min(7, Math.floor(surface(y) / PANEL))]; }

  function same(a, b) { return Math.abs(a.x - b.x) < 0.004 && Math.abs(a.y - b.y) < 0.004; }

  /* 종류별로 벽 각도를 타는 정도. 슬로퍼가 가장 많이 탄다 */
  var TILT = { j: 0.15, n: 0.25, p: 0.3, c: 0.3, s: 0.6, t: 0.2 };

  function grip(h) {
    var g = BASE[h.g] != null ? h.g : 'n', r = h.r, v = BASE[g];
    /* 대표가 1(쉬움)~5(어려움) 단계를 정한 홀드는 크기 대신 단계를 쓴다 */
    if (h.lv >= 1 && h.lv <= 5) v += (g === 'j' ? [0, 0.3, 0.6, 0.9, 1.2] : [-0.7, -0.35, 0, 0.35, 0.7])[h.lv - 1];
    else if (g === 'j' || g === 'n') v += r < 16 ? 0.6 : r > 30 ? -0.3 : 0;
    else if (g === 'c') v += r < 12 ? 0.8 : r < 16 ? 0.3 : r > 22 ? -0.3 : 0;
    else if (g === 's') v += r > 45 ? -0.3 : r < 18 ? 0.5 : 0;
    else if (g === 'p') v += r > 30 ? -0.3 : r < 16 ? 0.3 : 0;
    /* 가운데 각도(37°)보다 누운 곳은 조금 어렵게, 서 있는 곳은 조금 쉽게 */
    v += (angle(h.y * H) - 37) / 14 * TILT[g];
    return Math.max(0, v);
  }

  /* holds: 문제의 홀드(t: s 시작, h, t 탑), wallHolds: 벽에 등록된 홀드(그립 정보) */
  function score(holds, wallHolds) {
    var full = holds.filter(function (h) { return h.t !== 'f'; }).map(function (h) {
      var w = (wallHolds || []).filter(function (x) { return same(x, h); })[0];
      return { x: h.x, y: h.y, r: h.r, t: h.t, g: w ? w.g : h.g, lv: w ? w.lv : h.lv };
    });
    var starts = full.filter(function (h) { return h.t === 's'; });
    if (!starts.length) return null;
    var low = Math.max.apply(null, starts.map(function (h) { return h.y; })) + 0.02;
    /* 시작 손보다 아래에 고른 홀드는 발 홀드로 보고 손 동작에서 뺀다 */
    full = full.filter(function (h) { return h.t !== 'h' || h.y <= low; });
    var rest = full.filter(function (h) { return h.t !== 's'; }).sort(function (a, b) { return b.y - a.y; });
    if (!rest.length) return null;
    /* 시작 두 손 중 위쪽 손에서 출발 */
    var chain = [starts.sort(function (a, b) { return a.y - b.y; })[0]].concat(rest);
    var moves = [], sum = 0;
    for (var i = 1; i < chain.length; i++) {
      var a = chain[i - 1], b = chain[i];
      var d = Math.hypot((a.x - b.x) * W * CM, surface(a.y * H) - surface(b.y * H));
      var af = 1 + (angle(b.y * H) - 25) / 60;
      moves.push((0.6 * grip(b) + 0.4 * grip(a) + 1) * Math.pow(Math.max(d, 30) / 55, 1.2) * af);
    }
    full.forEach(function (h) { sum += grip(h); });
    moves.sort(function (a, b) { return b - a; });
    return moves[0] + 0.5 * (moves[1] || 0) + 0.8 * sum / full.length + 0.08 * Math.max(0, chain.length - 6);
  }

  /* 대표 기준: 이 홀드를 손으로 잡는 문제는 적어도 V몇인가. 배열은 단계 1~5 순서.
     슬로퍼는 V1·V2 에 넣지 않는다. */
  var MINV = { j: [1, 1, 1, 2, 3], n: [1, 1, 2, 3, 4], p: [2, 2, 3, 4, 5], c: [2, 2, 3, 4, 5], s: [3, 3, 4, 5, 6], t: [5, 5, 5, 5, 5] };
  function minV(h) { return MINV[h.g] ? MINV[h.g][(h.lv || 3) - 1] : 1; }

  function grade(holds, wallHolds) {
    var s = score(holds, wallHolds);
    if (s === null) return null;
    var v = 1;
    while (v <= CUT.length && s >= CUT[v - 1]) v++;
    holds.forEach(function (h) {
      if (h.t === 'f') return;
      var w = (wallHolds || []).filter(function (x) { return same(x, h); })[0];
      v = Math.max(v, minV(w || h));
    });
    return v;
  }

  var api = { minV: minV, score: score, grade: grade, grip: grip, CUT: CUT, overhang: function (y) { return Math.round(angle(y * H)); } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StkGrade = api;
})(this);
