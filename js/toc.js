// 目次の現在地表示：スクロール中はヘッダーの下に目次バーを固定し、読んでいる章を色付きにする
(() => {
  const links = [...document.querySelectorAll('.toc a')];
  const items = links.map(a => ({
    id: a.getAttribute('href').slice(1),
    num: a.querySelector('small').textContent,
    name: a.textContent.replace(a.querySelector('small').textContent, '').trim(),
  }));
  const sections = items.map(i => document.getElementById(i.id));
  const tocBox = document.querySelector('.toc');
  const last = document.getElementById('next');
  const header = document.querySelector('.site-header');

  const root = document.createElement('div');
  root.className = 'tocnav';
  root.innerHTML = `<nav class="tn-bar" aria-label="目次"><div class="tn-bar-in">${items.map(i =>
    `<a class="tn-chip" href="#${i.id}" data-id="${i.id}"><b>${i.num}</b><span>${i.name}</span></a>`).join('')}</div><i class="tn-prog"></i></nav>`;
  document.body.appendChild(root);
  const bar = root.querySelector('.tn-bar-in');

  // 現在地の判定：画面の上から35%の位置にある章
  let current = null;
  const update = () => {
    document.documentElement.style.setProperty('--hh', header.offsetHeight + 'px');
    const y = innerHeight * .35;
    const show = tocBox.getBoundingClientRect().bottom < 0 && last.getBoundingClientRect().bottom > y;
    root.classList.toggle('show', show);
    document.documentElement.classList.toggle('tn-on', show);
    let idx = -1;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= y) idx = i; });
    // 全体の進み具合（バー下の線）
    const start = sections[0].getBoundingClientRect().top + scrollY;
    const end = last.getBoundingClientRect().bottom + scrollY - innerHeight;
    root.style.setProperty('--p', Math.min(1, Math.max(0, (scrollY - start) / (end - start))));
    if (idx < 0 || current === items[idx].id) return;
    current = items[idx].id;
    root.querySelectorAll('[data-id]').forEach(a => a.classList.toggle('on', a.dataset.id === current));
    // 現在地のチップが見えるよう横スクロール
    const chip = root.querySelector(`.tn-chip[data-id="${current}"]`);
    bar.scrollTo({ left: chip.offsetLeft - bar.clientWidth / 2 + chip.offsetWidth / 2, behavior: 'smooth' });
  };
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
})();
