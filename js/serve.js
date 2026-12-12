/* =========================================================
   サーブの打ち方アニメーション（真横から見た人物・2D骨格）
   <figure class="form" data-kind="under|drop|side"><svg></svg>...</figure>

   座標（cm）：x＝前（ネット方向）、y＝上、z＝奥行き（手前がマイナス。横振りの腕だけで使う）
   右利き。人物は画面の左（ネット側）を向くので、右半身が手前に見える。
   関節の角度をキーフレームで決め、膝は足の位置から自動計算（2関節IK）。
   打つ瞬間の前後はスローにし、最後の姿勢でしばらく止めて、結果のラベルを見せる。
   ========================================================= */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p && p.appendChild(e); return e; };
  const add = (a, b) => a.map((v, i) => v + b[i]), mul = (a, s) => a.map(v => v * s);
  const nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const rad = d => d * Math.PI / 180;
  const f2 = p => p[0].toFixed(1) + ' ' + p[1].toFixed(1);

  /* ---------- 体の寸法・色 ---------- */
  const DIM = { thigh: 44, shin: 44, torso: 50, neck: 9, headR: 11, ua: 30, fa: 27, ballR: 3.7 };
  const PAD = { L: 28, W: 20, H: 12.5, rr: 5 };          // パドル：面の長さ・幅・持ち手・角の丸み
  const WAIST = 100, GRAV = 981, DUR = 3.4;
  const INK = '#1c2420';
  const C = { skin: '#f3c9a2', skinFar: '#d9a982', shirt: '#ffffff', shirtFar: '#e3e0d8', shorts: '#24456b', shortsFar: '#1a3352', hair: '#3b2a22', shoe: '#ffffff', shoeFar: '#e2e2e2', ball: '#d4f23a' };

  /* ---------- キーフレーム ---------- */
  function spline(keys, t) {
    const n = keys.length;
    if (t <= keys[0][0]) return keys[0].slice(1);
    if (t >= keys[n-1][0]) return keys[n-1].slice(1);
    let i = 0; while (t > keys[i+1][0]) i++;
    const k0 = keys[i], k1 = keys[i+1], h = k1[0] - k0[0], u = (t - k0[0]) / h;
    const tan = j => {
      if (j <= 0 || j >= n - 1) return null;
      const a = keys[j-1], b = keys[j+1], c = keys[j];
      return c.slice(1).map((v, m) => ((b[m+1]-v) * (v-a[m+1]) <= 0) ? 0 : (b[m+1]-a[m+1]) / (b[0]-a[0]));
    };
    const m0 = tan(i), m1 = tan(i+1);
    const h00 = 2*u*u*u - 3*u*u + 1, h10 = u*u*u - 2*u*u + u, h01 = -2*u*u*u + 3*u*u, h11 = u*u*u - u*u;
    return k0.slice(1).map((v, m) => h00*v + h10*h*(m0 ? m0[m] : 0) + h01*k1[m+1] + h11*h*(m1 ? m1[m] : 0));
  }
  // 下から打つ（ボレーサーブ）の基本の振り付け。打つ瞬間＝0.55
  const BASE = {
    pelvis: [[0,0,90],[.12,0,90],[.38,-7,86],[.55,5,84],[.72,11,88],[.88,11,89],[1,0,90]],
    lean:   [[0,6],[.12,6],[.38,12],[.55,16],[.72,8],[.88,6],[1,6]],
    rUA:    [[0,20],[.12,20],[.38,-42],[.55,18],[.72,72],[.88,78],[1,20]],      // 右の上腕（真下=0、前へ振るとプラス）
    rEL:    [[0,40],[.12,40],[.38,6],[.55,14],[.72,22],[.88,24],[1,40]],        // 右ひじの曲げ
    rWR:    [[0,-30],[.12,-30],[.38,-14],[.55,-28],[.72,-12],[.88,-8],[1,-30]],  // 右手首（パドルの向き）
    lUA:    [[0,30],[.12,30],[.38,27],[.46,25],[.6,10],[.72,0],[.88,0],[1,30]],
    lEL:    [[0,50],[.12,50],[.38,47],[.46,45],[.6,35],[.72,30],[.88,30],[1,50]],
    rearAnk:[[0,-24,8],[.55,-24,8],[.72,-21,15],[.88,-21,15],[1,-24,8]],          // 後ろ足（打ったあと、かかとが浮く）
  };
  // ドロップサーブ：ボールを先に落とし、バウンドを待ってから同じように振る（少し遅く・低く）
  const retime = (keys, c) => keys.map(k => [k[0] <= .55 ? k[0] * c / .55 : c + (k[0] - .55) * (1 - c) / .45, ...k.slice(1)]);
  const DROP = {};
  for (const k in BASE) DROP[k] = retime(BASE[k], .62);
  DROP.lUA = [[0,30],[.12,30],[.2,28],[.3,14],[.5,6],[.8,0],[1,30]];
  DROP.lEL = [[0,50],[.12,50],[.2,48],[.3,36],[.5,32],[.8,30],[1,50]];
  DROP.crouch = [[0,0],[.42,0],[.62,-7],[.8,-2],[1,0]];
  DROP.rWR = retime(BASE.rWR.map(k => k[0] === .55 ? [k[0], -34] : k), .62);

  // 横振り（NG）：肩はほぼ固定、ひじを支点に前腕を水平に回す。phi＝上から見た前腕の向き（180＝後ろ、270＝手前、360＝前）
  const SIDE = {
    phi: [[0, 250], [.12, 250], [.38, 175], [.55, 290], [.72, 395], [.88, 400], [1, 250]],
    elb: [[0, 10, 104, -14], [.38, 2, 106, -16], [.55, 10, 104, -16], [.72, 16, 106, -10], [1, 10, 104, -14]],
  };
  function ease(keys, t) {
    if (t <= keys[0][0]) return keys[0].slice(1);
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), e = u * u * (3 - 2 * u);
    return a.slice(1).map((v, k) => v + (b[k + 1] - v) * e);
  }

  /* ---------- 姿勢 ---------- */
  const dirOf = deg => [Math.sin(rad(deg)), -Math.cos(rad(deg)), 0];
  function leg(hip, ank, a, b) {
    const dx = ank[0] - hip[0], dy = ank[1] - hip[1];
    let d = Math.hypot(dx, dy); const ux = dx / d, uy = dy / d;
    d = Math.min(d, a + b - .2);
    const cosA = Math.max(-1, Math.min(1, (a*a + d*d - b*b) / (2*a*d))), sinA = Math.sqrt(1 - cosA*cosA);
    let px = -uy, py = ux; if (px < 0) { px = -px; py = -py; }
    return [[hip[0] + a*(ux*cosA + px*sinA), hip[1] + a*(uy*cosA + py*sinA), 0], [hip[0] + ux*d, hip[1] + uy*d, 0]];
  }
  function bodyPose(K, u) {
    const [px, py0] = spline(K.pelvis, u), [cr] = K.crouch ? spline(K.crouch, u) : [0], py = py0 + cr;
    const [lean] = spline(K.lean, u);
    const pelvis = [px, py, 0], up = [Math.sin(rad(lean)), Math.cos(rad(lean)), 0];
    const chest = add(pelvis, mul(up, DIM.torso));
    const head = add(chest, [up[0] * (DIM.neck + DIM.headR) + 1, up[1] * (DIM.neck + DIM.headR), 0]);
    const [rua] = spline(K.rUA, u), [rel] = spline(K.rEL, u), [rwr] = spline(K.rWR, u);
    const rElb = add(chest, mul(dirOf(rua), DIM.ua)), rWr = add(rElb, mul(dirOf(rua + rel), DIM.fa)), padDir = dirOf(rua + rel + rwr);
    const [lua] = spline(K.lUA, u), [lel] = spline(K.lEL, u);
    const lElb = add(chest, mul(dirOf(lua), DIM.ua)), lHand = add(lElb, mul(dirOf(lua + lel), DIM.fa));
    const [rax, ray] = spline(K.rearAnk, u);
    const [kneeF, ankF] = leg(pelvis, [28, 8], DIM.thigh, DIM.shin);
    const [kneeR, ankR] = leg(pelvis, [rax, ray], DIM.thigh, DIM.shin);
    return { lean, pelvis, chest, head, rElb, rWr, padDir, lElb, lHand, kneeF, ankF, toeF: [44, 2, 0], kneeR, ankR, toeR: [-8, 2, 0] };
  }
  // パドル面の中心
  const faceOf = (wr, axis) => add(wr, mul(nrm(axis), 4 + PAD.H + PAD.L / 2));
  function sideArm(u) {
    const [phi] = ease(SIDE.phi, u), r = rad(phi), elb = ease(SIDE.elb, u);
    const fa = [Math.cos(r), -.06, Math.sin(r)], wr = add(elb, mul(fa, DIM.fa));
    const axis = nrm([fa[0], .22, fa[2]]);                         // 先が手首より上がる
    const wdir = nrm(cross([-Math.sin(r), 0, Math.cos(r)], axis)); // 面は振る向きを向く
    return { elb, wr, axis, wdir };
  }

  /* ---------- 3種類 ---------- */
  const KIND = {
    under: { ok: true, K: BASE, contact: .55, label: '◯ 腰より下で、下から上へ' },
    drop:  { ok: true, K: DROP, contact: .62, bounce: true, label: '◯ 1回バウンドさせて、下から' },
    side:  { ok: false, K: BASE, contact: .55, side: true, label: '✕ 横から振る（先が手首より上）' },
  };
  function makeKind(k) {
    const arm = u => {
      const J = bodyPose(k.K, u);
      if (k.side) { const s = sideArm(u); return { J, elb: s.elb, wr: s.wr, axis: s.axis, wdir: s.wdir }; }
      const axis = J.padDir, flat = nrm([-axis[1], axis[0], 0]);
      return { J, elb: J.rElb, wr: J.rWr, axis, wdir: nrm(add(mul([0, 0, -1], .72), mul(flat, .7))) };   // 面を少し斜めに見せる
    };
    const hitFace = (() => { const a = arm(k.contact); return faceOf(a.wr, a.axis); })();
    const hit = add(hitFace, [DIM.ballR + 1.5, 0, 0]); hit[2] = 0;
    const handAt = u => add(bodyPose(k.K, u).lHand, [0, DIM.ballR, 0]);
    // ボールを離す瞬間：落ちる（バウンドする）時間から逆算
    let release, apex = 0, bounceU = 0;
    if (k.bounce) {
      apex = hit[1] + 16;
      release = k.contact - .3;
      for (let i = 0; i < 30; i++) {
        const h0 = handAt(release)[1];
        const tt = Math.sqrt(2 * h0 / GRAV) + Math.sqrt(2 * apex / GRAV) + Math.sqrt(2 * (apex - hit[1]) / GRAV);
        release = k.contact - tt / DUR;
      }
      bounceU = release + Math.sqrt(2 * handAt(release)[1] / GRAV) / DUR;
    } else {
      release = k.contact - .12;
      for (let i = 0; i < 30; i++) release = k.contact - Math.sqrt(2 * Math.max(1, handAt(release)[1] - hit[1]) / GRAV) / DUR;
    }
    const rel = handAt(release);
    function ball(u) {
      if (u < release) return handAt(u);
      if (u < k.contact) {
        const s = (u - release) / (k.contact - release), x = rel[0] + (hit[0] - rel[0]) * s;
        if (!k.bounce) { const tt = (u - release) * DUR; return [x, rel[1] - .5 * GRAV * tt * tt, 0]; }
        if (u < bounceU) { const tt = (u - release) * DUR; return [x, Math.max(DIM.ballR, rel[1] - .5 * GRAV * tt * tt), 0]; }
        const v0 = Math.sqrt(2 * GRAV * apex), tt = (u - bounceU) * DUR;
        return [x, Math.max(DIM.ballR, v0 * tt - .5 * GRAV * tt * tt), 0];
      }
      const tt = (u - k.contact) * DUR; if (tt > .9) return null;
      return k.side ? [hit[0] + 650 * tt, hit[1] + 60 * tt - 490 * tt * tt, 0] : [hit[0] + 620 * tt, hit[1] + 330 * tt - .5 * GRAV * tt * tt, 0];
    }
    const s0 = k.contact - .17, s1 = k.contact + .19;
    const trail = []; for (let u = s0; u <= s1 + 1e-6; u += .008) { const a = arm(u); trail.push(faceOf(a.wr, a.axis)); }
    return { arm, ball, hit, hitFace, trail, s0, s1, bounceU, bouncePt: k.bounce ? [lerp3(rel, hit, (bounceU - release) / (k.contact - release))[0], 0, 0] : null };
  }

  /* ---------- 描画 ---------- */
  const S = 1.75, OX = 246, OY = 366;
  const P = p => [OX - p[0] * S, OY - p[1] * S];

  function Form(box) {
    const k = KIND[box.dataset.kind];
    if (!k) return;
    const m = makeKind(k);
    const svg = box.querySelector('svg');
    svg.setAttribute('viewBox', '0 0 400 400');
    const uid = 'sv' + Math.random().toString(36).slice(2, 7);
    const defs = el('defs', {}, svg);
    const bgG = el('linearGradient', { id: uid, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: 0, 'stop-color': '#0e382c' }, bgG); el('stop', { offset: 1, 'stop-color': '#1b5744' }, bgG);
    el('rect', { x: 0, y: 0, width: 400, height: 400, fill: `url(#${uid})` }, svg);
    el('rect', { x: 0, y: OY - 6, width: 400, height: 40, fill: '#2a7a5b' }, svg);
    const bl = P([48, 0]);
    el('line', { x1: bl[0], y1: OY - 4, x2: bl[0] - 24, y2: 400, stroke: '#f4f1ea', 'stroke-width': 4 }, svg);
    el('rect', { x: 0, y: OY + 28, width: 400, height: 12, fill: '#24704f' }, svg);
    const T = (x, y, txt, o) => { const t = el('text', Object.assign({ x, y, 'font-family': 'Zen Maru Gothic, sans-serif', 'font-weight': 700 }, o), svg); t.textContent = txt; return t; };
    T(bl[0] - 22, 393, 'ベースライン', { 'font-size': 10, fill: '#f4f1ea', 'text-anchor': 'end' });
    T(14, 62, '← ネット方向', { 'font-size': 12, fill: '#f4f1ea', opacity: .7 });
    const wy = P([0, WAIST])[1];
    el('line', { x1: 0, y1: wy, x2: 400, y2: wy, stroke: '#d4f23a', 'stroke-dasharray': '7 6', 'stroke-width': 1.6 }, svg);
    T(392, wy - 7, '腰の高さ', { 'font-size': 13, fill: '#d4f23a', 'text-anchor': 'end' });
    const trailEl = el('polyline', { fill: 'none', stroke: k.ok ? '#d4f23a' : '#ff6b57', 'stroke-width': 3.2, 'stroke-linecap': 'round', opacity: .7, 'stroke-dasharray': '2 6' }, svg);
    const g = el('g', { 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
    const hud = el('g', { 'font-family': 'Zen Maru Gothic, sans-serif', 'font-weight': 900 }, svg);
    const badge = box.querySelector('.verdict');

    /* --- 部品 --- */
    function limbD(a, b, wa, wb, ca = 'round', cb = 'round') {
      const p = P(a), q = P(b), dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L, ny = dx / L, ra = wa * S / 2, rb = wb * S / 2;
      let d = `M${f2([p[0] + nx * ra, p[1] + ny * ra])} L${f2([q[0] + nx * rb, q[1] + ny * rb])}`;
      d += cb === 'round' ? ` A${rb} ${rb} 0 0 0 ${f2([q[0] - nx * rb, q[1] - ny * rb])}` : ` L${f2([q[0] - nx * rb, q[1] - ny * rb])}`;
      d += ` L${f2([p[0] - nx * ra, p[1] - ny * ra])}`;
      d += ca === 'round' ? ` A${ra} ${ra} 0 0 0 ${f2([p[0] + nx * ra, p[1] + ny * ra])} Z` : ' Z';
      return d;
    }
    // 黒い輪郭をまとめて先に描き、塗りを重ねる → 関節のつなぎ目に線が出ない
    function parts(list, w = 2.2) {
      list.forEach(a => el('path', { d: limbD(a[0], a[1], a[2], a[3], a[5], a[6]), fill: INK, stroke: INK, 'stroke-width': w * 2 }, g));
      list.forEach(a => el('path', { d: limbD(a[0], a[1], a[2], a[3], a[5], a[6]), fill: a[4] }, g));
    }
    function arm(sh, elb, wr, near) {
      parts([[sh, elb, 8, 7, near ? C.skin : C.skinFar], [elb, wr, 7, 5.4, near ? C.skin : C.skinFar]]);
      parts([[sh, lerp3(sh, elb, .55), 11.5, 10.5, near ? C.shirt : C.shirtFar, 'round', 'flat']]);   // 袖：肩は丸、袖口はまっすぐ
    }
    const hand = (p, near) => { const q = P(p); el('circle', { cx: q[0], cy: q[1], r: 4.1 * S, fill: near ? C.skin : C.skinFar, stroke: INK, 'stroke-width': 2 }, g); };
    function shoe(ank, toe, near) {
      const tip = [toe[0] + 2, 0], lift = Math.atan2(Math.max(0, ank[1] - 8), Math.abs(toe[0] - ank[0]));
      const cs = Math.cos(-lift), sn = Math.sin(-lift);
      const Tf = ([x, y]) => P([tip[0] + x * cs - y * sn, tip[1] + x * sn + y * cs]);
      const body = [[.6, 1.6], [0, 3.4], [-2.5, 5.6], [-8, 7.4], [-13, 9.6], [-17.5, 10], [-21, 8.4], [-22.2, 4.5], [-21.6, 1.2], [-20, .5], [-1, .5]];
      el('path', { d: 'M' + body.map(Tf).map(f2).join(' L') + ' Z', fill: near ? C.shoe : C.shoeFar, stroke: INK, 'stroke-width': 2 }, g);
      const sole = [[-1, .5], [-20, .5], [-21.6, 1.2], [-21.4, 2.6], [-1, 2.6], [.4, 1.8]];
      el('path', { d: 'M' + sole.map(Tf).map(f2).join(' L') + ' Z', fill: '#d4f23a', stroke: INK, 'stroke-width': 1.6 }, g);
      [[-6, 6.6, -4.5, 5], [-9, 8, -7.5, 6.3], [-12, 9.3, -10.5, 7.5]].forEach(([x1, y1, x2, y2]) => { const p = Tf([x1, y1]), q = Tf([x2, y2]); el('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], stroke: INK, 'stroke-width': 1.3 }, g); });
    }
    function legDraw(J, knee, ank, toe, near) {
      parts([[J.pelvis, knee, 15, 11, near ? C.skin : C.skinFar], [knee, ank, 11, 7.2, near ? C.skin : C.skinFar]]);
      shoe(ank, toe, near);
      parts([[J.pelvis, lerp3(J.pelvis, knee, .66), 19, 16.5, near ? C.shorts : C.shortsFar, 'round', 'flat']]);   // 短パン：裾はまっすぐ
    }
    function torso(J) {
      const up = [Math.sin(rad(J.lean)), Math.cos(rad(J.lean)), 0], fw = [up[1], -up[0], 0];
      const W = ([a, b]) => P(add(J.pelvis, add(mul(fw, a), mul(up, b))));
      const d = `M${f2(W([-12, -7]))} L${f2(W([-11, 16]))} Q${f2(W([-12.6, 40]))} ${f2(W([-10, 47.5]))} Q${f2(W([-7, 50.5]))} ${f2(W([-3.5, 50.5]))} L${f2(W([3.5, 50.5]))} Q${f2(W([8, 50.5]))} ${f2(W([10, 47]))} Q${f2(W([12.6, 40]))} ${f2(W([11.4, 16]))} L${f2(W([12.2, -7]))} Z`;
      el('path', { d, fill: C.shirt, stroke: INK, 'stroke-width': 2.2 }, g);
    }
    function smooth(pts) {
      const n = pts.length; let d = `M${f2(pts[0])}`;
      for (let i = 0; i < n; i++) {
        const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
        d += ` C${f2([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6])} ${f2([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6])} ${f2(p2)}`;
      }
      return d + ' Z';
    }
    // 横顔（左向き）。頭の半径を1とした座標、x マイナス＝顔の前
    function head(J) {
      const c = P(J.head), r = DIM.headR * S, Q = ([x, y]) => [c[0] + x * r, c[1] + y * r];
      parts([[J.chest, lerp3(J.chest, J.head, .8), 7.5, 7, C.skin]]);
      const face = [[-.86, -.5], [-.96, -.15], [-.97, .1], [-1.12, .3], [-.95, .4], [-.9, .52], [-.86, .64], [-.8, .82], [-.58, .98], [-.2, 1.02], [.25, .9], [.6, .72], [.92, .3], [.95, -.15], [.72, -.68], [.25, -.98], [-.35, -.95]].map(Q);
      el('path', { d: smooth(face), fill: C.skin, stroke: INK, 'stroke-width': 2.2 }, g);
      const hair = [[-.98, -.38], [-.9, -.78], [-.45, -1.12], [.15, -1.16], [.7, -.9], [1.06, -.35], [1.04, .2], [.82, .62], [.5, .66], [.42, .2], [.18, -.12], [-.2, -.3], [-.62, -.3]].map(Q);
      el('path', { d: smooth(hair), fill: C.hair, stroke: INK, 'stroke-width': 2 }, g);
      const ear = Q([.2, .2]);
      el('ellipse', { cx: ear[0], cy: ear[1], rx: r * .17, ry: r * .25, fill: C.skin, stroke: INK, 'stroke-width': 1.7 }, g);
      el('path', { d: `M${f2(Q([.22, .08]))} Q${f2(Q([.12, .2]))} ${f2(Q([.22, .32]))}`, fill: 'none', stroke: INK, 'stroke-width': 1.2 }, g);
      const ch = Q([-.42, .5]); el('ellipse', { cx: ch[0], cy: ch[1], rx: r * .17, ry: r * .1, fill: '#f29a8a', opacity: .55 }, g);
      const e = Q([-.6, .1]); el('ellipse', { cx: e[0], cy: e[1], rx: r * .07, ry: r * .11, fill: INK }, g);
      el('path', { d: `M${f2(Q([-.42, -.2]))} Q${f2(Q([-.6, -.3]))} ${f2(Q([-.8, -.22]))}`, fill: 'none', stroke: C.hair, 'stroke-width': 2.6 }, g);
      el('path', { d: `M${f2(Q([-.84, .64]))} Q${f2(Q([-.74, .72]))} ${f2(Q([-.64, .64]))}`, fill: 'none', stroke: INK, 'stroke-width': 1.6 }, g);
    }
    // パドル：斜めから見た角の丸い長方形。ふち（厚み）をずらして重ねて立体的に
    function paddle(wr, axis, wdir, ghost) {
      axis = nrm(axis); wdir = nrm(wdir);
      const n = nrm(cross(axis, wdir)), base = add(wr, mul(axis, 4)), { L, W, H, rr } = PAD, hw = W / 2, outline = [];
      const corner = (cx, cy, a0) => { for (let i = 0; i <= 6; i++) { const a = rad(a0 + i * 15); outline.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } };
      corner(L - rr, hw - rr, 0); corner(rr, hw - rr, 90); corner(rr, -hw + rr, 180); corner(L - rr, -hw + rr, 270);
      const W3 = (s, t, dz) => add(add(add(base, mul(axis, H + s)), mul(wdir, t)), mul(n, dz));
      const facing = n[2] < 0 ? 1 : -1;
      const proj = (dz, sc = 1) => 'M' + outline.map(([s, t]) => f2(P(W3(rr * .6 + (s - rr * .6) * sc, t * (sc < 1 ? .76 : 1), dz)))).join(' L') + ' Z';
      if (ghost) { el('path', { d: proj(0), fill: '#e8692c', opacity: ghost }, g); return; }
      parts([[add(wr, mul(axis, -4)), add(base, mul(axis, H + 1)), 3.6, 3.2, '#2b2b2b', 'round', 'flat']], 1.6);
      el('path', { d: proj(-1.4 * facing), fill: '#a8461a', stroke: INK, 'stroke-width': 2 }, g);
      el('path', { d: proj(1.4 * facing), fill: '#e8692c', stroke: INK, 'stroke-width': 2 }, g);
      el('path', { d: proj(1.4 * facing, .86), fill: 'none', stroke: 'rgba(255,255,255,.5)', 'stroke-width': 1.4 }, g);
    }

    /* --- 時間：打つ瞬間の前後をスローに --- */
    const rate = t => 1 - .62 * Math.exp(-Math.pow((t - k.contact) / .07, 2));
    const N = 400, cum = [0];
    for (let i = 1; i <= N; i++) cum.push(cum[i-1] + 1 / rate((i - .5) / N));
    const total = cum[N];
    const warp = x => { const s = x * total; let i = 0; while (i < N && cum[i+1] < s) i++; return Math.min(1, (i + (s - cum[i]) / (cum[i+1] - cum[i] || 1)) / N); };

    function draw(u) {
      g.innerHTML = ''; hud.innerHTML = '';
      const A = m.arm(u), J = A.J;
      // 影
      el('ellipse', { cx: P([10, 0])[0], cy: OY - 2, rx: 70, ry: 7, fill: 'rgba(0,0,0,.22)' }, g);
      arm(J.chest, J.lElb, J.lHand, false); hand(J.lHand, false);   // 奥：左腕
      legDraw(J, J.kneeF, J.ankF, J.toeF, false);                    // 奥：左脚（前足）
      legDraw(J, J.kneeR, J.ankR, J.toeR, true);                     // 手前：右脚（後ろ足）
      torso(J); head(J);
      const b = m.ball(u);
      if (b) { const q = P(b); el('circle', { cx: q[0], cy: q[1], r: (DIM.ballR + .9) * S, fill: C.ball, stroke: INK, 'stroke-width': 1.8 }, g); }
      if (m.bouncePt && u > m.bounceU && u < m.bounceU + .07) {
        const q = P(m.bouncePt), a = (u - m.bounceU) / .07;
        el('ellipse', { cx: q[0], cy: q[1] - 2, rx: 8 + a * 22, ry: 2.5 + a * 5, fill: 'none', stroke: C.ball, 'stroke-width': 2.4, opacity: 1 - a }, g);
      }
      // 速いところでは残像
      if (Math.abs(u - k.contact) < .08 && u > m.s0) [.014, .028].forEach((dt, i) => { const a = m.arm(u - dt); paddle(a.wr, a.axis, a.wdir, .16 - i * .06); });
      arm(J.chest, A.elb, A.wr, true); paddle(A.wr, A.axis, A.wdir); hand(A.wr, true);   // 手前：右腕・パドル
      // パドルの通り道
      if (u > m.s0) trailEl.setAttribute('points', m.trail.slice(0, Math.max(2, Math.round((Math.min(u, m.s1) - m.s0) / .008) + 1)).map(p => P(p).join(',')).join(' '));
      else trailEl.setAttribute('points', '');
      // 打った瞬間から最後まで：打点の丸と結果のラベル
      if (u >= k.contact) {
        const q = P(m.hitFace), col = k.ok ? '#d4f23a' : '#ff5a5f', a = Math.min(1, (u - k.contact) / .05);
        el('circle', { cx: q[0], cy: q[1], r: 14 + a * 8, fill: 'none', stroke: col, 'stroke-width': 3, opacity: 1 - a * .4 }, hud);
        const w = k.label.length * 14.5 + 28;
        el('rect', { x: 10, y: 10, width: w, height: 30, rx: 15, fill: col }, hud);
        el('text', { x: 10 + w / 2, y: 30.5, 'text-anchor': 'middle', 'font-size': 15, fill: k.ok ? INK : '#fff' }, hud).textContent = k.label;
      }
      if (rate(u) < .6) el('text', { x: 390, y: 30, 'text-anchor': 'end', 'font-size': 13, fill: '#f4f1ea', opacity: .8, 'letter-spacing': '.1em' }, hud).textContent = 'SLOW ▶▶';
      if (badge) badge.classList.toggle('show', u >= k.contact);
    }

    /* --- 再生：最後の姿勢でしばらく止めて、結果を見せる --- */
    const END = .86, D = DUR * 1000 * 1.25, HOLD = 2600;
    let t0 = performance.now(), raf, on = false;
    function tick(now) {
      if (now - t0 > D + HOLD) t0 = now;
      draw(Math.min(END, warp(Math.min(1, (now - t0) / D))));   // 振り抜いた姿勢（END）で止める
      if (on) raf = requestAnimationFrame(tick);
    }
    if (box.dataset.t) { draw(+box.dataset.t); return; }   // data-t で、その時刻のコマを止めて表示（確認用）
    draw(reduce ? END : 0);
    if (reduce) return;
    new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !on) { on = true; t0 = performance.now(); raf = requestAnimationFrame(tick); }
      else if (!e.isIntersecting) { on = false; cancelAnimationFrame(raf); }
    }), { threshold: .3 }).observe(box);
  }
  document.querySelectorAll('.form').forEach(Form);
})();
