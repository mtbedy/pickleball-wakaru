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
