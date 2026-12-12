/* =========================================================
   斜め上から見たコートのアニメーション
   <div class="anim" data-scn="シナリオ名"> の中の <svg> に描画します。

   座標（単位：フィート）
     X：コートの長さ方向 0〜44（ネットは X=22）。手前チーム(A)=X<22、奥チーム(B)=X>22
     Y：コートの幅方向 0〜20（カメラに近い側が Y=0）
        手前チームから見て右 = Y が小さい側／奥チームから見て右 = Y が大きい側
     Z：高さ
   ========================================================= */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 3D → 2D の投影（ピンホールカメラ） ---------- */
  const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  const CAM = [14, -30, 27], TARGET = [22, 10, 0];
  const fw = unit(sub(TARGET, CAM)), rt = unit(cross(fw, [0, 0, 1])), up = cross(rt, fw);
  const raw = p => { const d = sub(p, CAM), z = dot(d, fw); return [dot(d, rt) / z, -dot(d, up) / z, z]; };

  const W = 800, H = 400, PAD = 12;
  const fitPts = [[-3,-4,0],[47,-4,0],[47,22,0],[-3,22,0],[0,20,9],[44,20,9],[44,0,7]].map(raw);
  const minX = Math.min(...fitPts.map(p => p[0])), maxX = Math.max(...fitPts.map(p => p[0]));
  const minY = Math.min(...fitPts.map(p => p[1])), maxY = Math.max(...fitPts.map(p => p[1]));
  const S = Math.min((W - PAD*2) / (maxX - minX), (H - PAD*2) / (maxY - minY));
  const OX = (W - (maxX - minX) * S) / 2 - minX * S, OY = (H - (maxY - minY) * S) / 2 - minY * S;
  const P = p => { const [x, y, z] = raw(p); return [x * S + OX, y * S + OY, S / z]; };
  const pts = arr => arr.map(p => P(p).slice(0, 2).map(v => v.toFixed(1)).join(',')).join(' ');
  const quad = (x0, x1, y0, y1) => pts([[x0,y0,0],[x1,y0,0],[x1,y1,0],[x0,y1,0]]);
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };

  const AREAS = { kA: [15,22,0,20], kB: [22,29,0,20], sBR: [29,44,10,20], sBL: [29,44,0,10], sAR: [0,15,0,10], sAL: [0,15,10,20] };
  const HL = { info: 'rgba(212,242,58,.30)', ok: 'rgba(212,242,58,.55)', ng: 'rgba(240,70,70,.55)' };
  const MARK = { info: ['#f4f1ea', '#0a2e24'], ok: ['#d4f23a', '#0a2e24'], ng: ['#e5484d', '#ffffff'], line: ['rgba(10,46,36,.85)', '#f4f1ea'], call: ['#ffffff', '#0a2e24'] };
  const TEAM = { A: ['#fdf8ec', '#0a2e24'], B: ['#ff7a59', '#4a1608'] };
  const TEAMTXT = { A: '#fdf8ec', B: '#ff8a6a' };

  function drawCourt(svg, scn) {
    el('polygon', { points: quad(0, 44, 0, 20), fill: '#2a7a5b' }, svg);
    el('polygon', { points: quad(15, 29, 0, 20), fill: '#35906b' }, svg);
    const hl = el('g', {}, svg);
    const lines = el('g', { stroke: '#f4f1ea', 'stroke-width': 2.2, fill: 'none', 'stroke-linejoin': 'round' }, svg);
    el('polygon', { points: quad(0, 44, 0, 20) }, lines);
    [[15,0,15,20],[29,0,29,20],[0,10,15,10],[29,10,44,10]].forEach(([x1,y1,x2,y2]) =>
      el('polyline', { points: pts([[x1,y1,0],[x2,y2,0]]) }, lines));
    // コートに「右・左」を書く（各チームから見た向き）
    if (scn.courtLabels) {
      const g = el('g', { 'font-family': 'Zen Maru Gothic, sans-serif', 'font-weight': 900, 'text-anchor': 'middle', opacity: .55 }, svg);
      [[7.5,5,'右','A'],[7.5,15,'左','A'],[36.5,15,'右','B'],[36.5,5,'左','B']].forEach(([x,y,t,tm]) => {
        const [px, py, k] = P([x, y, 0]);
        el('text', { x: px, y: py + k * 1.2, 'font-size': k * 3.6, fill: TEAMTXT[tm] }, g).textContent = t;
      });
    }
    return hl;
  }

  /* ---------- シナリオ ----------
     各ステップ：
       d      … 長さ(ms)
       cap    … 字幕
       ball   … [始点, 終点, 山の高さ]（放物線で移動。Z=0 に着地＝バウンド）
       ballAt … ボールを置く位置（null で非表示）
       pl     … 選手の移動先 { A1: [X, Y], ... }
       reset  … 選手を最初の位置に戻す
       marks  … 吹き出し [{ at:[X,Y] または who:'A1', t:'文字', c:'ok|ng|info|line|call', z:高さ }]
       hl     … エリアの色付け [['kA','ng'], ...]
       tags   … 選手の頭上ラベル { A1: 'サーバー' }
       score  … スコア [手前の点, 奥の点, サーバー番号, サーブ側('A'|'B')]
       jump   … そのステップ中にジャンプする高さ { A1: 2.5 }                          */
  const DEF = { A1: [-1, 5], A2: [-1, 15], B1: [45, 15], B2: [45, 5] };
  const call = (who, t) => ({ who, t: t + '！', c: 'call' });

  const SCN = {
    rally: { start: { A1: [13,5], A2: [13,15], B1: [31,15], B2: [31,5] }, ballAt: [13.5,6,1.5], loop: true, steps: [
      { ball: [[13.5,6,1.5],[25,13,0],3.5], d: 900, pl: { B1: [30,13.5] } },
      { ball: [[25,13,0],[29.5,13.5,1.2],.8], d: 350 },
      { ball: [[29.5,13.5,1.2],[18,12,0],3.5], d: 900, pl: { A2: [13,13] } },
      { ball: [[18,12,0],[13.5,12.5,1.2],.8], d: 350 },
      { ball: [[13.5,12.5,1.2],[26,7,0],3.5], d: 900, pl: { B2: [30,6.5] } },
      { ball: [[26,7,0],[30.5,6.5,1.2],.8], d: 350 },
      { ball: [[30.5,6.5,1.2],[17,6,0],3.5], d: 900, pl: { A1: [13,6], B1: [31,15], A2: [13,15] } },
      { ball: [[17,6,0],[13.5,6,1.5],.8], d: 350 },
    ]},

    score: { start: DEF, ballAt: [0,5,1.5], steps: [
      { cap: '試合開始。サーバーが点数をコールしてからサーブ。最初だけ「0-0-2」から', score: [0,0,2,'A'], tags: { A1: 'サーバー' }, marks: [call('A1','0-0-2')], d: 3000 },
      { marks: [], ball: [[0,5,1.5],[37,15,0],7], d: 1100, cap: 'サーブ → ラリー開始' },
      { ball: [[37,15,0],[43,15.5,2],2.5], d: 400, pl: { B1: [44,15.5] } },
      { ball: [[43,15.5,2],[8,7,0],8], d: 1100 },
      { ball: [[8,7,0],[2,6,2],2], d: 400, pl: { A1: [2,6] } },
      { ball: [[2,6,2],[34,3,0],6], d: 1000, pl: { B2: [40,4] } },
      { ball: [[34,3,0],[41,1,.3],1], d: 1200, score: [1,0,2,'A'], marks: [{ at: [35,3], t: 'サーブ側の勝ち → 1点', c: 'ok' }],
        cap: 'サーブ側がラリーに勝つと1点 → 「1-0-2」' },
      { d: 2000, pl: { A1: [-1,15], A2: [-1,5], B1: [45,15], B2: [45,5] }, marks: [], ballAt: [0,15,1.5],
        cap: '得点したら、サーバーはパートナーと左右を入れ替わって、続けてサーブ' },
      { d: 1600, marks: [call('A1','1-0-2')] },
      { marks: [], ball: [[0,15,1.5],[37,5,0],7], d: 1100, cap: '今度はサーブ側がミスすると…' },
      { ball: [[37,5,0],[43,4.5,2],2.5], d: 400, pl: { B2: [44,4.5] } },
      { ball: [[43,4.5,2],[6,13,0],8], d: 1100 },
      { ball: [[6,13,0],[1,14,2],2], d: 400, pl: { A1: [1,14] } },
      { ball: [[1,14,2],[22,10,1.6],3], d: 800 },
      { ball: [[22,10,1.6],[20.5,10,0],.3], d: 500, marks: [{ at: [22,10], t: '✕ ネット', c: 'ng' }] },
      { d: 3000, marks: [{ at: [33,10], t: 'レシーブ側の勝ち → 点は入らない', c: 'info' }],
        cap: 'レシーブ側が勝っても点は入らない。サーブ権が相手に移るだけ（サイドアウト）' },
      { d: 4200, score: [1,0,1,'B'], tags: { B1: 'サーバー' }, ballAt: [44,15,1.5], marks: [call('B1','0-1-1')],
        cap: 'サーブ側が変わるとコールも入れ替わる。奥チームから見て「自分0点－相手1点－サーバー1」→「0-1-1」' },
    ]},

    kitchen: { start: { A1: [13,5], A2: [13,15], B1: [31,15], B2: [31,5] }, ballAt: [31,5,2.5], steps: [
      { cap: 'ネットから左右に約2.13mのエリアが「キッチン」', hl: [['kA','info'],['kB','info']], d: 2200 },
      { cap: 'キッチンに足を入れたまま、ノーバウンドで打つと…', hl: [], ball: [[31,5,2.5],[17,6,3],2.5], d: 1100, pl: { A1: [17,5.5] } },
      { cap: '✕ キッチン内でのボレーは反則。ラインを踏んでも、勢いで入ってもNG', hl: [['kA','ng']],
        marks: [{ at: [17,5.5], t: '✕ フォルト', c: 'ng' }], ball: [[17,6,3],[20,8,0],.6], d: 2800 },
      { reset: true, ballAt: [31,15,2.5], marks: [], hl: [['kA','info']], cap: 'では、ワンバウンドした球なら？', d: 1500 },
      { ball: [[31,15,2.5],[18,6,0],4], d: 1100, pl: { A1: [18.5,4.5] } },
      { ball: [[18,6,0],[18.4,5.2,1.2],1], d: 350 },
      { cap: '◯ バウンドした球なら、キッチンに入って打ってOK', hl: [['kA','ok']],
        marks: [{ at: [18.5,4.5], t: '◯ バウンド後ならOK', c: 'ok' }], ball: [[18.4,5.2,1.2],[26,13,0],4], d: 1300 },
      { cap: '打ったら、キッチンの外へ戻るのが基本', pl: { A1: [13,5] }, d: 2400 },
    ]},

    two: { start: { ...DEF, B2: [31,5] }, ballAt: [0,5,1.5], steps: [
      { cap: '① サーブを受ける側は、ワンバウンドさせてから打つ', tags: { A1: 'サーバー', B1: 'レシーバー' },
        marks: [{ who: 'A2', t: '後ろで待つのが基本', c: 'ok' }], d: 2200 },
      { marks: [], ball: [[0,5,1.5],[37,15,0],7], d: 1100 },
      { marks: [{ at: [37,15], t: '1バウンド目', c: 'info' }], ball: [[37,15,0],[43,15.5,2],2.5], d: 500, pl: { B1: [44,15.5] } },
      { cap: '② 返球を受けるサーブ側も、ワンバウンドさせて打つ → だから2人とも後ろで待つ', ball: [[43,15.5,2],[8,8,0],9], d: 1400, pl: { B1: [31,15] } },
      { marks: [{ at: [37,15], t: '1バウンド目', c: 'info' }, { at: [8,8], t: '2バウンド目', c: 'info' }], ball: [[8,8,0],[2,7,2],2], d: 500, pl: { A1: [2,7] } },
      { cap: '③ 3球目からはボレーOK。ただしキッチンの外から', ball: [[2,7,2],[30,13,3.2],5], d: 1300, pl: { A1: [9,5], A2: [9,15] } },
      { marks: [{ at: [30,13], t: '◯ ここからボレーOK', c: 'ok' }], ball: [[30,13,3.2],[12,17,0],2.5], d: 900, pl: { B1: [30,14] } },
      { d: 2200 },
      { reset: true, marks: [{ who: 'A2', t: '前にいると…', c: 'ng' }], ballAt: [0,5,1.5], tags: { A1: 'サーバー', B1: 'レシーバー' },
        pl: { A2: [13.5,14] }, cap: 'ダメな例：サーバーのパートナーが前に出ていると…', d: 2400 },
      { ball: [[0,5,1.5],[37,15,0],7], d: 1100 },
      { ball: [[37,15,0],[43,15.5,2],2.5], d: 400, pl: { B1: [44,15.5] } },
      { cap: '相手はわざと、前にいる人をねらって打ってくる', ball: [[43,15.5,2],[14,13.6,3],2], d: 900 },
      { cap: '✕ 2バウンドルールがあるので、この球はノーバウンドで打てない。ボレーしたら反則、体に当たっても失点',
        marks: [{ who: 'A2', t: '✕ ボレーできない', c: 'ng' }], ball: [[14,13.6,3],[17,12,0],.5], d: 3200 },
      { cap: 'だから、リターンが返ってくるまでサーブ側は2人とも後ろで待つのが基本', pl: { A2: [-1,15] },
        marks: [{ who: 'A2', t: '後ろで待つのが基本', c: 'ok' }], ballAt: null, d: 2800 },
    ]},

    serve: { start: DEF, ballAt: [0,5,1.2], steps: [
      { cap: 'サーブは対角線のサービスコートへ。キッチンは含まない', hl: [['sBR','info']], tags: { A1: 'サーバー' }, d: 2200 },
      { cap: '下から打つアンダーハンド。チャンスは1回だけ', ball: [[0,5,1.2],[37,16,0],7], d: 1100 },
      { marks: [{ at: [37,16], t: '◯ イン', c: 'ok' }], ball: [[37,16,0],[43,16.5,1.5],2], d: 500, pl: { B1: [44,16.5] } },
      { d: 1400 },
      { reset: true, ballAt: [0,5,1.2], marks: [], hl: [['sBR','info']], cap: 'キッチンのライン上に落ちたら…', d: 1500 },
      { ball: [[0,5,1.2],[29,13,0],6], d: 1000 },
      { cap: '✕ サーブがキッチンのライン上に落ちたらアウト', hl: [['kB','ng']], marks: [{ at: [29,13], t: '✕ アウト', c: 'ng' }],
        ball: [[29,13,0],[33,14,.8],1.4], d: 600 },
      { d: 1700 },
      { reset: true, ballAt: [0,5,1.2], marks: [], hl: [], cap: 'ネットに当たって入ったら？', d: 1400 },
      { ball: [[0,5,1.2],[22,10,3.1],4.5], d: 750 },
      { ball: [[22,10,3.1],[34,15,0],1.2], d: 800, marks: [{ at: [22,10], t: 'ネットに当たった', c: 'info' }] },
      { cap: 'そのままプレー続行（レットなし）', marks: [{ at: [34,15], t: '◯ 続行', c: 'ok' }],
        ball: [[34,15,0],[42,15.5,1.5],2], d: 600, pl: { B1: [43,15.5] } },
      { d: 2200 },
    ]},

    position: { start: DEF, ballAt: [0,5,1.5], courtLabels: true, badges: { A1: '偶', A2: '奇', B1: '偶', B2: '奇' }, steps: [
      { cap: '試合開始の位置。右にいる人が「偶数プレイヤー＝偶」、左にいる人が「奇数プレイヤー＝奇」', score: [0,0,2,'A'], d: 3400 },
      { cap: '最初は右の人がサーブ。コールは「0-0-2」', tags: { A1: 'サーバー' }, marks: [call('A1','0-0-2')], d: 2000 },
      { marks: [], ball: [[0,5,1.5],[37,15,0],7], d: 1100 },
      { ball: [[37,15,0],[43,15.5,2],2.5], d: 400, pl: { B1: [44,15.5] } },
      { ball: [[43,15.5,2],[8,7,0],8], d: 1100 },
      { ball: [[8,7,0],[2,6,2],2], d: 400, pl: { A1: [2,6] } },
      { ball: [[2,6,2],[34,3,0],6], d: 1000, pl: { B2: [40,4] } },
      { ball: [[34,3,0],[41,1,.3],1], d: 900, score: [1,0,2,'A'], marks: [{ at: [35,3], t: '得点！', c: 'ok' }] },
      { cap: '得点 → サーバーはパートナーと左右を入れ替わる。1点＝奇数なので、偶数プレイヤーは左へ',
        pl: { A1: [-1,15], A2: [-1,5], B1: [45,15], B2: [45,5] }, marks: [], ballAt: [0,15,1.5], d: 3400 },
      { marks: [call('A1','1-0-2')], d: 1600 },
      { marks: [], ball: [[0,15,1.5],[37,5,0],7], d: 1100 },
      { ball: [[37,5,0],[43,4.5,2],2.5], d: 400, pl: { B2: [44,4.5] } },
      { ball: [[43,4.5,2],[6,13,0],8], d: 1100 },
      { ball: [[6,13,0],[1,14,2],2], d: 400, pl: { A1: [1,14] } },
      { ball: [[1,14,2],[22,10,1.6],3], d: 800 },
      { ball: [[22,10,1.6],[20.5,10,0],.3], d: 500, marks: [{ at: [22,10], t: '✕ ミス', c: 'ng' }] },
      { cap: 'ミス → 最初のサーブ側はサーバー2からなので、すぐにサイドアウト。奥チームは左右そのまま',
        pl: { A1: [-1,15] }, marks: [], d: 3000 },
      { cap: '奥チームは右の人＝サーバー1からサーブ', score: [1,0,1,'B'], tags: { B1: 'サーバー' }, ballAt: [44,15,1.5], marks: [call('B1','0-1-1')], d: 2800 },
      { marks: [], ball: [[44,15,1.5],[7,5,0],7], d: 1100 },
      { ball: [[7,5,0],[1,4.5,2],2.5], d: 400, pl: { A2: [1,4.5] } },
      { ball: [[1,4.5,2],[36,13,0],8], d: 1100 },
      { ball: [[36,13,0],[42,13.5,2],2.5], d: 400, pl: { B1: [42,13.5] } },
      { ball: [[42,13.5,2],[-4,8,0],8], d: 1200 },
      { ball: [[-4,8,0],[-7,8,.2],.5], d: 500, marks: [{ at: [-2,8], t: '✕ アウト', c: 'ng' }],
        cap: 'サーバー1がミス → 左右はそのまま、パートナーのサーバー2に交代' },
      { cap: 'サーバー2は今いる左側からサーブ → 「0-1-2」', score: [1,0,2,'B'], tags: { B2: 'サーバー' },
        pl: { B1: [45,15], A2: [-1,5] }, marks: [call('B2','0-1-2')], ballAt: [44,5,1.5], d: 3800 },
    ]},

    names: { start: {}, ballAt: null, still: true,
      // スマホ：ラベルが重ならないよう「エリア」と「ライン」を交互に表示
      narrow: { still: false, loop: true, steps: [
        { d: 5000, hl: [['kA','info'],['kB','info']], cap: 'エリアの名前：ネットの両側が「キッチン」。サービスコートは、そのコートにいるチームから見た「右・左」で呼びます',
          marks: [
            { at: [18.5,15], t: 'キッチン', c: 'line', z: .3 },
            { at: [25.5,5], t: 'キッチン', c: 'line', z: .3 },
            { at: [7.5,5], t: '右サービス\nコート', c: 'info', z: .3 },
            { at: [7.5,15], t: '左サービス\nコート', c: 'info', z: .3 },
            { at: [36.5,15], t: '右サービス\nコート', c: 'info', z: .3 },
            { at: [36.5,5], t: '左サービス\nコート', c: 'info', z: .3 },
          ] },
        { d: 5000, hl: [], cap: 'ラインの名前：両端が「ベースライン」、キッチンとの境目が「ノンボレーライン」。長い外側の線が「サイドライン」、サービスコートを左右に分けるのが「センターライン」',
          marks: [
            { at: [0,10], t: 'ベースライン', c: 'line', v: true },
            { at: [15,10], t: 'ノンボレーライン', c: 'line', v: true },
            { at: [7.5,20.5], t: 'サイド\nライン', c: 'line', z: .3 },
            { at: [36,10], t: 'センター\nライン', c: 'line', z: .3 },
            { at: [22,21.5], t: 'ネット', c: 'line', z: 4.5 },
          ] },
      ] },
      steps: [
      { d: 1e9, hl: [['kA','info'],['kB','info']], cap: 'ネットをはさんで左右対称。サービスコートは、そのコートにいるチームから見た「右・左」で呼びます',
        marks: [
          { at: [18.5,13], t: 'キッチン', c: 'line', z: .3 },
          { at: [25.5,10], t: 'キッチン', c: 'line', z: .3 },
          { at: [7.5,5], t: '右サービスコート', s: '右サービス\nコート', c: 'info', z: .3 },
          { at: [7.5,15], t: '左サービスコート', s: '左サービス\nコート', c: 'info', z: .3 },
          { at: [36.5,15], t: '右サービスコート', s: '右サービス\nコート', c: 'info', z: .3 },
          { at: [36.5,5], t: '左サービスコート', s: '左サービス\nコート', c: 'info', z: .3 },
          { at: [0,10], t: 'ベースライン', c: 'line', v: true },
          { at: [15,10], t: 'ノンボレーライン', c: 'line', v: true },
          { at: [7.5,20.5], t: 'サイドライン', s: 'サイド\nライン', c: 'line', z: .3 },
          { at: [40,10], t: 'センターライン', s: 'センター\nライン', c: 'line', z: .3 },
          { at: [22,21.5], t: 'ネット', c: 'line', z: 4.5 },
        ] },
    ]},

    atp: { start: { A1: [13,5], A2: [13,15], B1: [31,15], B2: [31,5] }, ballAt: [31,15,2.5], steps: [
      { cap: '角度のある球で、コートの外まで追い出されたら…', d: 1800 },
      { ball: [[31,15,2.5],[19,1.2,0],3], d: 1100, pl: { A1: [17,-1.5] } },
      { ball: [[19,1.2,0],[20.5,-3.6,1],1], d: 550, pl: { A1: [20,-4] } },
      { cap: '◯ ネットの横、ポストの外側を通して打ち返してOK。ネットより低くても、入れば相手の失点（ATP）',
        ball: [[20.5,-3.6,1],[34,4,0],.4], d: 1000, marks: [{ at: [22,-2.8], t: '◯ ネットの横を通過', c: 'ok', z: 3 }] },
      { ball: [[34,4,0],[40,5,.3],.5], d: 700 },
      { d: 2600 },
    ]},

    erne: { start: { A1: [14,1.3], A2: [13,14], B1: [31,15], B2: [31,5] }, ballAt: [31,4.5,2.5], steps: [
      { cap: 'コートの中、キッチンのすぐ後ろから。サイドライン沿いのネット際に来る球をねらう', hl: [['kA','info']], marks: [{ who: 'A1', t: 'コートの中から', c: 'info' }], d: 2600 },
      { cap: 'キッチンの角を斜めに飛び越えて、コートの外へ。空中でボレー（アーニー）', ball: [[31,4.5,2.5],[20.8,-3.2,5.4],2], pl: { A1: [20.8,-3.8] }, jump: { A1: 3.4 },
        marks: [{ at: [17.6,-.5], t: 'キッチンの角を飛び越える', c: 'info', z: 9 }], d: 1500 },
      { cap: '◯ キッチンにもそのラインにも触れなければOK。ネットのすぐそばから強く打てる', marks: [{ who: 'A1', t: '◯ コートの外に着地', c: 'ok' }],
        ball: [[20.8,-3.2,5.4],[33,9,0],.4], d: 650 },
      { ball: [[33,9,0],[40,11,.3],.4], d: 600 },
      { d: 1800 },
      { reset: true, marks: [], hl: [['kA','info']], ballAt: [31,4.5,2.5], cap: 'でも、飛び越えきれずにキッチンに着地すると…', d: 1800 },
      { ball: [[31,4.5,2.5],[19.6,1,4.6],2], pl: { A1: [19.6,.7] }, jump: { A1: 3 }, d: 1400 },
      { cap: '✕ キッチンの中に着地したら反則。打ったあとでもNG', hl: [['kA','ng']], marks: [{ who: 'A1', t: '✕ キッチンに着地', c: 'ng' }],
        ball: [[19.6,1,4.6],[21,4,0],.4], d: 3000 },
    ]},

    basepos: { start: { A1: [-1,5], A2: [-1,15], B1: [45,15], B2: [30,5] }, ballAt: [0,5,1.5], steps: [
      { cap: 'レシーブ側：レシーブしない人は、最初からキッチンの手前で構える', tags: { A1: 'サーバー', B1: 'レシーバー' },
        marks: [{ who: 'B2', t: '最初から前', c: 'ok' }], d: 3000 },
      { cap: '次に飛んでくる3球目はもうボレーしてOK。だから前にいて大丈夫', marks: [], ball: [[0,5,1.5],[37,15,0],7], d: 1300 },
      { ball: [[37,15,0],[43,15.5,2],2.5], d: 450, pl: { B1: [44,15.5] } },
      { cap: 'レシーバーは深く返して、打ったらすぐ前へ → 2人ともネット前', ball: [[43,15.5,2],[6,12.5,0],8], d: 1400, pl: { B1: [30,14.5] },
        marks: [{ who: 'B1', t: '打ったら前へ', c: 'ok' }] },
      { ball: [[6,12.5,0],[1,13,2],2], d: 450, pl: { A2: [1,13] }, marks: [] },
      { cap: 'サーブ側は、相手のキッチンにふわっと落とす「3球目ドロップ」を打って、そのすきに前へ', ball: [[1,13,2],[26,9,0],5.5], d: 1500,
        pl: { A1: [11,6], A2: [11,14] }, marks: [{ at: [26,9], t: 'キッチンに落とす', c: 'info', z: 6 }] },
      { ball: [[26,9,0],[29.2,8.5,.8],.6], d: 500, pl: { B2: [29.8,8], A1: [15.6,6], A2: [15.6,13.5] } },
      { cap: '4人ともキッチンの手前に並んだら、ディンクやボレーでネット前の勝負が基本', marks: [], ball: [[29.2,8.5,.8],[19,12.5,0],2.2], d: 950, pl: { A2: [15.6,12.8] } },
      { ball: [[19,12.5,0],[16,12.8,.8],.5], d: 400 },
      { ball: [[16,12.8,.8],[25,6,0],2.2], d: 950, pl: { B2: [29.8,6.2] } },
      { ball: [[25,6,0],[29.6,6.2,.8],.5], d: 400 },
      { ball: [[29.6,6.2,.8],[19,7,0],2.2], d: 950, pl: { A1: [15.6,7] } },
      { marks: [{ at: [22,10], t: '前に出たほうが有利', c: 'ok', z: 6.5 }], ball: [[19,7,0],[15.9,7,.8],.5], d: 2600 },
    ]},

    stack: { start: { A1: [-1,7.5], A2: [4,2.5], B1: [45,15], B2: [45,5] }, ballAt: [0,7.5,1.5], courtLabels: true, steps: [
      { cap: '位置が決まっているのは、点数で左右が決まるサーバーと、対角線にいるレシーバーの2人だけ', tags: { A1: 'サーバー', B1: 'レシーバー' },
        hl: [['sAR','info'],['sBR','info']], d: 3200 },
      { cap: 'パートナーはどこに立ってもOK。2人とも右側にいても反則ではない', hl: [], marks: [{ who: 'A2', t: '◯ 右にいてもOK', c: 'ok' }], d: 3000 },
      { marks: [], ball: [[0,7.5,1.5],[37,15,0],7], d: 1200 },
      { ball: [[37,15,0],[43,15.5,2],2.5], d: 450, pl: { B1: [44,15.5] } },
      { cap: 'サーブを打ったら左右を入れ替えて、それぞれ得意なほうを守れる（スタッキング）', ball: [[43,15.5,2],[6,6,0],8], d: 1500,
        pl: { A1: [3,15], A2: [3,5] }, marks: [{ who: 'A1', t: '左へ移動', c: 'info' }] },
      { ball: [[6,6,0],[3.4,5.5,2],2], d: 450 },
      { ball: [[3.4,5.5,2],[33,9,0],6], d: 1200, marks: [] },
      { cap: 'ラリー中はどこへ動いてもOK。ただし次のサーブは、点数で決まる正しい位置から', ball: [[33,9,0],[40,9,.4],1], d: 3400 },
    ]},
  };

  /* ---------- 1ゲーム通しのシナリオを自動で作る ---------- */
  /* ---------- おさらい：ゲームの流れで見てみよう ----------
     解説した順に、章ごとに2〜3ポイントずつ決まった展開で流す。
     chapter … 章の始まり（切り替えボタンに出る名前）。章の始まりは snap で全員の位置を一気に置く */
  const KL = [['kA','info'],['kB','info']];
  const GAME = { start: DEF, ballAt: [0,5,1.5], loop: true, courtLabels: true, badges: { A1: '偶', A2: '奇', B1: '偶', B2: '奇' }, steps: [
    /* ① サーブとコール */
    { chapter: '① サーブとコール', pl: { A1: [-1,5], A2: [-1,15], B1: [45,15], B2: [30.5,5] }, ballAt: [0,5,1.5],
      score: [0,0,2,'A'], tags: { A1: 'サーバー' }, marks: [], hl: [], d: 2600,
      cap: 'おさらい① サーブとコール（→ 02・03）　ゲームは「0-0-2」から始まる' },
    { marks: [call('A1','0-0-2')], cap: 'サーバーが点数をコールしてから、下から打って対角へサーブ', d: 1900 },
    { marks: [], ball: [[0,5,1.5],[36,15,0],7], d: 1100 },
    { ball: [[36,15,0],[42,15.3,1.6],2.2], d: 420, pl: { B1: [43,15.3] } },
    { ball: [[42,15.3,1.6],[22,12,1.5],3], d: 800 },
    { ball: [[22,12,1.5],[23.5,12,0],.3], d: 450, marks: [{ at: [22,12], t: '✕ ネット', c: 'ng' }] },
    { score: [1,0,2,'A'], marks: [{ at: [9,10], t: 'サーブ側の得点', c: 'ok' }], cap: 'レシーブがネット → サーブ側に1点', d: 1800 },
    { pl: { A1: [-1,15], A2: [-1,5], B1: [30.5,15], B2: [45,5] }, ballAt: [0,15,1.5], marks: [], d: 2800,
      cap: '得点したので、サーバーはパートナーと左右を入れ替わる。レシーブ側は左右そのまま（受ける人が後ろ）' },
    { marks: [call('A1','1-0-2')], d: 1500 },
    { marks: [], ball: [[0,15,1.5],[29,6,0],6], d: 1000, cap: '左からのサーブ。キッチンのライン上に落ちると…' },
    { ball: [[29,6,0],[33,5.5,.8],1.2], d: 550, hl: [['kB','ng']], marks: [{ at: [29,6], t: '✕ フォルト', c: 'ng' }] },
    { hl: [], marks: [], d: 3000,
      cap: 'サーブ側のミス。相手の点にはならず、サーブ権が相手へ（最初のサーブ側は1人だけなので、すぐサイドアウト）' },
    { pl: { B1: [45,15], A1: [14,15] }, score: [1,0,1,'B'], tags: { B1: 'サーバー' }, ballAt: [44,15,1.5], d: 3200,
      marks: [{ who: 'A2', t: '左右はそのまま', c: 'info' }],
      cap: '手前チームは、相手のサーブの間は今の左右のまま。奥チームは右の人＝サーバー1から' },
    { marks: [call('B1','0-1-1')], cap: 'コールも入れ替わって、奥チームから見て「0-1-1」', d: 2400 },

    /* ② 2バウンドルール */
    { chapter: '② 2バウンド', pl: { A1: [14,15], A2: [-1,5], B1: [45,15], B2: [45,5] }, ballAt: [44,15,1.5],
      score: [1,0,1,'B'], tags: { B1: 'サーバー' }, hl: [], marks: [], d: 2600,
      cap: 'おさらい② 2バウンドルール（→ 04）　まずはダメな例から' },
    { marks: [call('B1','0-1-1')], d: 1400 },
    { marks: [{ who: 'B2', t: 'テニスのくせで前へ…', c: 'ng' }], ball: [[44,15,1.5],[8,5,0],7], d: 1100, pl: { B2: [33,5.5] },
      cap: 'サーブ側のパートナーが、テニスのくせでサーブと同時に前へ出ると…' },
    { ball: [[8,5,0],[2,4.8,1.6],2.2], d: 420, pl: { A2: [1,4.8], B2: [30.5,5.5] }, marks: [{ at: [8,5], t: '1バウンド目', c: 'info' }] },
    { ball: [[2,4.8,1.6],[30,6,2.6],4], d: 950, pl: { A2: [7,5.5] }, cap: 'レシーブ側は、前に出てきた人をねらって返す' },
    { ball: [[30,6,2.6],[10,12,0],3], d: 800, marks: [{ who: 'B2', t: '✕ 2バウンドルール違反', c: 'ng' }],
      cap: '✕ サーブ側は、返ってきた球を1回弾ませるまで打てない。ノーバウンドで打ったので反則' },
    { pl: { B2: [45,5], A1: [-1,15], A2: [14,5] }, score: [1,0,2,'B'], tags: { B2: 'サーバー' }, ballAt: [44,5,1.5], marks: [], d: 3000,
      cap: 'サーブ側のミス → 左右は動かず、パートナー（サーバー2）が今いる左からサーブ' },
    { marks: [call('B2','0-1-2'), { who: 'B1', t: '後ろで待つ', c: 'ok' }], cap: '今度は正しい例：サーブ側は2人とも後ろで待つ', d: 2200 },
    { marks: [], ball: [[44,5,1.5],[8,15,0],7], d: 1100 },
    { ball: [[8,15,0],[2,15.2,1.6],2.2], d: 420, pl: { A1: [1,15.2] }, marks: [{ at: [8,15], t: '1バウンド目', c: 'info' }] },
    { ball: [[2,15.2,1.6],[37,8,0],7], d: 1150, pl: { A1: [13.5,14] }, cap: 'レシーブ側は返したら前へ。サーブ側は弾むのを待つ' },
    { ball: [[37,8,0],[43,7.5,1.6],2.2], d: 420, pl: { B2: [44,7.5] },
      marks: [{ at: [8,15], t: '1バウンド目', c: 'info' }, { at: [37,8], t: '2バウンド目', c: 'info' }] },
    { ball: [[43,7.5,1.6],[17,11,0],4.5], d: 1100, pl: { B2: [30,7], B1: [30,14] }, marks: [],
      cap: '2回弾んだので、ここからはボレーOK。3球目をキッチンに落として2人で前へ' },
    { ball: [[17,11,0],[14.5,11.5,1],1], d: 400, pl: { A1: [14,11.8] } },
    { ball: [[14.5,11.5,1],[29.5,13.5,2.4],2.6], d: 750, marks: [{ who: 'B1', t: '◯ ボレーOK', c: 'ok' }] },
    { ball: [[29.5,13.5,2.4],[6,9.5,0],1.5], d: 700 },
    { ball: [[6,9.5,0],[1,9,.6],.8], d: 500, score: [1,1,2,'B'], marks: [{ at: [6,9.5], t: 'サーブ側の得点', c: 'ok' }] },
    { pl: { B2: [45,15], B1: [45,5] }, marks: [], d: 2600, cap: 'サーブ側の得点 → 「1-1-2」。サーバーはパートナーと左右を入れ替わる' },

    /* ③ キッチン（毎回サーブから、最短でディンクの打ち合いへ） */
    { chapter: '③ キッチン', pl: { A1: [14,15], A2: [-1,5], B1: [45,5], B2: [45,15] }, ballAt: [44,15,1.5],
      score: [1,1,2,'B'], tags: { B2: 'サーバー' }, hl: [], marks: [], d: 2800,
      cap: 'おさらい③ キッチン（→ 05）　サーブから、いちばん早くディンクの打ち合いになる流れ' },
    { marks: [call('B2','1-1-2')], d: 1300 },
    { marks: [], ball: [[44,15,1.5],[8,5,0],7], d: 1000 },
    { ball: [[8,5,0],[2,4.8,1.6],2.2], d: 400, pl: { A2: [1,4.8] } },
    { ball: [[2,4.8,1.6],[37,8,0],7], d: 1100, pl: { A2: [14,5] } },
    { ball: [[37,8,0],[43,7.5,1.6],2.2], d: 400, pl: { B1: [44,7.5] } },
    { ball: [[43,7.5,1.6],[17,12,0],4.5], d: 1100, pl: { B1: [30,6], B2: [30,15] }, hl: KL,
      cap: '3球目をキッチンに落として、4人ともキッチンの前へ' },
    { ball: [[17,12,0],[14.5,12.5,.9],1], d: 380, pl: { A1: [14,12.5] } },
    { ball: [[14.5,12.5,.9],[26,6,0],2], d: 900, cap: 'キッチンに柔らかく落とし合う（ディンク）' },
    { ball: [[26,6,0],[29.5,6,.9],1], d: 380, pl: { B1: [30,6] } },
    { ball: [[29.5,6,.9],[17,6,3],2.5], d: 1000, pl: { A2: [17,5.5] }, cap: 'キッチンに足を入れたまま、ノーバウンドで打つと…' },
    { ball: [[17,6,3],[30,9,0],1.5], d: 700, hl: [['kA','ng'],['kB','info']], marks: [{ who: 'A2', t: '✕ フォルト', c: 'ng' }],
      cap: '✕ キッチンの中でボレーするのは反則' },
    { score: [1,2,2,'B'], d: 2200, cap: 'レシーブ側の反則 → サーブ側の得点「2-1-2」' },
    { pl: { B2: [45,5], B1: [45,15], A1: [-1,15], A2: [14,5] }, ballAt: [44,5,1.5], marks: [], hl: [], d: 2800,
      cap: 'サーバーは左右を入れ替えて、もう一度サーブから。今度はキッチンで弾んだ球を…' },
    { marks: [call('B2','2-1-2')], d: 1200 },
    { marks: [], ball: [[44,5,1.5],[8,15,0],7], d: 1000 },
    { ball: [[8,15,0],[2,15.2,1.6],2.2], d: 400, pl: { A1: [1,15.2] } },
    { ball: [[2,15.2,1.6],[37,12,0],7], d: 1100, pl: { A1: [14,15] } },
    { ball: [[37,12,0],[43,12.5,1.6],2.2], d: 400, pl: { B1: [44,12.5] } },
    { ball: [[43,12.5,1.6],[18,8,0],4.5], d: 1100, pl: { B1: [30,14], B2: [30,5] }, hl: KL },
    { ball: [[18,8,0],[14.5,7.5,.9],1], d: 380, pl: { A2: [14,7.5] } },
    { ball: [[14.5,7.5,.9],[26,6,0],2], d: 900 },
    { ball: [[26,6,0],[29.5,5.5,.9],1], d: 380, pl: { B2: [30,5.5] } },
    { ball: [[29.5,5.5,.9],[19.5,6,0],2], d: 900 },
    { ball: [[19.5,6,0],[19,5.8,1],1], d: 450, pl: { A2: [18.5,5.5] } },
    { ball: [[19,5.8,1],[27,18.5,0],2.5], d: 800, hl: [['kA','ok'],['kB','info']], marks: [{ who: 'A2', t: '◯ 弾んだ後ならOK', c: 'ok' }],
      cap: '◯ キッチンで弾んだ球なら、中に入って打ってOK' },
    { ball: [[27,18.5,0],[30,21,.4],.6], d: 500 },
    { pl: { A2: [14,5] }, score: [1,2,1,'A'], marks: [], d: 2600, cap: 'そのまま決まってレシーブ側の勝ち → サイドアウト。手前チームのサーブ「1-2-1」' },
    { pl: { A2: [-1,5], A1: [-1,15], B1: [45,15], B2: [30.5,5] }, ballAt: [0,5,1.5], tags: { A2: 'サーバー' }, hl: [], d: 2800,
      cap: '手前チームのサーブから。最後は、ディンクの途中でふわっと浮いた球を…' },
    { marks: [call('A2','1-2-1')], d: 1200 },
    { marks: [], ball: [[0,5,1.5],[36,15,0],7], d: 1000 },
    { ball: [[36,15,0],[42,15.2,1.6],2.2], d: 400, pl: { B1: [43,15.2] } },
    { ball: [[42,15.2,1.6],[7,13,0],7], d: 1100, pl: { B1: [30,14.5] } },
    { ball: [[7,13,0],[1.5,13.2,1.5],2], d: 400, pl: { A1: [.5,13.2] } },
    { ball: [[1.5,13.2,1.5],[26,12,0],4.5], d: 1100, pl: { A1: [14,13.5], A2: [14,5] }, hl: KL },
    { ball: [[26,12,0],[29.5,12.5,.9],1], d: 380, pl: { B1: [30,12.5] } },
    { ball: [[29.5,12.5,.9],[18,14,0],2], d: 900 },
    { ball: [[18,14,0],[14.5,14,.9],1], d: 380, pl: { A1: [14,14] } },
    { ball: [[14.5,14,.9],[25.5,13,0],2], d: 900 },
    { ball: [[25.5,13,0],[29.5,13.5,.9],1], d: 380, pl: { B1: [30,13.5] } },
    { ball: [[29.5,13.5,.9],[15.5,13,4.2],4], d: 1000, pl: { A1: [14.6,13.2] }, cap: 'ジャンプしてノーバウンドで打ち、その勢いのまま着地すると…' },
    { ball: [[15.5,13,4.2],[33,9,0],1], d: 700, pl: { A1: [17.5,12.8] }, jump: { A1: 2.5 } },
    { hl: [['kA','ng'],['kB','info']], marks: [{ at: [17.5,12.8], t: '✕ 着地でキッチン', c: 'ng' }], d: 3000,
      cap: '✕ 打ったあとでも、ボレーの勢いでキッチンに入ったら反則' },
    { pl: { A1: [14,13.2] }, score: [1,2,2,'A'], tags: { A1: 'サーバー' }, marks: [], hl: [], d: 2400, cap: 'サーブ側の反則 → サーバー2に交代「1-2-2」' },

    /* ④ ポジション */
    { chapter: '④ ポジション', pl: { A1: [-1,15], A2: [-1,5], B1: [30.5,15], B2: [45,5] }, ballAt: [0,15,1.5],
      score: [1,2,2,'A'], tags: { A1: 'サーバー' }, hl: [], d: 3000,
      marks: [{ who: 'B1', t: '最初から前', c: 'info' }, { who: 'A2', t: '後ろで待つ', c: 'info' }],
      cap: 'おさらい④ ポジション（→ 06）　レシーブ側のパートナーは最初から前。サーブ側は2人とも後ろ' },
    { marks: [call('A1','1-2-2')], d: 1500 },
    { marks: [], ball: [[0,15,1.5],[36,5,0],7], d: 1100 },
    { ball: [[36,5,0],[42,4.8,1.6],2.2], d: 420, pl: { B2: [43,4.8] } },
    { ball: [[42,4.8,1.6],[7,8,0],7], d: 1150, pl: { B2: [30.5,5.5] }, cap: 'レシーバーは深く返して、すぐ前へ' },
    { ball: [[7,8,0],[1.5,7.5,1.5],2], d: 420, pl: { A2: [.5,7.5] } },
    { ball: [[1.5,7.5,1.5],[25.5,11,0],4.5], d: 1200, pl: { A2: [13.5,6], A1: [13.5,14] },
      cap: 'サーブ側は3球目をキッチンに落として、そのすきに2人で前へ' },
    { ball: [[25.5,11,0],[29.5,11.5,.9],1], d: 400, pl: { B1: [30,11.8] } },
    { ball: [[29.5,11.5,.9],[18,13,0],2], d: 900, cap: '4人ともキッチンの前。ここからが本番' },
    { ball: [[18,13,0],[14.5,13.5,.9],1], d: 380, pl: { A1: [14,13.5] } },
    { ball: [[14.5,13.5,.9],[26,6,0],2], d: 900 },
    { ball: [[26,6,0],[29.5,6,1],1], d: 380, pl: { B2: [30,6] } },
    { ball: [[29.5,6,1],[15,7,3],2.2], d: 850, pl: { A2: [14.3,7] } },
    { ball: [[15,7,3],[34,10,0],.6], d: 550, marks: [{ at: [34,10], t: '◯ 決まった', c: 'ok' }] },
    { ball: [[34,10,0],[40,10,.5],.8], d: 500 },
    { score: [2,2,2,'A'], marks: [], d: 2000, cap: 'サーブ側の得点 → 「2-2-2」' },
    { pl: { A1: [-1,5], A2: [-1,15], B1: [45,15], B2: [30.5,5] }, ballAt: [0,5,1.5], d: 3000,
      marks: [{ who: 'B1', t: '左右はそのまま', c: 'info' }],
      cap: 'サーブ側だけ左右を入れ替え。レシーブ側は入れ替えない（受ける人が後ろ、パートナーが前になるだけ）' },
    { marks: [call('A1','2-2-2')], d: 1400 },
    { marks: [], ball: [[0,5,1.5],[36,15,0],7], d: 1100 },
    { ball: [[36,15,0],[42,15.2,1.6],2.2], d: 420, pl: { B1: [43,15.2] } },
    { ball: [[42,15.2,1.6],[8,13,0],7], d: 1150, pl: { B1: [30.5,14.5] } },
    { ball: [[8,13,0],[1.5,13.2,1.5],2], d: 420, pl: { A2: [.5,13.2] } },
    { ball: [[1.5,13.2,1.5],[47,9,0],5], d: 1100, pl: { A2: [6,13] } },
    { ball: [[47,9,0],[50,9,.2],.5], d: 450, marks: [{ at: [45,9], t: '✕ アウト', c: 'ng' }] },
    { marks: [{ who: 'B1', t: '入れ替えない', c: 'info' }], d: 2600,
      cap: 'レシーブ側の勝ち。点は入らないので、レシーブ側は左右を入れ替えない' },
    { pl: { A1: [-1,5], A2: [14,15], B1: [45,15], B2: [45,5] }, score: [2,2,1,'B'], tags: { B1: 'サーバー' }, ballAt: [44,15,1.5],
      marks: [call('B1','2-2-1')], d: 3400, cap: 'サーバー2もミスしたのでサイドアウト → 奥チームの右の人からサーブ「2-2-1」' },

    /* ⑤ 偶数・奇数と試合の終わり（途中省略） */
    { chapter: '⑤ 偶数・奇数', snap: true, pl: { A1: [-1,11.5], A2: [-1,8.5], B1: [45,8.5], B2: [45,11.5] }, ballAt: null,
      score: [10,7,1,'A'], tags: {}, hl: [], d: 3000,
      marks: [{ who: 'A1', t: 'あれ？どっちだっけ', c: 'info' }, { who: 'B2', t: '右？左？', c: 'info' }],
      cap: 'おさらい⑤ 偶数・奇数と試合の終わり（→ 06・02）　途中を飛ばして10-7。あれ、立ち位置どっちだっけ？' },
    { pl: { A1: [-1,5], A2: [-1,15] }, hl: [['sAR','ok']], d: 3600,
      marks: [{ who: 'A1', t: 'うちは10点＝偶数 → 偶数プレイヤーが右', s: '10点＝偶数→偶が右', c: 'ok' }],
      cap: '白（手前）チームは10点＝偶数 → 偶数プレイヤー（顔に「偶」）が右' },
    { pl: { B2: [45,15], B1: [45,5] }, hl: [['sBR','ok']], d: 3600,
      marks: [{ who: 'B2', t: 'うちは7点＝奇数 → 奇数プレイヤーが右', s: '7点＝奇数→奇が右', c: 'ok' }],
      cap: '赤（奥）チームは7点＝奇数 → 奇数プレイヤー（顔に「奇」）が右' },
    { pl: { B1: [30.5,5] }, tags: { A1: 'サーバー' }, ballAt: [0,5,1.5], hl: [], marks: [call('A1','10-7-1')], d: 2000,
      cap: '位置が決まったらサーブ「10-7-1」' },
    { marks: [], ball: [[0,5,1.5],[36,15,0],7], d: 1100 },
    { ball: [[36,15,0],[42,15.2,1.6],2.2], d: 420, pl: { B2: [43,15.2] } },
    { ball: [[42,15.2,1.6],[7,6,0],7], d: 1150, pl: { B2: [30.5,14.5] } },
    { ball: [[7,6,0],[1.5,6,1.5],2], d: 420, pl: { A1: [.5,6] } },
    { ball: [[1.5,6,1.5],[22,9,1.6],3.5], d: 900 },
    { ball: [[22,9,1.6],[20.5,9,0],.3], d: 450, marks: [{ at: [22,9], t: '✕ ネット', c: 'ng' }] },
    { score: [10,7,2,'A'], tags: { A2: 'サーバー' }, marks: [], d: 2200, cap: 'ミス → 左右は動かず、サーバー2に交代' },
    { pl: { A1: [-1,5], B1: [45,5], B2: [30.5,15] }, ballAt: [0,15,1.5], marks: [call('A2','10-7-2')], d: 2600,
      cap: 'パートナーが今いる左からサーブ「10-7-2」' },
    { marks: [], ball: [[0,15,1.5],[36,5,0],7], d: 1100 },
    { ball: [[36,5,0],[42,4.8,1.6],2.2], d: 420, pl: { B1: [43,4.8] } },
    { ball: [[42,4.8,1.6],[8,13,0],7], d: 1150, pl: { B1: [30.5,5.5] } },
    { ball: [[8,13,0],[1.5,13.3,1.5],2], d: 420, pl: { A2: [.5,13.3] } },
    { ball: [[1.5,13.3,1.5],[38,2,0],5], d: 1100 },
    { ball: [[38,2,0],[44,1,.4],.8], d: 500, marks: [{ at: [38,2], t: '◯ イン', c: 'ok' }] },
    { score: [11,7,2,'A'], marks: [{ at: [22,10], t: 'ゲーム！ 白チームの勝ち（11-7）', c: 'ok', z: 6 }], d: 4500,
      cap: '11点に先に届いて2点差 → ゲーム！ 最初の①に戻ります' },
  ]};
  SCN.game = GAME;

  /* ---------- 1つのアニメーションを動かす ---------- */
  function Player(box) {
    let scn = SCN[box.dataset.scn];
    if (!scn) return;
    if (scn.narrow && (matchMedia('(max-width: 600px)').matches || box.clientWidth < 760)) scn = Object.assign({}, scn, scn.narrow);
    const svg = box.querySelector('svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const hlLayer = drawCourt(svg, scn);
    const back = el('g', {}, svg);
    const net = el('g', {}, svg);
    const front = el('g', {}, svg);
    const labels = el('g', { 'font-family': 'Zen Maru Gothic, sans-serif', 'font-weight': 700, 'text-anchor': 'middle' }, svg);
    el('polygon', { points: pts([[22,-1.5,0],[22,21.5,0],[22,21.5,3],[22,-1.5,3]]), fill: 'rgba(255,255,255,.16)', stroke: 'rgba(255,255,255,.35)' }, net);
    el('polyline', { points: pts([[22,-1.5,3],[22,10,2.85],[22,21.5,3]]), stroke: '#fff', 'stroke-width': 3, fill: 'none' }, net);
    [[22,-1.5],[22,21.5]].forEach(([x,y]) => el('polyline', { points: pts([[x,y,0],[x,y,3.1]]), stroke: '#ddd', 'stroke-width': 4 }, net));

    const cap = box.querySelector('.cap');
    const stepsBox = box.querySelector('.steps');
    const board = box.querySelector('.board');
    const capSteps = scn.steps.filter(s => s.cap);
    if (stepsBox) stepsBox.innerHTML = capSteps.map(() => '<i></i>').join('');

    let st, i, t0, playing = false, visible = false, raf = null, waitTimer = null, resumeAt = 0;
    // 章の切り替えボタン
    const chapIdx = scn.steps.map((s, j) => s.chapter ? j : -1).filter(j => j >= 0);
    const prev = box.previousElementSibling, chapsBox = prev && prev.matches('.chaps') ? prev : null;
    if (chapsBox && chapIdx.length) {
      chapsBox.innerHTML = chapIdx.map(j => `<button type="button" data-step="${j}">${scn.steps[j].chapter}</button>`).join('');
      chapsBox.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        resumeAt = +b.dataset.step; stop(); start();
      });
    }
    const clone = o => JSON.parse(JSON.stringify(o));

    function reset(at = 0) {
      st = { pl: clone(scn.start), from: null, ball: scn.ballAt && scn.ballAt.slice(), marks: [], hl: [], tags: {}, ripple: null, score: null, capIdx: -1 };
      if (scn.steps[at].pl) for (const k in scn.steps[at].pl) st.pl[k] = scn.steps[at].pl[k].slice();
      i = at; t0 = performance.now(); enter(scn.steps[at]);
    }
    function enter(s) {
      if (s.reset) st.pl = clone(scn.start);
      if (s.snap && s.pl) for (const k in s.pl) st.pl[k] = s.pl[k].slice();
      st.from = clone(st.pl);
      if ('ballAt' in s) st.ball = s.ballAt && s.ballAt.slice();
      if (s.marks) st.marks = s.marks;
      if (s.hl) st.hl = s.hl;
      if (s.tags) st.tags = s.tags;
      if (s.score) st.score = s.score;
      if (s.ball && s.ball[0][2] === 0) st.ripple = { at: s.ball[0], t: performance.now() };
      if (s.cap) {
        st.capIdx = capSteps.indexOf(s);
        if (cap) {
          cap.textContent = s.cap;
          if (!reduce && cap.animate) cap.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 350 });
        }
      }
    }
    const ease = t => t < .5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2) / 2;

    function tick(now) {
      raf = null;
      let s = scn.steps[i];
      let t = (now - t0) / s.d;
      while (t >= 1) {
        if (s.ball) st.ball = s.ball[1].slice();
        if (s.pl) for (const k in s.pl) st.pl[k] = s.pl[k].slice();
        i++; t0 += s.d;
        if (i >= scn.steps.length) {
          if (scn.loop) { i = 0; st.pl = clone(scn.start); }
          else {
            draw(1, null); playing = false;
            waitTimer = setTimeout(() => { if (visible) start(); }, 2500);
            return;
          }
        }
        s = scn.steps[i]; enter(s); t = (now - t0) / s.d;
      }
      draw(t, s);
      if (playing) raf = requestAnimationFrame(tick);
    }

    function renderBoard() {
      if (!board || !st.score) return;
      board.hidden = false;
      const [a, b, n, sv] = st.score;
      const first = sv === 'A' ? [a, 'A'] : [b, 'B'], second = sv === 'A' ? [b, 'B'] : [a, 'A'];
      board.querySelector('span').innerHTML =
        `<em class="t${first[1]}">${first[0]}</em>-<em class="t${second[1]}">${second[0]}</em>-<em class="tn">${n}</em>`;
      board.dataset.serve = sv;
    }

    function draw(t, s) {
      const ls = Math.max(1, (W / (svg.clientWidth || W)) * 0.85);
      const pos = {};
      for (const k in st.pl) {
        const a = st.from && st.from[k] ? st.from[k] : st.pl[k];
        const b = s && s.pl && s.pl[k] ? s.pl[k] : st.pl[k];
        const e = ease(Math.min(1, t));
        const jh = s && s.jump && s.jump[k] ? 4 * s.jump[k] * e * (1 - e) : 0;
        pos[k] = [a[0] + (b[0]-a[0]) * e, a[1] + (b[1]-a[1]) * e, jh];
      }
      let ball = st.ball;
      if (s && s.ball) {
        const [a, b, h] = s.ball;
        ball = [a[0] + (b[0]-a[0]) * t, a[1] + (b[1]-a[1]) * t, a[2] + (b[2]-a[2]) * t + 4 * h * t * (1 - t)];
      }

      hlLayer.innerHTML = '';
      st.hl.forEach(([area, c]) => { const [x0,x1,y0,y1] = AREAS[area]; el('polygon', { points: quad(x0,x1,y0,y1), fill: HL[c] }, hlLayer); });

      back.innerHTML = ''; front.innerHTML = ''; labels.innerHTML = '';
      const objs = [];
      for (const k in pos) objs.push({ k, x: pos[k][0], y: pos[k][1], jz: pos[k][2] || 0, type: 'p' });
      if (ball) objs.push({ x: ball[0], y: ball[1], z: ball[2], type: 'b' });
      objs.forEach(o => o.depth = raw([o.x, o.y, 0])[2]);
      objs.sort((a, b) => b.depth - a.depth);

      if (st.ripple) {
        const age = (performance.now() - st.ripple.t) / 600;
        if (age < 1) {
          const [rx, ry, k] = P([st.ripple.at[0], st.ripple.at[1], 0]);
          el('ellipse', { cx: rx, cy: ry, rx: k * (0.5 + age * 2.2), ry: k * (0.5 + age * 2.2) * .42, fill: 'none', stroke: '#d4f23a', 'stroke-width': 2, opacity: 1 - age }, st.ripple.at[0] > 22 ? back : front);
        } else st.ripple = null;
      }

      objs.forEach(o => {
        const g = o.x > 22 ? back : front;
        if (o.type === 'p') {
          const team = TEAM[o.k[0]];
          const [fx, fy, k] = P([o.x, o.y, 0]);
          const [, hy] = P([o.x, o.y, 5.1 + o.jz]);
          const [, ty] = P([o.x, o.y, 4.3 + o.jz]);
          const [, by] = P([o.x, o.y, 1.0 + o.jz]);
          const shs = 1 / (1 + o.jz / 3);
          el('ellipse', { cx: fx, cy: fy, rx: k * 1.1 * shs, ry: k * .45 * shs, fill: 'rgba(0,0,0,.35)' }, g);
          el('line', { x1: fx, y1: by, x2: fx, y2: ty, stroke: team[1], 'stroke-width': k * 1.7 + 3, 'stroke-linecap': 'round' }, g);
          el('line', { x1: fx, y1: by, x2: fx, y2: ty, stroke: team[0], 'stroke-width': k * 1.7, 'stroke-linecap': 'round' }, g);
          const badge = scn.badges && scn.badges[o.k];
          const hr = badge ? 12 * ls : k * .8;   // 偶・奇を書く顔は、遠近に関係なく同じ大きさ
          el('circle', { cx: fx, cy: hy, r: hr, fill: team[0], stroke: team[1], 'stroke-width': 1.5 }, g);
          if (badge) el('text', { x: fx, y: hy + hr * .4, 'font-size': hr * 1.15, 'font-weight': 900, 'text-anchor': 'middle', 'font-family': 'Zen Maru Gothic, sans-serif', fill: team[1] }, g).textContent = badge;
          const lz = badge ? 7.6 : 6.8;
          if (st.tags[o.k]) {
            const [, ly] = P([o.x, o.y, lz]);
            el('text', { x: fx, y: ly, 'font-size': 12 * ls, fill: '#fff', stroke: '#0a2e24', 'stroke-width': 3, 'paint-order': 'stroke' }, labels).textContent = st.tags[o.k];
          }
        } else {
          // ボールの影：高いほど小さく・薄く → バウンドが一目でわかる
          const [sx, sy, k] = P([o.x, o.y, 0]);
          const z = Math.max(0, o.z);
          const sc = 1 / (1 + z / 5);
          el('ellipse', { cx: sx, cy: sy, rx: k * .75 * sc + 1, ry: k * .32 * sc + .5, fill: 'rgba(0,0,0,' + (0.55 * sc).toFixed(2) + ')' }, g);
          const [bx, by, bk] = P([o.x, o.y, z + .35]);
          el('circle', { cx: bx, cy: by, r: Math.max(4, bk * .5), fill: '#d4f23a', stroke: '#0a2e24', 'stroke-width': 1.5 }, g);
        }
      });

      // 吹き出し
      st.marks.forEach(m => {
        const at = m.who ? pos[m.who] : m.at;
        if (!at) return;
        if (m.v) {   // 縦書きラベル（縦に走るラインの名前用）
          const [vx, vy] = P([at[0], at[1], m.z || 0]);
          const fs = 12 * ls, chars = [...m.t.replace(/ー/g, '｜')];
          const vw = fs * 1.7, vh = chars.length * fs * 1.08 + fs * .9;
          const [bg, fg] = MARK[m.c];
          el('rect', { x: vx - vw/2, y: vy - vh/2, width: vw, height: vh, rx: vw/2, fill: bg }, labels);
          chars.forEach((ch, j) => el('text', { x: vx, y: vy - vh/2 + fs * .45 + fs * 1.08 * (j + .85), 'font-size': fs, fill: fg }, labels).textContent = ch);
          return;
        }
        const narrow = (svg.clientWidth || W) < 600;
        const text = narrow && m.s ? m.s : m.t;
        const lines = text.split('\n');
        const isCall = m.c === 'call';
        const zz = m.z != null ? m.z : isCall ? (scn.badges ? 10.6 : 9.8) : 8.5;
        let [mx, my] = P([at[0], at[1], zz]);
        const fs = (isCall ? 17 : m.c === 'line' || m.z != null ? 12 : 14) * ls;
        const w = Math.max(...lines.map(l => l.length)) * fs * (isCall ? .72 : 1) + fs * 1.6, h = fs * (1.25 * lines.length + .75);
        const tipX = mx;
        mx = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, mx));
        const [bg, fg] = MARK[m.c];
        if (isCall) {
          const tx = Math.max(mx - w/2 + 12, Math.min(mx + w/2 - 12, tipX));
          el('path', { d: `M${tx - 6} ${my + h/2 - 1} L${tipX} ${my + h/2 + 9} L${tx + 6} ${my + h/2 - 1} Z`, fill: bg }, labels);
          el('rect', { x: mx - w/2, y: my - h/2, width: w, height: h, rx: 10, fill: bg, stroke: '#0a2e24', 'stroke-width': 1.5 }, labels);
          el('path', { d: `M${tx - 5} ${my + h/2 - 1.5} L${tx + 5} ${my + h/2 - 1.5}`, stroke: bg, 'stroke-width': 3 }, labels);
          el('text', { x: mx, y: my + fs * .36, 'font-size': fs, fill: fg, 'font-family': 'Archivo Black, sans-serif' }, labels).textContent = m.t;
        } else {
          el('rect', { x: mx - w/2, y: my - h/2, width: w, height: h, rx: Math.min(h/2, fs), fill: bg }, labels);
          lines.forEach((l, j) => el('text', { x: mx, y: my + fs * .36 + (j - (lines.length - 1) / 2) * fs * 1.25, 'font-size': fs, fill: fg }, labels).textContent = l);
        }
      });

      renderBoard();
      if (stepsBox) [...stepsBox.children].forEach((d, j) => d.classList.toggle('on', j <= st.capIdx));
      if (chapsBox) { const cur = chapIdx.filter(j => j <= i).pop(); [...chapsBox.children].forEach(b => b.setAttribute('aria-pressed', +b.dataset.step === cur)); }
    }

    function start() { clearTimeout(waitTimer); reset(resumeAt); playing = true; if (!raf) raf = requestAnimationFrame(tick); }
    function stop() { playing = false; clearTimeout(waitTimer); if (raf) cancelAnimationFrame(raf); raf = null; }

    reset(); draw(0, scn.steps[0]);
    addEventListener('resize', () => { if (!playing) draw(0, scn.steps[i]); });

    if (scn.still) return;
    if (reduce) {
      if (cap) cap.textContent = capSteps.slice(0, 6).map(s => s.cap).join(' ／ ');
    } else {
      new IntersectionObserver(es => es.forEach(e => {
        visible = e.isIntersecting;
        if (visible && !playing) start(); else if (!visible) stop();
      }), { threshold: .35 }).observe(box);
    }
    const btn = box.querySelector(':scope > button');
    btn && btn.addEventListener('click', () => { stop(); start(); });
  }

  document.querySelectorAll('.anim').forEach(Player);
})();
