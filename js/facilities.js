/* =========================================================
   ピックルボールができる施設（地図＋一覧）
   データは FACILITIES に都道府県ごとに追加していきます。
   ※ 情報は2026年12月時点の掲載をもとにした仮データ。地図の位置はおおよそ。
   ========================================================= */
const FACILITIES = {
  osaka: {
    name: '大阪府', center: [34.67, 135.52], zoom: 10,
    list: [
      { name: '南港中央庭球場 ピックルボールコート', area: '大阪市住之江区', kind: 'court', ll: [34.6262, 135.4349],
        fee: '平日500円・土日祝800円（1面1時間）', place: '屋外', court: '専用（4面）', tel: '電話予約は不可（Web予約）',
        access: 'ニュートラム ポートタウン東駅から徒歩約10分', rental: 'あり：パドル1本＋ボール2球 1人500円',
        ease: 3, easeText: 'ほぼ毎日営業（11〜3月は月曜休み）。利用日の1か月前12時からWebで先着順', src: 'https://pickleballnavi.jp/osaka-city-pickleball/' },
      { name: '長居プール 貸コート', area: '大阪市東住吉区', kind: 'court', ll: [34.6110, 135.5180],
        fee: '1面1時間500円（入場料などは要確認）', place: '屋外', court: '要確認', tel: '公式サイトで確認',
        access: 'Osaka Metro 長居駅から徒歩圏（分数は要確認）', rental: 'あり（料金は要確認）',
        ease: 1, easeText: '10〜4月のみ（5月上旬〜9月はプール期間で休止）。10:00〜17:00、月曜休み', src: 'https://pickleballnavi.jp/osaka-city-pickleball/' },
      { name: 'Pickleball Base Osaka', area: '堺市堺区', kind: 'court', ll: [34.5813, 135.4654],
        fee: '期間限定2,500円（通常：平日3,000円・土日祝4,000円／1面1時間）', place: '屋外', court: '専用（6面）', tel: '公式サイトで確認',
        access: '南海線 堺駅直結・徒歩1分（ホテル6階）', rental: 'あり（ビジター料金は予約時に確認）',
        ease: 3, easeText: '毎日8:00〜22:00。Web予約（悪天候時は中止あり）', src: 'https://pickleball-base.jp/' },
      { name: '深北緑地 ピックルボールコート', area: '大東市', kind: 'court', ll: [34.7230, 135.6260],
        fee: '1面1時間1,000円', place: '屋外', court: '専用（6面）', tel: '公式サイトで確認',
        access: 'JR学研都市線 野崎駅・四条畷駅から徒歩約15分', rental: 'あり：パドル2本＋ボール2個 500円',
        ease: 2, easeText: '利用日の1か月前から電話で仮予約→メールで本予約', src: 'https://pikura.app/courts/osaka/fukakita-ryokuchi-pickleball-court' },
      { name: '江坂テニスセンター', area: '吹田市', kind: 'court', ll: [34.7690, 135.5070],
        fee: '屋外1,980円〜（1面1時間・平日昼）／屋内3,850円〜（2面1時間）', place: '屋内・屋外', court: 'テニスと兼用', tel: '06-6338-1472',
        access: '江坂駅から送迎バス（駐車場700台）', rental: 'あり：パドル4本＋ボール4球 1,100円（数に限りあり）',
        ease: 3, easeText: '毎日営業。利用日の2か月前から電話・フロントで予約', src: 'https://pickleballnavi.jp/osaka-city-pickleball/' },
      { name: '河内庭球倶楽部', area: '堺市美原区', kind: 'court', ll: [34.5360, 135.5600],
        fee: '2,200円〜（平日昼・一般）', place: '屋外', court: '専用・兼用', tel: '公式サイトで確認',
        access: '車での来場が便利（最寄駅は要確認）', rental: 'あり（料金は要確認）',
        ease: 2, easeText: '木曜定休。ピックルボールで使える枠は事前に確認', src: 'https://pikura.app/courts/osaka/kawachi-tennis-club' },
      { name: '靱テニスセンター（体験会）', area: '大阪市西区', kind: 'lesson', ll: [34.6862, 135.4920],
        fee: '1人1回1,500円（90分）', place: '屋外', court: 'テニスと兼用', tel: '06-6441-6211',
        access: '靱公園内（Osaka Metro 本町駅・阿波座駅が最寄り。徒歩分数は要確認）', rental: '要確認（募集要項に記載）',
        ease: 1, easeText: '体験会は月に1〜2回だけ。回ごとに申込', src: 'https://pickleballnavi.jp/osaka-city-pickleball/' },
      { name: 'ティップネス天王寺（体験会）', area: '大阪市阿倍野区', kind: 'lesson', ll: [34.6460, 135.5130],
        fee: '1人1,650円（45分・非会員）', place: '屋内', court: 'スタジオなど（要確認）', tel: '06-6626-3531',
        access: '天王寺駅周辺（徒歩分数は要確認）', rental: '要確認',
        ease: 1, easeText: '毎週木曜14:50〜15:35の1枠だけ。電話予約', src: 'https://pickleballnavi.jp/osaka-city-pickleball/' },
      { name: '東淀川スポーツセンター（初心者教室）', area: '大阪市東淀川区', kind: 'lesson', ll: [34.7470, 135.5300],
        fee: '2か月8回 14,400円（1回80分）', place: '屋内', court: '体育館（兼用）', tel: '06-6321-7182',
        access: '要確認', rental: '要確認（室内シューズを持参）',
        ease: 1, easeText: '水曜13:30〜14:50のみ。15歳以上、定員20名', src: 'https://pickleballnavi.jp/osaka-city-pickleball/' },
    ],
  },
};

