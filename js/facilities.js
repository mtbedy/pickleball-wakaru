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
        fee: '平日500円・土日祝800円（1面1時間）', place: '屋外', court: '専用（4面）', tel: '電話予約は不可（Web・窓口・メール/FAX）',
        access: 'ニュートラム ポートタウン東駅から徒歩約10分', rental: 'あり：パドル1本＋ボール2球 1人500円',
        ease: 3, easeText: '利用日の1か月前12時から先着順。11〜3月は月曜休み、11〜4月は9:00〜17:00',
        hp: 'https://www.nanko-btb.jp/', src: 'https://www.nanko-btb.jp/tennis/pickleball/' },
      { name: '長居プール 貸コート', area: '大阪市東住吉区', kind: 'court', ll: [34.6110, 135.5180],
        fee: '1時間500円＋1人1日 大人400円・子ども/高齢者150円（ボール・更衣室込み）', place: '屋外', court: '要確認', tel: '06-6609-1580',
        access: 'Osaka Metro 長居駅から徒歩圏（長居公園内）', rental: 'あり：パドル4本 500円',
        ease: 1, easeText: '5月上旬〜9月は休止。10:00〜17:00、月曜休み。1か月前の前日12時から窓口・電話で先着順',
        hp: 'https://pool.nagai-park.jp/', src: 'https://pool.nagai-park.jp/news/1830/' },
      { name: 'Pickleball Base Osaka', area: '堺市堺区', kind: 'court', ll: [34.5813, 135.4654],
        fee: '期間限定2,500円（通常：平日3,000円・土日祝4,000円／1面1時間）', place: '屋外', court: '専用（6面）', tel: '公式サイトで確認',
        access: '南海線 堺駅直結・徒歩1分（ホテル6階）', rental: 'あり：パドル・ボールは無料',
        ease: 3, easeText: '毎日8:00〜22:00・年中無休。Web予約（悪天候時は中止あり）',
        hp: 'https://pickleball-base.jp/', src: 'https://pickleball-base.jp/' },
      { name: '深北緑地 ピックルボールコート', area: '大東市', kind: 'court', ll: [34.7230, 135.6260],
        fee: '1面1時間1,000円（当日窓口で現金払い）', place: '屋外', court: '専用（6面）', tel: '072-877-7471',
        access: 'JR学研都市線 野崎駅・四条畷駅から徒歩約15分', rental: 'あり：パドル2本＋ボール2個 500円',
        ease: 2, easeText: '1か月前から電話で仮予約→メールで本予約。当日は電話予約可、テニスベアでも予約可',
        hp: 'https://fukakitaryokuchi.jp/', src: 'https://fukakitaryokuchi.jp/news/page/57724' },
      { name: '江坂テニスセンター', area: '吹田市', kind: 'court', ll: [34.7690, 135.5070],
        fee: '屋外1,980円〜（1面1時間・平日昼）／屋内3,850円〜（2面1時間）', place: '屋内・屋外', court: 'テニスと兼用', tel: '06-6338-1472',
        access: '江坂駅から送迎バス', rental: 'あり（料金は公式サイトで確認）',
        ease: 3, easeText: '利用日の2か月前から電話・フロントで予約。キャンセルは3日前まで',
        hp: 'https://tennis.amenity-esaka.com/', src: 'https://tennis.amenity-esaka.com/rental/pickleball/' },
      { name: '河内庭球倶楽部（レッスン）', area: '堺市美原区', kind: 'lesson', ll: [34.5360, 135.5600],
        fee: '1回2,750円（プライベート会員）／月4回8,800円（正会員）。別に年会費6,600円', place: '屋外', court: 'テニスクラブ内', tel: '072-361-1868',
        access: '近鉄 河内松原駅からバス「真福寺」下車、徒歩約5分（駐車場15台）', rental: 'あり：パドル330円・シューズ220円（1日）',
        ease: 2, easeText: '金曜9:30〜11:00・土曜15:00〜16:30。木曜定休',
        hp: 'https://kawachi-tennis.com/', src: 'https://kawachi-tennis.com/pickleball/' },
      { name: '靱テニスセンター（体験会）', area: '大阪市西区', kind: 'lesson', ll: [34.6862, 135.4920],
        fee: '1人1回1,500円（90分）', place: '屋外', court: 'テニスと兼用', tel: '06-6441-6211',
        access: '靱公園内（Osaka Metro 本町駅・阿波座駅が最寄り）', rental: '要確認（募集要項に記載）',
        ease: 1, easeText: '体験会・練習会は月に2〜3回だけ。各回8名、電話かテニスベアで申込',
        hp: 'https://utsubotennis.osaka/', src: 'https://utsubotennis.osaka/event/%e3%80%90%e3%83%94%e3%83%83%e3%82%af%e3%83%ab%e3%83%9c%e3%83%bc%e3%83%ab%e4%bd%93%e9%a8%93%e4%bc%9a%e3%80%91%e3%81%ae%e3%81%94%e6%a1%88%e5%86%85/' },
      { name: 'ティップネス天王寺（体験会）', area: '大阪市阿倍野区', kind: 'lesson', ll: [34.6460, 135.5130],
        fee: '1人1,650円（45分・非会員）／会員550円', place: '屋内', court: 'クラブ内', tel: '06-6626-3531',
        access: '天王寺駅から徒歩1分', rental: '要確認',
        ease: 1, easeText: '毎週木曜14:50〜15:35の1枠だけ。電話予約、会員でなくても参加可',
        hp: 'https://tip.tipness.co.jp/shop_info/SHP019/', src: 'https://tip.tipness.co.jp/shop_info/SHP019/pickleball/' },
      { name: '東淀川スポーツセンター（初心者教室）', area: '大阪市東淀川区', kind: 'lesson', ll: [34.7470, 135.5300],
        fee: '2か月8回 14,400円（1回80分）', place: '屋内', court: '体育館（兼用）', tel: '06-6321-7182',
        access: '阪急・JR 淡路駅が最寄り', rental: '要確認（室内シューズを持参）',
        ease: 1, easeText: '水曜13:30〜14:50のみ。15歳以上、定員20名',
        hp: 'https://information.konamisportsclub.jp/trust/osaka_sportsclub/higashiyodo_sportscenter/', src: 'https://information.konamisportsclub.jp/trust/osaka_sportsclub/higashiyodo_sportscenter/news/?id=14939' },
    ],
  },
};

