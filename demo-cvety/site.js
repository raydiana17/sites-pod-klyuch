(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktop = () => innerWidth > 900;
  const $ = s => document.querySelector(s);

  /* шапка: фон после первого экрана, прячется при прокрутке вниз */
  const top = $('#top'); let lastY = 0;

  /* горизонтальная галерея */
  const hs = $('.hs'), track = $('#track'), prog = $('#prog');
  function sizeHs() {
    if (!desktop()) { hs.style.height = ''; track.style.transform = ''; return; }
    const dist = track.scrollWidth - innerWidth;
    hs.style.height = (innerHeight + Math.max(dist, 0)) + 'px';
  }

  /* манифест: слова проявляются при прокрутке */
  const mf = $('#manifest');
  mf.innerHTML = mf.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');
  const words = [...mf.querySelectorAll('.w')];

  const par = [...document.querySelectorAll('[data-par]')];

  function onScroll() {
    const y = scrollY;
    top.classList.toggle('solid', y > 40);
    top.classList.toggle('hide', innerWidth > 900 && y > lastY && y > innerHeight * .8 && !$('#nav').classList.contains('open'));
    lastY = y;

    if (desktop()) {
      const r = hs.getBoundingClientRect();
      const total = hs.offsetHeight - innerHeight;
      const p = Math.min(Math.max(-r.top / total, 0), 1);
      track.style.transform = `translate3d(${-p * (track.scrollWidth - innerWidth)}px,0,0)`;
      prog.style.width = (p * 100) + '%';
    }

    const mr = mf.getBoundingClientRect();
    const mp = Math.min(Math.max((innerHeight * .85 - mr.top) / (mr.height + innerHeight * .35), 0), 1);
    const n = Math.round(mp * words.length);
    words.forEach((w, i) => w.classList.toggle('on', i < n));

    if (!reduce) par.forEach(img => {
      const b = img.parentElement.getBoundingClientRect();
      if (b.bottom < 0 || b.top > innerHeight) return;
      const k = parseFloat(img.dataset.par);
      img.style.transform = `translate3d(0,${(b.top - innerHeight / 2) * -k - b.height * .08}px,0)`;
    });
  }
  let ticking = false;
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); } }, { passive: true });
  addEventListener('resize', () => { sizeHs(); onScroll(); });
  addEventListener('load', () => { sizeHs(); onScroll(); });
  sizeHs(); onScroll();

  /* фото «раскрываются», когда доходят до экрана */
  // следим за родителем: у самого фото clip-path обнуляет видимую площадь
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.querySelectorAll('.reveal').forEach((el, i) => setTimeout(() => el.classList.add('in'), i * 180)); io.unobserve(e.target); } }), { threshold: .15 });
  new Set([...document.querySelectorAll('.reveal')].map(el => el.parentElement)).forEach(el => io.observe(el));

  /* меню на телефоне */
  const nav = $('#nav'), burger = $('#burger');
  burger.addEventListener('click', () => { const o = nav.classList.toggle('open'); burger.setAttribute('aria-expanded', o); });
  nav.addEventListener('click', e => { if (e.target.tagName === 'A') { nav.classList.remove('open'); burger.setAttribute('aria-expanded', false); } });

  /* корзина */
  let count = 0; const cartN = $('#cartN'), toast = $('#toast'); let tt;
  document.querySelectorAll('.add').forEach(b => b.addEventListener('click', () => {
    count++; cartN.textContent = count;
    cartN.classList.add('bump'); setTimeout(() => cartN.classList.remove('bump'), 350);
    b.classList.add('done'); b.textContent = 'Добавлено';
    toast.textContent = `«${b.dataset.name}» в корзине`; toast.classList.add('on');
    clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 2200);
  }));

  /* превью у курсора в списке услуг */
  const peek = $('#peek'), pimg = peek.querySelector('img'), srv = $('#srv');
  let px = 0, py = 0, cx = 0, cy = 0, raf;
  function follow() { cx += (px - cx) * .16; cy += (py - cy) * .16; peek.style.left = cx + 'px'; peek.style.top = cy + 'px'; raf = requestAnimationFrame(follow); }
  srv.querySelectorAll('a').forEach(a => a.addEventListener('mouseenter', () => { pimg.src = a.dataset.img; }));
  srv.addEventListener('mouseenter', e => { cx = px = e.clientX; cy = py = e.clientY; peek.classList.add('on'); cancelAnimationFrame(raf); follow(); });
  srv.addEventListener('mousemove', e => { px = e.clientX; py = e.clientY; });
  srv.addEventListener('mouseleave', () => { peek.classList.remove('on'); cancelAnimationFrame(raf); });

  /* калькулятор подписки */
  const calc = $('#calc'), sum = $('#sum'), per = $('#per');
  const rub = n => n.toLocaleString('ru-RU').replace(/ /g, ' ') + ' ₽';
  const plural = n => n === 1 ? 'доставка' : 'доставки';
  let shown = 6840;
  function upd() {
    const f = +calc.f.value, s = +calc.s.value;
    const disc = f === 4 ? .1 : f === 2 ? .05 : 0;
    const total = Math.round(f * s * (1 - disc) / 10) * 10;
    per.textContent = `${f} ${plural(f)} · ${rub(s)} за букет`;
    sum.nextElementSibling.textContent = disc ? `в месяц, со скидкой ${disc * 100}%` : 'в месяц';
    const from = shown, t0 = performance.now();
    (function tick(t) { const k = Math.min((t - t0) / 500, 1), e = 1 - Math.pow(1 - k, 3);
      sum.textContent = rub(Math.round((from + (total - from) * e) / 10) * 10);
      if (k < 1 && !reduce) requestAnimationFrame(tick); else { sum.textContent = rub(total); shown = total; } })(t0);
  }
  calc.addEventListener('change', upd); upd();
})();
