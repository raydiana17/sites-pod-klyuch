(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const wide = () => innerWidth > 900;
  const toast = (t) => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2600); };

  /* меняющееся слово в заголовке */
  const rot = $('#rot'), rs = $$('#rot span'); let ri = 0;
  const fitRot = () => { const pad = parseFloat(getComputedStyle(rot).paddingLeft) * 2; rot.style.width = (rs[ri].scrollWidth + pad) + 'px'; };
  addEventListener('load', fitRot); addEventListener('resize', fitRot); document.fonts && document.fonts.ready.then(fitRot); fitRot();
  setInterval(() => {
    const cur = rs[ri]; ri = (ri + 1) % rs.length; const nx = rs[ri];
    cur.classList.remove('on'); cur.classList.add('out');
    nx.classList.remove('out'); nx.classList.add('on'); fitRot();
    setTimeout(() => cur.classList.remove('out'), 700);
  }, 2200);

  /* глубина: слои первого экрана откликаются на мышь */
  const stage = $('#stage'), layers = $$('#stage [data-depth]');
  let mx = 0, my = 0, tx = 0, ty = 0;
  if (fine && !reduce) {
    addEventListener('mousemove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
    (function loop() {
      tx += (mx - tx) * .07; ty += (my - ty) * .07;
      layers.forEach(l => { const d = +l.dataset.depth; l.style.translate = `${tx * d * 2}px ${ty * d * 2}px`; });
      requestAnimationFrame(loop);
    })();
  }

  /* карточка слота */
  let seats = 2;
  $('#slotBtn').addEventListener('click', e => {
    if (seats > 0) seats--;
    $('#seats').textContent = seats ? '1 место' : 'мест нет';
    $('.f-slot .bar i').style.width = seats ? '92%' : '100%';
    e.target.textContent = 'Ваше';
    toast('Место на 19:30 за вами. Ждём!');
  });

  /* шапка прячется при прокрутке вниз */
  const nav = $('#nav'); let lastY = 0;
  addEventListener('scroll', () => {
    const y = scrollY;
    nav.classList.toggle('hide', innerWidth > 900 && y > lastY && y > 300 && !$('#menu').classList.contains('open'));
    lastY = y;
  }, { passive: true });
  const menu = $('#menu'), burger = $('#burger');
  burger.addEventListener('click', () => { const o = menu.classList.toggle('open'); burger.setAttribute('aria-expanded', o); });
  menu.addEventListener('click', e => { if (e.target.closest('a')) menu.classList.remove('open'); });

  /* появление при прокрутке */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); io.unobserve(e.target);
    e.target.querySelectorAll('.hl').forEach(h => h.classList.add('in'));
    if (e.target.querySelector('#chat')) runChat();
    const n = e.target.querySelector('[data-count]'); if (n) count(n);
  }), { threshold: .18 });
  $$('[data-r]').forEach((el, i) => { el.style.transitionDelay = (i % 3) * 80 + 'ms'; io.observe(el); });

  /* веер карточек */
  const cards = $$('#fan .dcard'); const n = cards.length;
  function fan(active = -1) {
    if (!wide()) { cards.forEach(c => c.style.transform = ''); return; }
    const W = $('#fan').clientWidth, step = Math.min(210, (W - 300) / (n - 1));
    cards.forEach((c, i) => {
      const k = i - (n - 1) / 2;
      let x = k * step, rot = k * 6, y = Math.abs(k) * 22, s = 1, z = 10 - Math.abs(k);
      if (active > -1) {
        const d = i - active;
        if (d === 0) { rot = 0; y = -26; s = 1.06; z = 20; }
        else x += Math.sign(d) * 60;
      }
      c.style.transform = `translateX(${x}px) translateY(${y}px) rotate(${rot}deg) scale(${s})`;
      c.style.zIndex = z;
    });
  }
  cards.forEach((c, i) => { c.addEventListener('mouseenter', () => fan(i)); c.addEventListener('click', () => fan(i)); });
  $('#fan').addEventListener('mouseleave', () => fan());
  addEventListener('resize', () => fan()); fan();

  /* чат с бабблами */
  const wave = $('#wave');
  for (let i = 0; i < 26; i++) { const b = document.createElement('i'); b.style.height = (6 + Math.abs(Math.sin(i * 1.7)) * 18) + 'px'; b.style.animationDelay = (i * 40) + 'ms'; wave.appendChild(b); }
  $('#voice button').addEventListener('click', () => { const v = $('#voice'); v.classList.toggle('play'); setTimeout(() => v.classList.remove('play'), 4000); });
  let chatDone = false;
  function runChat() {
    if (chatDone) return; chatDone = true;
    $$('#chat .bub').forEach((b, i) => setTimeout(() => b.classList.add('on'), 400 + i * 900));
  }

  /* счётчик */
  function count(el) {
    const to = +el.dataset.count, t0 = performance.now();
    (function f(t) { const k = Math.min((t - t0) / 1400, 1); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(t0);
  }

  /* мини-квиз */
  const ans = $('#answer');
  $$('#opts button').forEach(b => b.addEventListener('click', () => {
    $$('#opts button').forEach(x => x.classList.toggle('on', x === b));
    ans.classList.add('swap');
    setTimeout(() => {
      ans.querySelector('img').src = b.dataset.img;
      ans.querySelector('.res').innerHTML = `<b>${b.dataset.t}</b>${b.dataset.d}`;
      ans.classList.remove('swap');
    }, 380);
  }));

  /* плашки можно таскать, линии тянутся к центру */
  const play = $('#play'), svg = $('#lines'), pills = $$('#play .pill');
  function lines() {
    const r = play.getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2;
    svg.innerHTML = pills.map(p => {
      const b = p.getBoundingClientRect(), x = b.left - r.left + b.width / 2, y = b.top - r.top + b.height / 2;
      const mx = (x + cx) / 2 + (y - cy) * .2, my = (y + cy) / 2 - (x - cx) * .2;
      return `<path d="M${x},${y} Q${mx},${my} ${cx},${cy}"/>`;
    }).join('');
  }
  pills.forEach(p => {
    let sx, sy, ox, oy;
    p.addEventListener('pointerdown', e => {
      p.setPointerCapture(e.pointerId); p.classList.add('drag');
      sx = e.clientX; sy = e.clientY; ox = p.offsetLeft; oy = p.offsetTop;
    });
    p.addEventListener('pointermove', e => {
      if (!p.classList.contains('drag')) return;
      const W = play.clientWidth - p.offsetWidth, H = play.clientHeight - p.offsetHeight;
      p.style.left = Math.max(0, Math.min(W, ox + e.clientX - sx)) + 'px';
      p.style.top = Math.max(0, Math.min(H, oy + e.clientY - sy)) + 'px';
      lines();
    });
    const up = () => { p.classList.remove('drag'); lines(); };
    p.addEventListener('pointerup', up); p.addEventListener('pointercancel', up);
  });
  // на телефоне раскладываем плашки столбиком по краям, чтобы не налезали на текст
  function layoutPills() {
    if (wide()) return;
    const H = play.clientHeight, W = play.clientWidth;
    pills.forEach((p, i) => {
      const top = i < 4 ? 16 + i * 58 : H - 16 - (pills.length - i) * 58;
      p.style.top = top + 'px';
      p.style.left = Math.max(8, Math.min(W - p.offsetWidth - 8, (i % 2 ? W - p.offsetWidth - 14 : 14))) + 'px';
    });
  }
  addEventListener('resize', () => { layoutPills(); lines(); });
  addEventListener('load', () => { layoutPills(); lines(); });
  layoutPills(); lines();

  /* переключатель абонементов */
  const knob = $('#knob'), sbtns = $$('#switch button');
  function placeKnob(b) { knob.style.left = b.offsetLeft + 'px'; knob.style.width = b.offsetWidth + 'px'; }
  sbtns.forEach(b => b.addEventListener('click', () => {
    sbtns.forEach(x => x.classList.toggle('on', x === b)); placeKnob(b);
    const m = b.dataset.mode;
    $$('.price .sum').forEach(s => { s.classList.add('flip'); setTimeout(() => { s.textContent = s.dataset[m]; s.classList.remove('flip'); }, 250); });
    $$('.price .per').forEach(s => s.textContent = s.dataset[m]);
  }));
  placeKnob(sbtns[0]); addEventListener('load', () => placeKnob($('#switch .on')));

  /* наклон карточек цен за курсором */
  if (fine && !reduce) $$('[data-tilt]').forEach(c => {
    c.addEventListener('mousemove', e => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      c.style.transform = `rotateY(${x * 12}deg) rotateX(${-y * 12}deg) translateZ(10px)`;
    });
    c.addEventListener('mouseleave', () => c.style.transform = '');
  });

  /* колода отзывов */
  const deck = $('#deck'); let order = $$('#deck .rv'), shown = 0;
  function stack() {
    order.forEach((c, i) => {
      c.style.zIndex = order.length - i;
      c.style.transform = `translate(${i * 14}px, ${i * -14}px) rotate(${i * 3}deg) scale(${1 - i * .04})`;
      c.style.opacity = i > 3 ? 0 : 1;
    });
    $('#cnt').textContent = `${(shown % order.length) + 1} / ${order.length}`;
  }
  function throwTop(dir = 1) {
    const top = order[0];
    top.style.transform = `translate(${dir * 120}%, -10%) rotate(${dir * 24}deg)`;
    top.style.opacity = 0;
    setTimeout(() => { order.push(order.shift()); shown++; stack(); }, 350);
  }
  $('#next').addEventListener('click', () => throwTop(1));
  let dx0 = null, cardEl = null;
  deck.addEventListener('pointerdown', e => { cardEl = order[0]; if (!cardEl.contains(e.target)) return; dx0 = e.clientX; cardEl.style.transition = 'none'; cardEl.setPointerCapture(e.pointerId); });
  deck.addEventListener('pointermove', e => { if (dx0 === null) return; const d = e.clientX - dx0; cardEl.style.transform = `translateX(${d}px) rotate(${d / 18}deg)`; });
  deck.addEventListener('pointerup', e => {
    if (dx0 === null) return; const d = e.clientX - dx0; dx0 = null; cardEl.style.transition = '';
    if (Math.abs(d) > 90) throwTop(Math.sign(d)); else stack();
  });
  stack();

  /* магнитные кнопки */
  if (fine && !reduce) $$('.magnet').forEach(b => {
    b.addEventListener('mousemove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px, ${(e.clientY - r.top - r.height / 2) * .35}px)`; });
    b.addEventListener('mouseleave', () => b.style.transform = '');
  });

  /* курсор */
  const cur = $('#cur');
  if (fine) {
    let cx = innerWidth / 2, cy = innerHeight / 2, px = cx, py = cy;
    addEventListener('mousemove', e => { px = e.clientX; py = e.clientY; });
    (function f() { cx += (px - cx) * .22; cy += (py - cy) * .22; cur.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(f); })();
    document.addEventListener('mouseover', e => {
      const t = e.target;
      cur.classList.remove('big', 'link'); cur.textContent = '';
      if (t.closest('.pill')) { cur.classList.add('big'); cur.textContent = 'тяни'; }
      else if (t.closest('#deck .rv')) { cur.classList.add('big'); cur.textContent = 'смахни'; }
      else if (t.closest('.dcard')) { cur.classList.add('big'); cur.textContent = 'смотри'; }
      else if (t.closest('a,button,input')) cur.classList.add('link');
    });
  }

  /* форма */
  $('#form').addEventListener('submit', e => {
    e.preventDefault();
    toast('Спасибо! Напишем в Telegram в течение 15 минут');
    e.target.reset();
  });
})();
