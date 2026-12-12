/* =========================================================
   ピックルボールができる施設（地図＋一覧）
   施設のデータは data/ フォルダの表（タブ区切り .tsv）に入っています。
   Excel やスプレッドシートで開いて直せます。列の順番は自由で、1行目の見出し名で読み取ります。
   ・種類：「仲間だけで借りる」「ひとりで参加OK」「遊びで試せる」のどれか
   ・グループ：チェーンのスクールや店舗など、同じ名前を入れた行は一覧で1枚にまとまる（地図のピンは別々）
   ・情報元：URL か資料名。複数あるときは「 | 」で区切る
   ========================================================= */
const FACILITIES = {
  osaka: { name: '大阪府', center: [34.67, 135.52], zoom: 10, file: 'data/facilities-osaka.tsv?v=20261212m' },
};

(() => {
  const EASE = { 3: ['◎', 'とりやすい', 'e3'], 2: ['○', 'ふつう', 'e2'], 1: ['△', '日が限られる', 'e1'] };
  const KIND = { court: '仲間だけで借りる', lesson: 'ひとりで参加OK', play: '遊びで試せる' };
  // 地図ピンのアイコン：仲間＝2人、ひとり＝1人、遊び＝ボール
  const ICON = {
    court: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="8" r="3.2"/><circle cx="16" cy="8" r="3.2"/><path d="M2.5 19c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5zM10.5 19c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5z"/></svg>',
    lesson: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="3.6"/><path d="M5.5 20c0-3.8 2.9-6.3 6.5-6.3s6.5 2.5 6.5 6.3z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm0 3.2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm-4.6 4.3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm9.2 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM12 14.8a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/></svg>'
  };
  // ピンの形：仲間＝しずく（先端が場所）、ひとり・遊び＝中心が場所
  const ANCHOR = { court: [[17, 34], -32], lesson: [[17, 17], -16], play: [[17, 17], -16] };
  const $ = s => document.querySelector(s);
  const listEl = $('#facList'), countEl = $('#facCount');
  let map = null, markers = [];

  // ---- 表（TSV）の読み込み ----
  const COLS = { name: '施設名', area: 'エリア', kindJa: '種類', lat: '緯度', lng: '経度', fee: '料金', place: '屋内/屋外', court: 'コート',
    tel: '電話', access: 'アクセス', rental: 'レンタル', ease: '取りやすさ', easeText: '取りやすさの説明', hp: '公式HP', src: '情報元', checked: '確認日', group: 'グループ' };
  function parseTSV(text) {
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
    const head = lines.shift().split('\t').map(h => h.trim());
    const col = k => head.findIndex(h => h.startsWith(COLS[k]));
    const idx = Object.fromEntries(Object.keys(COLS).map(k => [k, col(k)]));
    // 「取りやすさ」が「取りやすさの説明」と混ざらないように
    idx.ease = head.findIndex(h => h.startsWith('取りやすさ') && !h.includes('説明'));
    return lines.map(l => {
      const c = l.split('\t'), v = k => (idx[k] >= 0 && c[idx[k]] || '').trim();
      return { name: v('name'), area: v('area'), kind: /遊び|play|アミューズ/.test(v('kindJa')) ? 'play' : /ひとり|lesson|体験|教室/.test(v('kindJa')) ? 'lesson' : 'court', group: v('group'),
        ll: [parseFloat(v('lat')), parseFloat(v('lng'))], fee: v('fee'), place: v('place'), court: v('court'), tel: v('tel'),
        access: v('access'), rental: v('rental'), ease: +v('ease') || 2, easeText: v('easeText'), hp: v('hp'), src: v('src'), checked: v('checked') };
    }).filter(f => f.name);
  }
  const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const isUrl = t => /^https?:\/\//.test(t);
  function sources(f) {
    const list = f.src.split(/\s*[|｜]\s*/).filter(Boolean);
    const day = f.checked ? `<small>${esc(f.checked.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, '$1年$2月$3日'))}確認</small>` : '';
    return '<p class="fac-src">情報元：' + list.map((t, n) => isUrl(t)
      ? `<a href="${esc(t)}" target="_blank" rel="noopener">${list.length > 1 ? '公式ページ' + (n + 1) : '公式ページ'} →</a>`
      : `<span>${esc(t)}</span>`).join('、') + ' ' + day + '</p>';
  }

  const gmap = f => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(f.name.replace(/（.*?）/g, '') + ' ' + f.area);

  function card(f, i) {
    const e = EASE[f.ease];
    return `<article class="fac" data-i="${i}">
      <div class="fac-head">
        <span class="kind k-${f.kind}">${KIND[f.kind]}</span><span class="ease ${e[2]}">${e[0]} ${e[1]}</span>
        <h3>${esc(f.name)}${f.hp ? ` <a class="hp" href="${esc(f.hp)}" target="_blank" rel="noopener">公式HP</a>` : ''}</h3><p class="area">${f.area}</p>
      </div>
      <dl>
        <dt>料金</dt><dd>${f.fee}</dd>
        <dt>屋内/屋外</dt><dd>${f.place}</dd>
        <dt>コート</dt><dd>${f.court}</dd>
        <dt>電話</dt><dd>${/^\d/.test(f.tel) ? `<a href="tel:${f.tel.replace(/-/g, '')}">${f.tel}</a>` : f.tel}</dd>
        <dt>アクセス</dt><dd>${f.access}</dd>
        <dt>レンタル</dt><dd>${f.rental}</dd>
        <dt>取りやすさ</dt><dd>${f.easeText}</dd>
      </dl>
      <div class="fac-links">
        <a href="${gmap(f)}" target="_blank" rel="noopener">Googleマップ →</a>
      </div>
      ${sources(f)}
    </article>`;
  }

  // ---- 同じ「グループ」の施設（チェーンのスクールや店舗）は1枚にまとめる ----
  const FIELDS = [['fee', '料金'], ['place', '屋内/屋外'], ['court', 'コート'], ['tel', '電話'], ['access', 'アクセス'], ['rental', 'レンタル'], ['easeText', '取りやすさ']];
  const telHtml = t => /^\d/.test(t) ? `<a href="tel:${t.replace(/-/g, '')}">${esc(t)}</a>` : esc(t);
  function groupCard(rows) {
    const f0 = rows[0][0], e = EASE[f0.ease];
    const same = k => rows.every(([f]) => f[k] === f0[k]);
    const common = FIELDS.filter(([k]) => same(k)), diff = FIELDS.filter(([k]) => !same(k));
    const sameSrc = same('src') && same('checked');
    const areas = [...new Set(rows.map(([f]) => f.area))];
    const unit = f0.kind === 'play' ? '店舗' : '校';
    return `<article class="fac fac-group">
      <div class="fac-head">
        <span class="kind k-${f0.kind}">${KIND[f0.kind]}</span>${same('ease') ? `<span class="ease ${e[2]}">${e[0]} ${e[1]}</span>` : ''}
        <h3>${esc(f0.group)}</h3><p class="area">大阪府内に${rows.length}${unit}：${esc(areas.join('・'))}</p>
      </div>
      <dl>${common.map(([k, l]) => `<dt>${l}</dt><dd>${k === 'tel' ? telHtml(f0[k]) : esc(f0[k])}</dd>`).join('')}</dl>
      <details class="branches"><summary>${rows.length}${unit}の${diff.map(([, l]) => l).join('・') || '一覧'}を見る</summary>
        <ul>${rows.map(([f, i]) => `<li id="fac-${i}">
          <b>${esc(f.name)}</b>${f.hp ? ` <a class="hp" href="${esc(f.hp)}" target="_blank" rel="noopener">公式HP</a>` : ''}<span class="b-area">${esc(f.area)}</span>
          ${diff.map(([k, l]) => `<span class="b-row"><em>${l}</em>${k === 'tel' ? telHtml(f[k]) : esc(f[k])}</span>`).join('')}
          <span class="b-links"><a href="${gmap(f)}" target="_blank" rel="noopener">Googleマップ →</a></span>
          ${sameSrc ? '' : sources(f)}
        </li>`).join('')}</ul>
      </details>
      ${sameSrc ? sources(f0) : ''}
    </article>`;
  }

  function render() {
    const pref = FACILITIES[$('#pref').value];
    const place = $('#fPlace').value;
    const kinds = [...document.querySelectorAll('.ftype[aria-pressed="true"]')].map(b => b.dataset.kind);
    const byPlace = (pref.list || []).map((f, i) => [f, i]).filter(([f]) => place === 'all' || f.place.includes(place));
    // 各ボタンに件数を表示
    document.querySelectorAll('.fcount').forEach(el => { el.textContent = byPlace.filter(([f]) => f.kind === el.dataset.count).length + 'か所'; });
    const items = byPlace.filter(([f]) => kinds.includes(f.kind));
    countEl.textContent = kinds.length ? `${pref.name}：${items.length}か所` : '探している施設の種類を、上から1つ以上選んでください。';
    // グループごとにまとめる（一覧での位置は、そのグループの最初の施設の位置）
    const blocks = [], seen = {};
    items.forEach(it => {
      const g = it[0].group;
      if (!g) blocks.push([it]);
      else if (seen[g]) seen[g].push(it);
      else blocks.push(seen[g] = [it]);
    });
    listEl.innerHTML = blocks.map(b => b[0][0].group ? groupCard(b) : card(b[0][0], b[0][1])).join('');

    if (map) {
      markers.forEach(m => m.remove()); markers = [];
      items.forEach(([f, i]) => {
        const e = EASE[f.ease];
        const icon = L.divIcon({ className: 'pin k-' + f.kind, html: `<span>${ICON[f.kind]}</span>`, iconSize: [34, 34], iconAnchor: ANCHOR[f.kind][0], popupAnchor: [0, ANCHOR[f.kind][1]] });
        const m = L.marker(f.ll, { icon }).addTo(map).bindPopup(`<span class="pop-kind k-${f.kind}">${KIND[f.kind]}</span><br>${f.group ? `<small>${esc(f.group)}</small><br>` : ''}<b>${esc(f.name)}</b><br>${esc(f.fee)}<br>取りやすさ：${e[0]} ${e[1]}<br><a href="#fac-${i}" data-jump="${i}">一覧で見る</a>`);
        m._facIndex = i; markers.push(m);
      });
    }
    listEl.querySelectorAll('.fac[data-i]').forEach(a => { a.id = 'fac-' + a.dataset.i; });
  }

  function initMap() {
    const pref = FACILITIES[$('#pref').value];
    if (!window.L) { $('#facMap').innerHTML = '<p class="map-error">地図を読み込めませんでした。下の一覧をご覧ください。</p>'; return; }
    map = L.map('facMap', { scrollWheelZoom: false }).setView(pref.center, pref.zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
  }

  document.querySelectorAll('.ftype').forEach(b => b.addEventListener('click', () => {
    b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
    render();
  }));
  ['#pref', '#fPlace'].forEach(s => $(s).addEventListener('change', () => {
    const pref = FACILITIES[$('#pref').value];
    if (map) map.setView(pref.center, pref.zoom);
    render();
  }));
  // 地図の吹き出しの「一覧で見る」：まとめたカードの中なら開いてから移動
  document.addEventListener('click', ev => {
    const a = ev.target.closest('[data-jump]'); if (!a) return;
    const el = document.getElementById('fac-' + a.dataset.jump); if (!el) return;
    ev.preventDefault();
    const d = el.closest('details'); if (d) d.open = true;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600);
  });

  async function load() {
    const pref = FACILITIES[$('#pref').value];
    if (!pref.list) {
      try { pref.list = parseTSV(await fetch(pref.file).then(r => { if (!r.ok) throw 0; return r.text(); })); }
      catch (e) { pref.list = []; countEl.textContent = '施設データを読み込めませんでした。時間をおいて再読み込みしてください。'; return; }
    }
    render();
  }
  initMap(); load();
})();