(() => {
  const EASE = { 3: ['◎', 'とりやすい', 'e3'], 2: ['○', 'ふつう', 'e2'], 1: ['△', '日が限られる', 'e1'] };
  const KIND = { court: '仲間だけで借りる', lesson: 'ひとりで参加OK' };
  // 地図ピンのアイコン：仲間＝2人、ひとり＝1人
  const ICON = {
    court: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="8" r="3.2"/><circle cx="16" cy="8" r="3.2"/><path d="M2.5 19c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5zM10.5 19c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5z"/></svg>',
    lesson: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="3.6"/><path d="M5.5 20c0-3.8 2.9-6.3 6.5-6.3s6.5 2.5 6.5 6.3z"/></svg>'
  };
  const $ = s => document.querySelector(s);
  const listEl = $('#facList'), countEl = $('#facCount');
  let map = null, markers = [];

  const gmap = f => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(f.name.replace(/（.*?）/g, '') + ' ' + f.area);

  function card(f, i) {
    const e = EASE[f.ease];
    return `<article class="fac" data-i="${i}">
      <div class="fac-head">
        <span class="kind k-${f.kind}">${KIND[f.kind]}</span><span class="ease ${e[2]}">${e[0]} ${e[1]}</span>
        <h3>${f.name} <a class="hp" href="${f.hp}" target="_blank" rel="noopener">公式HP</a></h3><p class="area">${f.area}</p>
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
        <a href="${f.src}" target="_blank" rel="noopener">情報元（公式）→</a>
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
        const icon = L.divIcon({ className: 'pin k-' + f.kind, html: `<span>${ICON[f.kind]}</span>`, iconSize: [34, 34], iconAnchor: f.kind === 'lesson' ? [17, 17] : [17, 34], popupAnchor: [0, f.kind === 'lesson' ? -16 : -32] });
        const m = L.marker(f.ll, { icon }).addTo(map).bindPopup(`<span class="pop-kind k-${f.kind}">${KIND[f.kind]}</span><br><b>${f.name}</b><br>${f.fee}<br>取りやすさ：${e[0]} ${e[1]}<br><a href="#fac-${i}" data-jump="${i}">一覧で見る</a>`);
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
