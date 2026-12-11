/* =========================================================
   サーブの打ち方アニメーション（正面やや斜めから見た人物）
   <figure class="form" data-kind="under|drop|side"><svg></svg>...</figure>

   人物は身長170cmの骨格（cm単位の3D座標）で作り、
   手の位置を決めると肘・膝の曲がりを自動計算（2関節IK）します。
   キーフレームはなめらかな曲線（エルミート補間）でつなぎ、
   打つ瞬間の前後はスローモーションにします。
     x：人物の左右（人物から見て右手側がマイナス）
     y：高さ（地面=0）
     z：前後（人物の前方＝見ている人の方向がプラス）
   ========================================================= */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };

  /* ---------- ベクトル ---------- */
  const add = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
  const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  const mul = (a, s) => [a[0]*s, a[1]*s, a[2]*s];
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const nrm = a => mul(a, 1 / (len(a) || 1));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rotY = (p, deg) => { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [p[0]*c + p[2]*s, p[1], -p[0]*s + p[2]*c]; };

  // キーフレーム [[時刻, 値...], ...] をなめらかにつなぐ（3次エルミート補間）
  function spline(keys, t) {
    const n = keys.length;
    if (t <= keys[0][0]) return keys[0].slice(1);
    if (t >= keys[n-1][0]) return keys[n-1].slice(1);
    let i = 0; while (t > keys[i+1][0]) i++;
    const k0 = keys[i], k1 = keys[i+1], h = k1[0] - k0[0], u = (t - k0[0]) / h;
    const tan = j => {
      if (j <= 0 || j >= n - 1) return null;
      const a = keys[j-1], b = keys[j+1], c = keys[j];
      // 前後の値が同じ側（山・谷）なら止める → 行き過ぎを防ぐ
      return c.slice(1).map((v, m) => ((b[m+1]-v) * (v-a[m+1]) <= 0) ? 0 : (b[m+1]-a[m+1]) / (b[0]-a[0]));
    };
    const m0 = tan(i), m1 = tan(i+1);
    const h00 = 2*u*u*u - 3*u*u + 1, h10 = u*u*u - 2*u*u + u, h01 = -2*u*u*u + 3*u*u, h11 = u*u*u - u*u;
    return k0.slice(1).map((v, m) => h00*v + h10*h*(m0 ? m0[m] : 0) + h01*k1[m+1] + h11*h*(m1 ? m1[m] : 0));
  }

  // 2関節IK：付け根 root から先端 target へ、長さ a・b の2本の骨。pole の方向に関節を曲げる
  function ik(root, target, a, b, pole) {
    let d = sub(target, root), dist = len(d);
    const maxD = a + b - .3;
    if (dist > maxD) { d = mul(d, maxD / dist); dist = maxD; }
    const u = nrm(d);
    const v = nrm(sub(pole, mul(u, dot(pole, u))));
    const cosA = Math.max(-1, Math.min(1, (a*a + dist*dist - b*b) / (2*a*dist)));
    const joint = add(root, add(mul(u, a * cosA), mul(v, a * Math.sqrt(1 - cosA*cosA))));
    return [joint, add(root, d)];
  }

  // 放物線：P0 から H へ、最高点の高さ top を通る
  function toss(P0, H, top, u) {
    const d = H[1] - P0[1], E = Math.max(top - P0[1], d + .1, .1);
    const B = 4*E - 2*d, a = (B + Math.sqrt(Math.max(0, B*B - 4*d*d))) / 2, b = a + d;
    return [lerp(P0[0], H[0], u), P0[1] + b*u - a*u*u, lerp(P0[2], H[2], u)];
  }

  /* ---------- 投影（少し斜め・少し上から） ---------- */
  const VW = 320, VH = 340, K = 1.6, G = 322, CX = 192;
  const YAW = -32 * Math.PI / 180, cyw = Math.cos(YAW), syw = Math.sin(YAW);
  const P = p => {
    const x = p[0]*cyw + p[2]*syw, z = -p[0]*syw + p[2]*cyw;
    return [CX + x * K, G - p[1] * K + z * K * .15, z];
  };

  /* ---------- 体の寸法（cm） ---------- */
  const UA = 30, FA = 26, TH = 44, SN = 42, HANDLE = 12, FACE = 26, FACEW = 19, WAIST = 100, BALL_R = 5;

  /* ---------- 3種類のサーブ ----------
     R：右手の位置／PD：パドルの向き／L：左手の位置
     C：膝の曲げ（重心の下がり）／LEAN：前傾／ROT：体のひねり（度、プラス＝右肩を後ろへ）
     contact：打つ瞬間／release：ボールを離す瞬間／swing：軌跡を描く区間            */
  const KIND = {
    under: {
      ok: true, contact: .5, release: .3, swing: [.36, .66], top: 124, label: '◯ 腰より下で、下から上へ',
      C: [[0,4],[.38,10],[.5,13],[.66,6],[1,4]], LEAN: [[0,3],[.5,9],[1,4]],
      ROT: [[0,0],[.38,16],[.5,4],[.72,-16],[1,-16]],
      R: [[0,-22,94,14],[.22,-24,94,10],[.38,-42,96,-14],[.5,-11.3,82.5,20],[.62,-8,108,40],[.8,-10,138,40],[1,-10,138,40]],
      PD: [[0,-.2,-.9,.3],[.22,-.2,-.9,.25],[.38,-.45,-.6,-.65],[.5,.15,-.75,.64],[.62,.1,.1,1],[.8,.1,.6,.8],[1,.1,.6,.8]],
      L: [[0,-8,104,34],[.24,-8,104,34],[.3,-8,111,34],[.42,10,100,28],[.6,24,96,14],[1,24,96,14]],
      out: [.05, .5, 1],
    },
    drop: {
      ok: true, contact: .56, release: .16, bounce: .34, swing: [.44, .72], label: '◯ 1回バウンドさせて、下から',
      C: [[0,4],[.3,12],[.56,22],[.72,10],[1,6]], LEAN: [[0,3],[.56,11],[1,4]],
      ROT: [[0,0],[.46,15],[.56,4],[.76,-14],[1,-14]],
      R: [[0,-22,94,14],[.3,-24,92,8],[.46,-42,80,-12],[.56,-11.3,65.9,14.6],[.68,-8,100,38],[.85,-10,132,40],[1,-10,132,40]],
      PD: [[0,-.2,-.9,.3],[.3,-.2,-.9,.25],[.46,-.45,-.55,-.7],[.56,.15,-.45,.88],[.68,.1,.15,1],[.85,.1,.6,.8],[1,.1,.6,.8]],
      L: [[0,-8,100,34],[.16,-8,100,34],[.3,10,96,28],[.5,24,93,14],[1,24,93,14]],
      out: [.05, .5, 1],
    },
    side: {
      ok: false, contact: .52, release: .3, swing: [.34, .66], top: 126, label: '✕ 横から振る',
      C: [[0,4],[.52,8],[1,5]], LEAN: [[0,3],[.52,6],[1,4]],
      ROT: [[0,0],[.38,25],[.52,2],[.7,-32],[1,-32]],
      R: [[0,-22,94,14],[.22,-26,100,8],[.38,-62,106,4],[.52,-15,106,32],[.68,20,108,34],[1,20,108,34]],
      PD: [[0,-.2,-.9,.3],[.22,-.3,-.6,.3],[.38,-1,.05,-.15],[.52,-.75,.05,.66],[.68,.8,.05,.6],[1,.8,.05,.6]],
      L: [[0,-10,112,38],[.24,-10,112,38],[.3,-14,117,40],[.45,8,104,26],[.65,24,98,12],[1,24,98,12]],
      out: [.2, .05, 1],
    },
  };

  const COL = {
    skin: '#f3c9a2', skinFar: '#dca983', shirt: '#fdf8ec', shirtFar: '#e6e0cf', stripe: '#d4f23a',
    shorts: '#24456b', shortsFar: '#1b3654', hair: '#3b2a22', shoe: '#ffffff', sole: '#d4f23a',
    paddle: '#e8692c', paddleEdge: '#a8461a', grip: '#1f1f1f', ball: '#d4f23a', line: '#0a2e24',
  };

  function Form(box) {
    const k = KIND[box.dataset.kind];
    if (!k) return;
    const svg = box.querySelector('svg');
    svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    const uid = 'f' + Math.random().toString(36).slice(2, 7);

    /* ----- 背景 ----- */
    const defs = el('defs', {}, svg);
    const bg = el('linearGradient', { id: uid + 'bg', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: 0, 'stop-color': '#0e382c' }, bg); el('stop', { offset: 1, 'stop-color': '#1b5744' }, bg);
    const fl = el('linearGradient', { id: uid + 'fl', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: 0, 'stop-color': '#256e52' }, fl); el('stop', { offset: 1, 'stop-color': '#30876a' }, fl);
    const glow = el('radialGradient', { id: uid + 'gl' }, defs);
    el('stop', { offset: 0, 'stop-color': '#d4f23a', 'stop-opacity': .16 }, glow); el('stop', { offset: 1, 'stop-color': '#d4f23a', 'stop-opacity': 0 }, glow);
    el('rect', { x: 0, y: 0, width: VW, height: VH, fill: `url(#${uid}bg)` }, svg);
    const fpts = [[-300,0,-150],[300,0,-150],[300,0,300],[-300,0,300]].map(P);
    el('polygon', { points: fpts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '), fill: `url(#${uid}fl)` }, svg);
    el('ellipse', { cx: CX - 10, cy: G - 110 * K, rx: 140, ry: 150, fill: `url(#${uid}gl)` }, svg);
    const ln = (a, b, w) => { const p = P(a), q = P(b); el('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], stroke: '#f4f1ea', 'stroke-width': w, 'stroke-linecap': 'round' }, svg); };
    ln([-300,0,48], [300,0,48], 3.5);            // ベースライン（人の前）
    ln([75,0,48], [75,0,400], 2.5);              // センターライン
    // 腰の高さ
    const wl = P([0, WAIST, 0]);
    el('line', { x1: 0, y1: wl[1], x2: VW, y2: wl[1], stroke: '#d4f23a', 'stroke-width': 1.6, 'stroke-dasharray': '7 6', opacity: .9 }, svg);
    el('text', { x: VW - 8, y: wl[1] - 7, 'text-anchor': 'end', 'font-size': 12, 'font-weight': 700, fill: '#d4f23a', 'font-family': 'Zen Maru Gothic, sans-serif' }, svg).textContent = '腰の高さ';

    const trail = el('g', {}, svg);
    const dyn = el('g', {}, svg);
    const hud = el('g', { 'font-family': 'Zen Maru Gothic, sans-serif', 'font-weight': 900 }, svg);
    const badge = box.querySelector('.verdict');

    /* ----- 時間：打つ瞬間の前後をスローに ----- */
    const rate = t => 1 - .68 * Math.exp(-Math.pow((t - k.contact) / .07, 2));
    const N = 400, cum = [0];
    for (let i = 1; i <= N; i++) cum.push(cum[i-1] + 1 / rate((i - .5) / N));
    const total = cum[N];
    const warp = u => { const s = u * total; let i = 0; while (i < N && cum[i+1] < s) i++; return Math.min(1, (i + (s - cum[i]) / (cum[i+1] - cum[i] || 1)) / N); };

    /* ----- 姿勢 ----- */
    function pose(t) {
      const [c] = spline(k.C, t), [lean] = spline(k.LEAN, t), [rot] = spline(k.ROT, t);
      const base = [0, 0, lean];
      const sh = x => add(rotY([x, 0, 0], rot), [0, 140 - c, lean]);
      const hp = x => add(rotY([x, 0, 0], rot * .45), [0, 92 - c, 0]);
      const J = { rot, shR: sh(-19), shL: sh(19), hipR: hp(-11), hipL: hp(11) };
      J.neck = add([0, 146 - c, lean * 1.05], [0, 0, 0]);
      J.head = add([0, 160 - c, lean * 1.15 + 1], [0, 0, 0]);
      J.headRot = rot * .35;
      [J.kneeR, J.ankR] = ik(J.hipR, [-19, 8, -3], TH, SN, [-.45, 0, 1]);
      [J.kneeL, J.ankL] = ik(J.hipL, [18, 8, 12], TH, SN, [.45, 0, 1]);
      [J.elbR, J.handR] = ik(J.shR, spline(k.R, t), UA, FA, [-1, -.45, -.45]);
      [J.elbL, J.handL] = ik(J.shL, spline(k.L, t), UA, FA, [1, -.55, -.3]);
      J.pd = nrm(spline(k.PD, t));
      J.padMid = add(J.handR, mul(J.pd, HANDLE + FACE / 2));
      return J;
    }
    const HIT = pose(k.contact).padMid;
    const REL = pose(k.release).handL;

    function ballAt(t, J) {
      if (t >= k.contact) {
        const u = (t - k.contact) / .16;
        return u < 1 ? add(HIT, mul(nrm(k.out), u * 150)) : null;
      }
      if (t < k.release) return add(J.handL, [0, BALL_R + 1, 2]);
      if (k.bounce) {
        const G0 = [REL[0], BALL_R, REL[2]];
        if (t < k.bounce) { const u = (t - k.release) / (k.bounce - k.release); return [REL[0], lerp(REL[1], BALL_R, u * u), REL[2]]; }
        return toss(G0, HIT, HIT[1] + 6, (t - k.bounce) / (k.contact - k.bounce));
      }
      return toss(REL, HIT, k.top, (t - k.release) / (k.contact - k.release));
    }

    /* ----- 描画の部品 ----- */
    function capsule(g, a, b, ra, rb, fill) {
      const p = P(a), q = P(b);
      const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      const A = ra * K, B = rb * K;
      el('path', { d: `M${p[0]+nx*A} ${p[1]+ny*A} L${q[0]+nx*B} ${q[1]+ny*B} L${q[0]-nx*B} ${q[1]-ny*B} L${p[0]-nx*A} ${p[1]-ny*A} Z`, fill }, g);
      el('circle', { cx: p[0], cy: p[1], r: A, fill }, g);
      el('circle', { cx: q[0], cy: q[1], r: B, fill }, g);
    }
    const poly = (g, pts, fill, extra = {}) => el('path', { d: 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L') + ' Z', fill, ...extra }, g);

    function paddleQuad(J) {
      let w = cross(J.pd, [0, 0, 1]);
      if (len(w) < .3) w = cross(J.pd, [1, 0, 0]);
      w = nrm(w);
      const c = J.padMid, h = mul(J.pd, FACE / 2), s = mul(w, FACEW / 2);
      return [add(add(c, h), s), add(sub(c, h), mul(s, .8)), sub(sub(c, h), mul(s, .8)), sub(add(c, h), s)].map(P);
    }

    function draw(t) {
      dyn.innerHTML = ''; trail.innerHTML = ''; hud.innerHTML = '';
      const J = pose(t);
      const parts = [];
      const torsoZ = P(add(J.shR, J.shL).map(v => v / 2))[2];
      const far = z => z < torsoZ - 4;
      const push = (z, fn) => parts.push({ z, fn });

      // スイングの軌跡（パドルの面の中心が通った道）
      const [s0, s1] = k.swing;
      if (t > s0) {
        const pts = [];
        for (let x = s0; x <= Math.min(t, s1); x += .006) pts.push(P(pose(x).padMid));
        if (pts.length > 1) {
          const col = k.ok ? '#d4f23a' : '#ff5a5f';
          el('path', { d: 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L'), fill: 'none', stroke: col, 'stroke-width': 4, 'stroke-linecap': 'round', opacity: .55 }, trail);
          const a = pts[pts.length - 1], b = pts[Math.max(0, pts.length - 4)];
          const ang = Math.atan2(a[1] - b[1], a[0] - b[0]);
          if (t > k.contact) el('path', { d: `M${a[0] + Math.cos(ang)*9} ${a[1] + Math.sin(ang)*9} L${a[0] + Math.cos(ang+2.4)*9} ${a[1] + Math.sin(ang+2.4)*9} L${a[0] + Math.cos(ang-2.4)*9} ${a[1] + Math.sin(ang-2.4)*9} Z`, fill: col, opacity: .8 }, trail);
        }
      }

      // 影
      const pc = P([0, 0, 4]);
      el('ellipse', { cx: pc[0], cy: pc[1], rx: 52, ry: 11, fill: 'rgba(0,0,0,.25)' }, dyn);

      // 脚・靴
      ['R', 'L'].forEach(s => {
        const hip = J['hip' + s], knee = J['knee' + s], ank = J['ank' + s];
        const z = P(knee)[2], fz = far(z);
        push(z - .5, g => {
          capsule(g, hip, knee, 7, 5.2, fz ? COL.skinFar : COL.skin);
          capsule(g, knee, ank, 5.2, 3.6, fz ? COL.skinFar : COL.skin);
          capsule(g, add(ank, [0, 1, 0]), add(ank, [0, 5, 0]), 3.9, 3.9, '#ffffff');      // ソックス
          capsule(g, add(ank, [0, -3.5, -5]), add(ank, [0, -3.5, 13]), 4.6, 4.2, COL.shoe); // 靴
          capsule(g, add(ank, [0, -7, -5]), add(ank, [0, -7, 13]), 1.6, 1.6, COL.sole);
        });
        // ショートパンツ
        const mid = add(hip, mul(sub(knee, hip), .48));
        push(z + .2, g => capsule(g, add(hip, [0, 3, 0]), mid, 8.4, 7.4, fz ? COL.shortsFar : COL.shorts));
      });
      push(P(add(J.hipR, J.hipL).map(v => v / 2))[2] + .1, g => capsule(g, add(J.hipR, [0, 4, 0]), add(J.hipL, [0, 4, 0]), 9, 9, COL.shorts));

      // 胴体（シャツ）
      const wR = add(J.hipR, [-2.5, 13, 0]), wL = add(J.hipL, [2.5, 13, 0]);
      const torso = [add(J.shR, [-2, 3, 0]), add(J.shL, [2, 3, 0]), wL, add(J.hipL, [3, 2, 0]), add(J.hipR, [-3, 2, 0]), wR].map(P);
      push(torsoZ, g => {
        poly(g, torso, COL.shirt, { stroke: COL.shirt, 'stroke-width': 6, 'stroke-linejoin': 'round' });
        // 脇の陰
        poly(g, [torso[0], P(add(J.shR, [3, -14, 2])), torso[5], torso[4]], COL.shirtFar, { opacity: .55 });
        // 胸のライン
        const a = P(add(J.shR, [2, -9, 4])), b = P(add(J.shL, [-2, -9, 4]));
        el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: COL.stripe, 'stroke-width': 3.2 * K, 'stroke-linecap': 'round' }, g);
        // 襟
        const n1 = P(add(J.neck, [-4, -1, 2])), n2 = P(add(J.neck, [0, -6, 4])), n3 = P(add(J.neck, [4, -1, 2]));
        el('path', { d: `M${n1[0]} ${n1[1]} L${n2[0]} ${n2[1]} L${n3[0]} ${n3[1]}`, fill: 'none', stroke: '#c9c2ad', 'stroke-width': 2 }, g);
      });

      // 首・頭
      push(torsoZ + .3, g => capsule(g, add(J.neck, [0, -3, 0]), add(J.neck, [0, 5, 0]), 4, 4, COL.skinFar));
      const hp = P(J.head);
      push(hp[2] + 1, g => {
        const rx = 10 * K, ry = 11.5 * K;
        // 耳（遠い側は隠れる）
        const ear = P(add(J.head, rotY([10, 0, -1], J.headRot)));
        el('ellipse', { cx: ear[0], cy: ear[1], rx: 2.4 * K, ry: 3.2 * K, fill: COL.skinFar }, g);
        el('ellipse', { cx: hp[0], cy: hp[1], rx, ry, fill: COL.skin }, g);
        // 髪
        const fwd = P(add(J.head, rotY([0, 0, 10], J.headRot)))[0] - hp[0];
        el('path', { d: `M${hp[0] - rx*1.04} ${hp[1] + ry*.05} C${hp[0] - rx*1.1} ${hp[1] - ry*1.25} ${hp[0] + rx*1.1} ${hp[1] - ry*1.25} ${hp[0] + rx*1.04} ${hp[1] + ry*.05}
          C${hp[0] + rx*.7} ${hp[1] - ry*.45} ${hp[0] + fwd*.6} ${hp[1] - ry*.75} ${hp[0] - rx*1.04} ${hp[1] + ry*.05} Z`, fill: COL.hair }, g);
        // 目・口
        [-3.6, 3.6].forEach(dx => { const e = P(add(J.head, rotY([dx, 0, 9.6], J.headRot))); el('ellipse', { cx: e[0], cy: e[1], rx: 1.1 * K, ry: 1.4 * K, fill: COL.line }, g); });
        const m1 = P(add(J.head, rotY([-2.6, -5, 9.4], J.headRot))), m2 = P(add(J.head, rotY([2.6, -5, 9.4], J.headRot)));
        el('path', { d: `M${m1[0]} ${m1[1]} Q${(m1[0]+m2[0])/2} ${m1[1] + 3} ${m2[0]} ${m2[1]}`, fill: 'none', stroke: '#b0644a', 'stroke-width': 1.6, 'stroke-linecap': 'round' }, g);
        const ch = P(add(J.head, rotY([5.5, -2.5, 8], J.headRot)));
        el('circle', { cx: ch[0], cy: ch[1], r: 2 * K, fill: '#f29b8a', opacity: .45 }, g);
      });

      // 腕（袖・上腕・前腕・手）
      ['R', 'L'].forEach(s => {
        const sh = J['sh' + s], elb = J['elb' + s], hand = J['hand' + s];
        const zU = P(add(sh, elb).map(v => v / 2))[2], zF = P(add(elb, hand).map(v => v / 2))[2];
        const fU = far(zU) ? COL.skinFar : COL.skin, fF = far(zF) ? COL.skinFar : COL.skin;
        push(zU + .4, g => {
          capsule(g, sh, elb, 4.4, 3.7, fU);
          capsule(g, sh, add(sh, mul(sub(elb, sh), .42)), 6, 5.4, far(zU) ? COL.shirtFar : COL.shirt);
        });
        push(zF + .4, g => { capsule(g, elb, hand, 3.7, 2.9, fF); });
        push(P(hand)[2] + .6, g => { const h = P(hand); el('circle', { cx: h[0], cy: h[1], r: 4 * K, fill: fF }, g); });
      });

      // パドル
      const quad = paddleQuad(J);
      push(P(J.padMid)[2] + .8, g => {
        capsule(g, add(J.handR, mul(J.pd, -3)), add(J.handR, mul(J.pd, HANDLE)), 1.9, 1.7, COL.grip);
        poly(g, quad, COL.paddle, { stroke: COL.paddleEdge, 'stroke-width': 4, 'stroke-linejoin': 'round' });
        const a = quad[0], b = quad[1], c2 = quad[2], d = quad[3];
        const m1 = [(a[0]*.25 + b[0]*.75), (a[1]*.25 + b[1]*.75)], m2 = [(d[0]*.6 + c2[0]*.4), (d[1]*.6 + c2[1]*.4)];
        el('line', { x1: m1[0], y1: m1[1], x2: m2[0], y2: m2[1], stroke: '#ffb07a', 'stroke-width': 2.5, opacity: .8, 'stroke-linecap': 'round' }, g);
        // 手で握っている部分（手の上にもう一度指を描く）
        const h = P(J.handR); el('circle', { cx: h[0], cy: h[1], r: 3.3 * K, fill: COL.skin }, g);
      });
      // 速いところでは残像
      if (Math.abs(t - k.contact) < .1 && t > k.swing[0]) {
        [.012, .024, .036].forEach((dt, i) => {
          const q = paddleQuad(pose(t - dt));
          push(-999 + i, g => poly(g, q, COL.paddle, { opacity: .14 - i * .03 }));
        });
      }

      // ボール
      const b = ballAt(t, J);
      if (b) {
        const sh = P([b[0], 0, b[2]]), q = P(b);
        el('ellipse', { cx: sh[0], cy: sh[1], rx: 7 * (1 - Math.min(b[1], 150) / 260), ry: 2.4, fill: 'rgba(0,0,0,.3)' }, dyn);
        push(q[2] + 3, g => {
          el('circle', { cx: q[0], cy: q[1], r: BALL_R * K, fill: COL.ball, stroke: '#6f8a12', 'stroke-width': 1 }, g);
          [[-.35, -.3], [.4, -.1], [-.05, .4]].forEach(([dx, dy]) => el('circle', { cx: q[0] + dx * BALL_R * K, cy: q[1] + dy * BALL_R * K, r: 1.1, fill: '#8ca31a' }, g));
        });
      }
      if (k.bounce && t > k.bounce && t < k.bounce + .08) {
        const q = P([REL[0], 0, REL[2]]), a = (t - k.bounce) / .08;
        el('ellipse', { cx: q[0], cy: q[1], rx: 7 + a * 20, ry: 2.5 + a * 5, fill: 'none', stroke: COL.ball, 'stroke-width': 2.2, opacity: 1 - a }, dyn);
      }

      parts.sort((a, b) => a.z - b.z).forEach(p => p.fn(dyn));

      // 打った瞬間
      if (t >= k.contact) {
        const q = P(HIT), col = k.ok ? '#d4f23a' : '#ff5a5f';
        const a = Math.min(1, (t - k.contact) / .05);
        el('circle', { cx: q[0], cy: q[1], r: 12 + a * 10, fill: 'none', stroke: col, 'stroke-width': 3, opacity: 1 - a * .55 }, hud);
        // 結果ラベル（左上）
        const txt = k.label, w = txt.length * 13 + 26;
        el('rect', { x: 10, y: 10, width: w, height: 28, rx: 14, fill: col }, hud);
        el('text', { x: 10 + w / 2, y: 29, 'text-anchor': 'middle', 'font-size': 13.5, fill: k.ok ? COL.line : '#fff' }, hud).textContent = txt;
      }
      // スロー表示
      if (rate(t) < .6) {
        el('text', { x: VW - 12, y: 28, 'text-anchor': 'end', 'font-size': 12, fill: '#f4f1ea', opacity: .75, 'letter-spacing': '.1em' }, hud).textContent = 'SLOW ▶▶';
      }
      if (badge) badge.classList.toggle('show', t >= k.contact);
    }

    /* ----- 再生 ----- */
    const D = 3600, HOLD = 1300;
    let t0 = performance.now(), raf, on = false;
    function tick(now) {
      const e = now - t0;
      if (e > D + HOLD) t0 = now;
      draw(warp(Math.min(1, (now - t0) / D)));
      if (on) raf = requestAnimationFrame(tick);
    }
    // data-t があれば、その時刻のコマを止めて表示（確認用）
    if (box.dataset.t) { draw(+box.dataset.t); return; }
    draw(reduce ? 1 : 0);
    if (reduce) return;
    new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !on) { on = true; t0 = performance.now(); raf = requestAnimationFrame(tick); }
      else if (!e.isIntersecting) { on = false; cancelAnimationFrame(raf); }
    }), { threshold: .3 }).observe(box);
  }
  document.querySelectorAll('.form').forEach(Form);
})();
