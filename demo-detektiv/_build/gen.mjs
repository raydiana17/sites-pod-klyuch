// Сборка сайта «Ориентир» из файлов content/ в готовые HTML-страницы.
// Запуск: node demo-detektiv/_build/gen.mjs  (без зависимостей)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = (p) => path.join(ROOT, 'content', p);
const read = (p) => JSON.parse(fs.readFileSync(C(p), 'utf8'));

const S = read('settings.json');
const services = read('services.json').items || [];
const articles = fs.readdirSync(C('stati'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ ...JSON.parse(fs.readFileSync(C('stati/' + f), 'utf8')), slug: f.replace(/\.json$/, '') }))
  .sort((a, b) => (b.featured === true) - (a.featured === true) || a.title.localeCompare(b.title, 'ru'));

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tel = (S.phone || '').replace(/[^\d+]/g, '');
const blank = (v, w = '______') => (v && String(v).trim() ? esc(v) : w);

// маленький markdown: заголовки, абзацы, списки, жирный, курсив, ссылки
function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<i>$2</i>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
}
function md(src = '') {
  const out = [];
  let list = null;
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const block of String(src).replace(/\r/g, '').split(/\n{2,}/)) {
    const lines = block.split('\n').filter((l) => l.trim());
    if (!lines.length) continue;
    const h = lines[0].match(/^(#{2,4})\s+(.*)/);
    if (h && lines.length === 1) { close(); out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); continue; }
    if (lines.every((l) => /^\s*[-*]\s+/.test(l))) {
      if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; }
      lines.forEach((l) => out.push(`<li>${inline(l.replace(/^\s*[-*]\s+/, ''))}</li>`));
      continue;
    }
    if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l))) {
      if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; }
      lines.forEach((l) => out.push(`<li>${inline(l.replace(/^\s*\d+[.)]\s+/, ''))}</li>`));
      continue;
    }
    close();
    out.push(`<p>${lines.map(inline).join('<br>')}</p>`);
  }
  close();
  return out.join('\n');
}

const tagCls = (d) => (d === 'Детектив' ? 'tag-det' : 'tag-law');

