// ふわっと表示
const io = new IntersectionObserver(entries => entries.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: .15 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

// まとめ画像の拡大表示
const lightbox = document.getElementById('lightbox');
const sheetOpen = document.getElementById('sheetOpen');
sheetOpen.addEventListener('click', () => lightbox.showModal());
sheetOpen.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); lightbox.showModal(); } });
lightbox.addEventListener('click', e => { if (e.target === lightbox) lightbox.close(); });

// トップのサンプルアニメ：見えたらキャラクターが滑り込む（1回だけ）
const heroDemo = document.querySelector('.hero-demo');
if (heroDemo) {
  const hio = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { heroDemo.classList.add('go'); hio.disconnect(); }
  }), { threshold: .4 });
  hio.observe(heroDemo.querySelector('.hd-stage'));
}

// 上部メニューの現在地：まとめ画像より前は「ルール」、まとめ画像、その後は「さあ、はじめよう」
(() => {
  const nav = [...document.querySelectorAll('.gnav a')];
  const sheet = document.getElementById('sheet'), soon = document.getElementById('soon');
  if (!nav.length || !sheet || !soon) return;
  let cur = -1;
  const update = () => {
    const y = innerHeight * .4;
    const i = soon.getBoundingClientRect().top <= y ? 2 : sheet.getBoundingClientRect().top <= y ? 1 : 0;
    if (i === cur) return; cur = i;
    nav.forEach((a, j) => j === i ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'));
  };
  addEventListener('scroll', update, { passive: true }); addEventListener('resize', update); update();
})();
