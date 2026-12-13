(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const toast = t => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2800); };

  /* фонарик: светлое фото проявляется вокруг курсора */
  const torch = $('#torch'), hero = $('#hero');
  let tx = .62, ty = .3, cx = tx, cy = ty;
  if (fine) hero.addEventListener('mousemove', e => {
    const r = torch.getBoundingClientRect();
    tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height;
  });
  let t0 = performance.now();
  (function loop(t) {
    if (!fine) { const k = (t - t0) / 1000; tx = .5 + Math.sin(k * .7) * .22; ty = .32 + Math.cos(k * .9) * .14; }
    cx += (tx - cx) * .12; cy += (ty - cy) * .12;
    torch.style.setProperty('--x', (cx * 100) + '%'); torch.style.setProperty('--y', (cy * 100) + '%');
    torch.style.setProperty('--r', (fine ? 330 : 210) + 'px');
    if (!reduce) requestAnimationFrame(loop);
  })(t0);

  /* печатная машинка */
  const caseEl = $('#case'), txt = 'Дело № 0147 · Москва · открыто сегодня';
  let i = 0;
  (function type() { caseEl.innerHTML = txt.slice(0, i) + '<span class="caret"></span>'; if (i++ < txt.length) setTimeout(type, reduce ? 0 : 45 + Math.random() * 60); })();

  /* шапка */
  const top = $('#top'); let lastY = 0;
  addEventListener('scroll', () => {
    const y = scrollY; top.classList.toggle('solid', y > 40);
    top.classList.toggle('hide', innerWidth > 900 && y > lastY && y > 400 && !$('#menu').classList.contains('open')); lastY = y;
  }, { passive: true });

  /* переключатель детектив/юрист */
  const sw = $('#switch'), btns = $$('#switch button'), panes = $$('.pane');
  function pick(n) {
    sw.classList.toggle('b', n === 1);
    btns.forEach((b, k) => { b.classList.toggle('on', k === n); b.setAttribute('aria-selected', k === n); });
    panes.forEach((p, k) => { p.hidden = k !== n; p.classList.remove('in'); if (k === n) { void p.offsetWidth; p.classList.add('in'); } });
    $('#form').who.value = n ? 'y' : 'd'; label();
  }
  btns.forEach(b => b.addEventListener('click', () => pick(+b.dataset.i)));
  /* главные кнопки открывают форму поверх страницы */
  const pop = $('#pop'), pf = $('#popForm');
  const plabel = () => { pf.querySelector('.ql').textContent = pf.who.value === 'y' ? 'Что случилось и какая сумма' : 'Кого или что нужно найти'; };
  $$('[data-open]').forEach(a => a.addEventListener('click', e => {
    if (!pop.showModal) return; // старый браузер: просто якорь на форму внизу
    e.preventDefault(); pf.who.value = a.dataset.open; plabel(); pop.showModal();
    setTimeout(() => pf.contact.focus(), 50);
  }));
  $('#popX').addEventListener('click', () => pop.close());
  pop.addEventListener('click', e => { if (e.target === pop) pop.close(); });
  pf.addEventListener('change', plabel);
  pf.addEventListener('submit', e => { e.preventDefault(); if (!pf.reportValidity()) return; pop.close(); toast('Принято. Специалист ответит в течение 15 минут'); pf.reset(); plabel(); });
  /* меню на телефоне */
  const menu = $('#menu'), burger = $('#burger');
  burger.addEventListener('click', () => { const o = menu.classList.toggle('open'); burger.setAttribute('aria-expanded', o); });
  menu.addEventListener('click', e => { if (e.target.closest('a')) { menu.classList.remove('open'); burger.setAttribute('aria-expanded', false); } });

  /* доска: нитки между булавками */
  const board = $('#board'), svg = $('#strings');
  function strings() {
    if (innerWidth <= 900) return;
    const r = board.getBoundingClientRect();
    const pins = $$('#board .pin').map(p => { const b = p.getBoundingClientRect(); return [b.left - r.left + b.width / 2, b.top - r.top + b.height / 2]; });
    let html = '';
    for (let k = 0; k < pins.length - 1; k++) {
      const [x1, y1] = pins[k], [x2, y2] = pins[k + 1];
      const mx = (x1 + x2) / 2, my = Math.max(y1, y2) + 60;
      html += `<path d="M${x1},${y1} Q${mx},${my} ${x2},${y2}"/>`;
    }
    svg.innerHTML = html;
    svg.querySelectorAll('path').forEach(p => p.style.setProperty('--len', p.getTotalLength()));
  }
  addEventListener('load', strings); addEventListener('resize', strings); strings();

  /* лупа над документом: под стеклом гриф снимается */
  const doc = $('#doc'), hid = doc.querySelector('.hidden'), glass = doc.querySelector('.glass');
  hid.innerHTML = doc.querySelector('.layer').innerHTML;
  function lens(x, y) {
    glass.style.left = x + 'px'; glass.style.top = y + 'px';
    hid.style.clipPath = `circle(82px at ${x}px ${y}px)`;
  }
  if (fine) {
    doc.addEventListener('mousemove', e => { const r = doc.getBoundingClientRect(); lens(e.clientX - r.left, e.clientY - r.top); });
    doc.addEventListener('mouseenter', () => doc.classList.add('on'));
    doc.addEventListener('mouseleave', () => { doc.classList.remove('on'); hid.style.clipPath = 'circle(0 at 50% 50%)'; });
  } else {
    // на телефоне лупа сама скользит по строкам
    doc.classList.add('on'); const s = performance.now();
    (function walk(t) { const k = (t - s) / 1000, w = doc.clientWidth, h = doc.clientHeight;
      lens(w * (.5 + Math.sin(k * .8) * .35), h * (.45 + Math.sin(k * .53) * .3)); requestAnimationFrame(walk); })(s);
  }

  /* чек-лист */
  const checks = $$('#checks input');
  checks.forEach(c => c.addEventListener('change', () => {
    const n = checks.filter(x => x.checked).length;
    $('#prog').innerHTML = n === 4 ? '<b>Всё сделано.</b> Теперь позвоните юристу, дальше поможем мы' : `Отмечено: <b>${n} из 4</b>`;
  }));

  /* цифры и появление */
  function count(el) {
    const to = +el.dataset.n, s = el.dataset.s || '', start = performance.now();
    const inner = el.querySelector('i');
    (function f(t) {
      const k = Math.min((t - start) / 1600, 1), v = Math.round(to * (1 - Math.pow(1 - k, 3)));
      const str = v.toLocaleString('ru-RU').replace(/ /g, ' ') + s;
      if (inner) inner.textContent = str; else el.textContent = str;
      if (k < 1) requestAnimationFrame(f);
    })(start);
  }
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); io.unobserve(e.target);
    e.target.querySelectorAll('[data-n]').forEach(count);
    if (e.target === board) strings();
  }), { threshold: .2 });
  $$('[data-r]').forEach(el => io.observe(el)); io.observe(board);

  /* форма */
  const form = $('#form');
  function label() { $('#qlabel').textContent = form.who.value === 'y' ? 'Что случилось и какая сумма' : 'Кого или что нужно найти'; }
  form.addEventListener('change', label);
  form.addEventListener('submit', e => { e.preventDefault(); toast('Принято. Специалист ответит в течение 15 минут'); form.reset(); label(); });
})();