function page(file, { title, desc, cur, body, cls = '', base = '' }) {
  const nav = [['detektiv.html', 'Детектив', 'det'], ['yurist.html', 'Юрист по мошенничеству', 'law'], ['stati.html', 'Статьи', ''], ['index.html#ask', 'Контакты', '']];
  const links = nav.map(([h, t, c]) => `<a href="${base}${h}" class="${c}"${cur === h ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  const html = `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="noindex, nofollow">
<link rel="stylesheet" href="${base}style.css"></head>
<body class="${cls}">
<header class="top"><div class="wrap">
  <a class="brand" href="${base}index.html"><b>${esc(S.name)}</b><small>${esc(S.tagline)}</small></a>
  <nav class="nav">${links}</nav>
  <a class="tel" href="tel:${tel}">${esc(S.phone)}</a>
</div></header>
${body}
<footer><div class="wrap">
  <span>«${esc(S.name)}» · частная детективная деятельность и юридические услуги</span>
  <span class="ph">Лицензия № ${blank(S.license)} · ИНН ${blank(S.inn)} · <a href="#">Политика конфиденциальности</a></span>
</div></footer>
<script src="${base}site.js"></script>
</body></html>`;
  fs.mkdirSync(path.dirname(path.join(ROOT, file)), { recursive: true });
  fs.writeFileSync(path.join(ROOT, file), html);
}

const FORM = (d1, d2, cls = '') => `<form data-demo novalidate>
  <div class="fields" style="display:grid;gap:18px">
    <label>Как к вам обращаться<input name="name" autocomplete="name"></label>
    <label>Телефон или Telegram<input name="contact" autocomplete="tel"></label>
    <label>Направление<select name="dir"><option>${d1}</option><option>${d2}</option><option>Пока не знаю</option></select></label>
    <label>Коротко о ситуации<textarea name="msg" placeholder="Можно без подробностей — уточним при разговоре"></textarea></label>
    <label class="check"><input type="checkbox" checked> <span>Согласен на обработку персональных данных по <a href="#">политике конфиденциальности</a></span></label>
    <div><button class="btn ${cls}">Отправить</button></div>
  </div>
  <p class="sent">Это прототип — заявка никуда не ушла. На рабочем сайте она сразу придёт в Telegram и на почту.</p>
</form>`;

// ---------- главная ----------
page('index.html', {
  title: `${S.name} — частный детектив и юрист по мошенничеству`,
  desc: 'Частный детектив: поиск людей, проверка лиц и компаний. Юрист для пострадавших от мошенничества: заявления, жалобы, возврат денег.',
  cur: 'index.html',
  body: `<main>
<section class="hero"><div class="wrap">
  <div class="hero-grid">
  <div>
  <h1>Частный детектив и&nbsp;юрист по делам о&nbsp;мошенничестве</h1>
  <p class="lead">Находим людей и проверяем информацию. Помогаем пострадавшим от мошенников составить заявления и добиваться возврата денег. Работаем в рамках закона и не раскрываем, кто к нам обратился.</p>
  </div>
  <div>
  <div class="lens" id="lens" aria-label="Пример: справка по запросу клиента">
    <div class="layer">
      <span class="mono">Справка по запросу · поиск человека</span>
      <p>Искомое лицо: <span class="redact" style="width:150px"></span></p>
      <p>Последний адрес: <span class="redact" style="width:190px"></span></p>
      <p>Место работы: <span class="redact" style="width:120px"></span></p>
      <p>Телефон: <span class="redact" style="width:140px"></span></p>
      <p>Источник: <span class="redact" style="width:170px"></span></p>
    </div>
    <div class="hidden" aria-hidden="true">
      <span class="mono">Справка по запросу · поиск человека</span>
      <p>Искомое лицо: <mark>Иванов С. П., 1987 г. р.</mark></p>
      <p>Последний адрес: <mark>г. Вологда, проверен лично</mark></p>
      <p>Место работы: <mark>логистическая компания</mark></p>
      <p>Телефон: <mark>актуален, передан клиенту</mark></p>
      <p>Источник: <mark>открытые данные + опрос</mark></p>
    </div>
    <div class="glass"></div>
  </div>
  <p class="lens-cap"><span class="cap-mouse">Наведите лупу</span><span class="cap-touch">Лупа ищет сама</span> — данные вымышлены</p>
  </div>
  </div>
  <div class="folders">
    <a class="folder det" href="detektiv.html" data-tab="Раздел I · сыск">
      <h2>Детективные услуги</h2>
      <ul><li>Поиск людей и родственников</li><li>Проверка физических и юридических лиц</li><li>Семейные расследования</li><li>Сбор информации для суда</li></ul>
      <span class="go">Открыть раздел →</span>
    </a>
    <a class="folder law" href="yurist.html" data-tab="Раздел II · право">
      <h2>Юрист для пострадавших от мошенников</h2>
      <ul><li>Разбор ситуации и шансов</li><li>Заявление в полицию и претензия в банк</li><li>Жалобы и ходатайства</li><li>Сопровождение до суда</li></ul>
      <span class="go">Открыть раздел →</span>
    </a>
  </div>
</div></section>

<section class="rule-top"><div class="wrap report-wrap">
  <div>
    <h2>На выходе — документ, а не устный пересказ</h2>
    <p>По каждой проверке вы получаете письменный отчёт: что искали, где нашли и чем это подтверждается. Такой отчёт можно приложить к заявлению в полицию или передать юристу.</p>
  </div>
  <div class="doc" aria-label="Пример отчёта">
    <span class="stamp">КОНФИДЕНЦИАЛЬНО</span>
    <div class="mono">Отчёт № 0412 · проверка контрагента</div>
    <h3>ООО «<span class="redact" style="width:150px"></span>»</h3>
    <dl>
      <dt>Регистрация</dt><dd>2021 г., сменило адрес дважды за год</dd>
      <dt>Директор</dt><dd><span class="redact" style="width:180px"></span>, ещё в 4 компаниях</dd>
      <dt>Суды</dt><dd>7 дел, из них 5 — взыскание долгов с компании</dd>
      <dt>Отзывы</dt><dd>Жалобы на невозврат предоплаты</dd>
    </dl>
    <p class="note">Вывод: предоплату не переводить, работать только по факту поставки.</p>
  </div>
</div></section>

<section class="rule-top" id="ask"><div class="wrap ask">
  <div>
    <h2>Расскажите, что случилось</h2>
    <p>Перезвоним в течение рабочего дня и скажем, сможем ли помочь и сколько это будет стоить. Всё, что вы расскажете, остаётся между нами.</p>
  </div>
  ${FORM('Детектив', 'Юрист по мошенничеству')}
</div></section>
</main>`,
});

// ---------- детектив ----------
const rows = services.map((s) => `      <tr><td>${esc(s.name)}</td><td>${esc(s.result)}</td><td>${esc(s.term)}</td><td${s.price ? '' : ' class="ph"'}>${s.price ? esc(s.price) : 'от ____ ₽'}</td></tr>`).join('\n');
page('detektiv.html', {
  title: `Частный детектив — поиск людей и проверка информации | ${S.name}`,
  desc: 'Поиск людей, проверка физических и юридических лиц, семейные расследования. Работаем по договору, результат — письменный отчёт.',
  cur: 'detektiv.html', cls: 'det',
  body: `<main>
<div class="wrap page-hero">
  <div>
    <p class="crumbs"><a href="index.html">Главная</a> / Детективные услуги</p>
    <h1>Частный детектив: поиск людей и&nbsp;проверка информации</h1>
    <p class="lead">Работаем по закону о частной детективной деятельности. Каждую задачу оформляем договором, результат — письменным отчётом.</p>
  </div>
  <aside><h3>Что нужно для начала</h3><ol><li>Рассказать задачу по телефону или в чате</li><li>Подписать договор — можно удалённо</li><li>Дать то, что уже известно: имя, фото, номер</li></ol></aside>
</div>

<section class="rule-top" style="padding-top:64px"><div class="wrap">
  <h2>Услуги и стоимость</h2>
  <table class="catalog">
    <thead><tr><th>Услуга</th><th>Что вы получите</th><th>Срок</th><th>Стоимость</th></tr></thead>
    <tbody>
${rows}
    </tbody>
  </table>
</div></section>

<section class="rule-top"><div class="wrap">
  <h2>Где проходит граница</h2>
  <p class="lead" style="margin-top:14px">Мы рассказываем об этом заранее, чтобы вы понимали: результат можно будет использовать, и у вас не будет проблем из-за нас.</p>
  <div class="edge">
    <div class="yes"><h3>Делаем</h3><ul><li>Ищем по открытым и законным источникам</li><li>Опрашиваем людей с их согласия</li><li>Наблюдаем в общественных местах</li><li>Проверяем документы и факты</li></ul></div>
    <div class="no"><h3>Не делаем</h3><ul><li>Не прослушиваем телефоны</li><li>Не взламываем почту и соцсети</li><li>Не покупаем данные операторов и банков</li><li>Не скрываем, что работаем по договору</li></ul></div>
  </div>
  <p style="margin-top:32px"><a class="btn red" href="index.html#ask">Обсудить задачу</a></p>
</div></section>
</main>`,
});

// ---------- юрист ----------
page('yurist.html', {
  title: `Юрист для пострадавших от мошенничества | ${S.name}`,
  desc: 'Консультация, заявление в полицию, претензия в банк, жалобы и иски. Помогаем пострадавшим от мошенников добиваться возврата денег.',
  cur: 'yurist.html', cls: 'law',
  body: `<main>
<div class="wrap page-hero">
  <div>
    <p class="crumbs"><a href="index.html">Главная</a> / Юрист по мошенничеству</p>
    <h1>Юрист для пострадавших от&nbsp;мошенничества</h1>
    <p class="lead">Помогаем зафиксировать обман, подать заявление и добиваться возврата денег через полицию, банк и суд. Если шансов мало, скажем об этом сразу.</p>
  </div>
  <aside><h3>Первая консультация</h3><ol><li>Разбираем, что произошло</li><li>Оцениваем шансы вернуть деньги</li><li>Говорим, какие документы нужны</li></ol></aside>
</div>

<section class="rule-top" style="padding-top:64px"><div class="wrap today">
  <div>
    <h2>Если вас обманули сегодня</h2>
    <p>Первые часы решают многое: банк может приостановить перевод, а переписку легко потерять. Отмечайте, что уже сделали.</p>
  </div>
  <ol class="todo">
    <li><label><input type="checkbox"><span>Позвоните в банк и заблокируйте карту<small>Попросите оспорить операцию и запишите номер обращения</small></span></label></li>
    <li><label><input type="checkbox"><span>Сохраните всё, что связано с обманом<small>Скриншоты переписки, номера, ссылки, чеки переводов</small></span></label></li>
    <li><label><input type="checkbox"><span>Не платите тем, кто обещает «вернуть деньги»<small>Чаще всего это вторая волна тех же мошенников</small></span></label></li>
    <li><label><input type="checkbox"><span>Подайте заявление в полицию<small>Поможем составить его так, чтобы дело возбудили</small></span></label></li>
  </ol>
</div></section>

<section class="rule-top"><div class="wrap">
  <h2>Какие документы готовим</h2>
  <div class="papers">
    <div class="paper"><span class="mono">ст. 159 УК РФ</span><h3>Заявление о преступлении</h3><p>С фактами, суммами и доказательствами</p></div>
    <div class="paper"><span class="mono">банк</span><h3>Претензия в банк</h3><p>Об оспаривании операции и возврате средств</p></div>
    <div class="paper"><span class="mono">полиция</span><h3>Ходатайство</h3><p>О признании потерпевшим и проверке доказательств</p></div>
    <div class="paper"><span class="mono">прокуратура</span><h3>Жалоба на бездействие</h3><p>Если заявление не рассматривают</p></div>
    <div class="paper"><span class="mono">суд</span><h3>Иск о взыскании</h3><p>Когда известен получатель денег</p></div>
  </div>
  <div class="honest"><b>Честно</b><p>Мы не обещаем вернуть деньги в 100% случаев — так не бывает. Мы делаем всё, чтобы шанс был максимальным, и не берём дела, где помочь не сможем.</p></div>
  <p style="margin-top:32px"><a class="btn blue" href="index.html#ask">Получить консультацию</a></p>
</div></section>
</main>`,
});

// ---------- статьи: список ----------
const feat = articles.find((a) => a.featured) || articles[0];
const rest = articles.filter((a) => a !== feat);
const outline = feat ? (String(feat.body || '').match(/^##\s+.+$/gm) || []).map((h) => `<li>${inline(h.replace(/^##\s+/, ''))}</li>`).join('') : '';
page('stati.html', {
  title: `Статьи о мошенничестве и частном сыске | ${S.name}`,
  desc: 'Что делать, если вас обманули, как проверить контрагента и найти человека — простым языком.',
  cur: 'stati.html',
  body: `<main>
<div class="wrap" style="padding:56px 0 24px">
  <p class="crumbs"><a href="index.html">Главная</a> / Статьи</p>
  <h1>Статьи</h1>
  <p class="lead" style="margin-top:18px">Разбираем частые ситуации простым языком: что делать, куда обращаться и чего ждать.</p>
</div>
<section style="padding-top:24px"><div class="wrap articles">
  ${feat ? `<article class="feature">
    <span class="mono ${tagCls(feat.direction)}">${esc(feat.direction)} · ${esc(feat.minutes)} минут</span>
    <h2>${esc(feat.title)}</h2>
    <p>${esc(feat.lead)}</p>
    ${outline ? `<ol>${outline}</ol>` : ''}
    <a class="link" href="stati/${feat.slug}.html">Читать статью</a>
  </article>` : ''}
  <ul class="alist">
${rest.map((a) => `    <li><a href="stati/${a.slug}.html"><span class="mono ${tagCls(a.direction)}">${esc(a.direction)}</span><div><h3>${esc(a.title)}</h3></div></a></li>`).join('\n')}
  </ul>
</div></section>
</main>`,
});

// ---------- статьи: страницы ----------
const old = path.join(ROOT, 'stati');
if (fs.existsSync(old)) fs.rmSync(old, { recursive: true });
for (const a of articles) {
  page(`stati/${a.slug}.html`, {
    base: '../',
    title: `${a.title} | ${S.name}`,
    desc: a.lead || a.title,
    cur: 'stati.html',
    cls: a.direction === 'Детектив' ? 'det' : 'law',
    body: `<main class="wrap article">
  <p class="crumbs"><a href="../index.html">Главная</a> / <a href="../stati.html">Статьи</a></p>
  <span class="mono ${tagCls(a.direction)}">${esc(a.direction)} · ${esc(a.minutes)} минут</span>
  <h1>${esc(a.title)}</h1>
  ${a.lead ? `<p class="lead">${esc(a.lead)}</p>` : ''}
  <div class="article-body">
${md(a.body)}
  </div>
  <div class="article-cta"><p>Похожая ситуация? Расскажите о ней — перезвоним и скажем, чем можем помочь.</p><a class="btn ${a.direction === 'Детектив' ? 'red' : 'blue'}" href="../index.html#ask">Обсудить</a></div>
</main>`,
  });
}
console.log(`Готово: ${articles.length} статей, ${services.length} услуг`);
