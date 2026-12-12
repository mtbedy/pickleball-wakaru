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