(() => {
  const EASE = { 3: ['◎', 'とりやすい', 'e3'], 2: ['○', 'ふつう', 'e2'], 1: ['△', '日が限られる', 'e1'] };
  const KIND = { court: 'コート貸切', lesson: '体験会・教室' };
  const $ = s => document.querySelector(s);
  const listEl = $('#facList'), countEl = $('#facCount');
  let map = null, markers = [];

  const gmap = f => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(f.name.replace(/（.*?）/g, '') + ' ' + f.area);

  function card(f, i) {
    const e = EASE[f.ease];
    return `<article class="fac" data-i="${i}">
      <div class="fac-head">
        <span class="kind">${KIND[f.kind]}</span><span class="ease ${e[2]}">${e[0]} ${e[1]}</span>
        <h3>${f.name}</h3><p class="area">${f.area}</p>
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
        <button type="button" class="show">地図で見る</button>
        <a href="${gmap(f)}" target="_blank" rel="noopener">Googleマップ →</a>
        <a href="${f.src}" target="_blank" rel="noopener">情報元 →</a>
      </div>
    </article>`;
  }

  function render() {
    const pref = FACILITIES[$('#pref').value];
    const kind = $('#fKind').value, place = $('#fPlace').value, rental = $('#fRental').checked;
    const items = pref.list.map((f, i) => [f, i]).filter(([f]) =>
      (kind === 'all' || f.kind === kind) &&
      (place === 'all' || f.place.includes(place)) &&
      (!rental || f.rental.startsWith('あり')));
    countEl.textContent = `${pref.name}：${items.length}件`;
    listEl.innerHTML = items.map(([f, i]) => card(f, i)).join('');

    if (map) {
      markers.forEach(m => m.remove()); markers = [];
      items.forEach(([f, i]) => {
        const e = EASE[f.ease];
        const icon = L.divIcon({ className: 'pin ' + e[2], html: `<span><b>${e[0]}</b></span>`, iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] });
        const m = L.marker(f.ll, { icon }).addTo(map).bindPopup(`<b>${f.name}</b><br>${f.fee}<br><a href="#fac-${i}" data-jump="${i}">一覧で見る</a>`);
        m._facIndex = i; markers.push(m);
      });
    }
    listEl.querySelectorAll('.fac').forEach(a => {
      a.id = 'fac-' + a.dataset.i;
      a.querySelector('.show').addEventListener('click', () => focus(+a.dataset.i));
    });
  }

  function focus(i) {
    const pref = FACILITIES[$('#pref').value], f = pref.list[i];
    if (!map) return;
    $('#facMap').scrollIntoView({ behavior: 'smooth', block: 'center' });
    map.setView(f.ll, 14);
    const m = markers.find(m => m._facIndex === i); m && m.openPopup();
  }

  function initMap() {
    const pref = FACILITIES[$('#pref').value];
    if (!window.L) { $('#facMap').innerHTML = '<p class="map-error">地図を読み込めませんでした。下の一覧をご覧ください。</p>'; return; }
    map = L.map('facMap', { scrollWheelZoom: false }).setView(pref.center, pref.zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
  }

  ['#pref', '#fKind', '#fPlace', '#fRental'].forEach(s => $(s).addEventListener('change', () => {
    const pref = FACILITIES[$('#pref').value];
    if (map) map.setView(pref.center, pref.zoom);
    render();
  }));
  initMap(); render();
})();
