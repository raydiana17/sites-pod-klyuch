/**
 * Приём заявок с сайта в Google Таблицу (+ уведомления в Telegram и/или на почту).
 *
 * Как подключить — см. README.md, коротко:
 * 1. Таблица → Расширения → Apps Script → вставить этот код → Сохранить.
 * 2. (необязательно) Настройки проекта → Свойства скрипта:
 *      TG_TOKEN   — токен бота от @BotFather
 *      TG_CHAT_ID — ваш chat id (куда слать уведомления)
 *      NOTIFY_EMAIL — почта для уведомлений (можно несколько через запятую)
 * 3. Начать развёртывание → Новое развёртывание → Веб-приложение:
 *      Запуск от имени: Я;  У кого есть доступ: Все.
 * 4. Скопировать URL веб-приложения в SHEET_ENDPOINT в index.html.
 */

const SHEET_NAME = 'Заявки';

// Порядок и подписи колонок. Поля, которых тут нет, добавятся в конец автоматически.
const COLUMNS = {
  sent_at: 'Дата',
  form: 'Форма',
  name: 'Имя',
  contact: 'Контакт',
  niche: 'Сфера',
  message: 'Сообщение',
  type: 'Тип сайта',
  style: 'Стиль',
  has: 'Что есть',
  promo: 'Продвижение',
  when: 'Сроки',
  utm_source: 'utm_source',
  utm_medium: 'utm_medium',
  utm_campaign: 'utm_campaign',
  utm_content: 'utm_content',
  utm_term: 'utm_term',
  yclid: 'yclid',
  rb_clickid: 'rb_clickid',
  page: 'Страница',
  referrer: 'Откуда пришёл'
};

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const data = parse_(e);
    if (data.website) return json_({ ok: true }); // honeypot: бот заполнил скрытое поле

    const sheet = getSheet_();
    const headers = ensureHeaders_(sheet, Object.keys(data));
    const row = headers.map(function (h) {
      const key = keyForHeader_(h);
      let v = data[key] !== undefined ? data[key] : '';
      if (key === 'sent_at' && v) v = new Date(v);
      return v;
    });
    sheet.appendRow(row);

    notifyTelegram_(data);
    notifyEmail_(data);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return json_({ ok: true, info: 'Endpoint работает. Заявки принимаются методом POST.' });
}

/* ---------- helpers ---------- */

function parse_(e) {
  if (e && e.postData && e.postData.contents) {
    try { return JSON.parse(e.postData.contents); } catch (x) { /* не JSON — берём параметры формы */ }
  }
  return (e && e.parameter) || {};
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    const base = Object.keys(COLUMNS).map(function (k) { return COLUMNS[k]; });
    sh.appendRow(base);
    sh.getRange(1, 1, 1, base.length).setFontWeight('bold').setBackground('#ffd21f');
    sh.setFrozenRows(1);
  }
  return sh;
}

function ensureHeaders_(sheet, keys) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].filter(String);
  keys.forEach(function (k) {
    if (k === 'website' || k === 'consent') return;
    const label = COLUMNS[k] || k;
    if (headers.indexOf(label) === -1) {
      headers.push(label);
      sheet.getRange(1, headers.length).setValue(label).setFontWeight('bold');
    }
  });
  return headers;
}

function keyForHeader_(h) {
  for (const k in COLUMNS) if (COLUMNS[k] === h) return k;
  return h;
}

function notifyTelegram_(d) {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('TG_TOKEN');
  const chat = props.getProperty('TG_CHAT_ID');
  if (!token || !chat) return;

  const lines = ['🟡 <b>Новая заявка</b> — ' + esc_(d.form || 'сайт')];
  ['name', 'contact', 'niche', 'message', 'type', 'style', 'has', 'promo', 'when', 'utm_source', 'utm_campaign'].forEach(function (k) {
    if (d[k]) lines.push('<b>' + (COLUMNS[k] || k) + ':</b> ' + esc_(d[k]));
  });
  lines.push('<a href="' + SpreadsheetApp.getActiveSpreadsheet().getUrl() + '">Открыть таблицу</a>');

  UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ chat_id: chat, text: lines.join('\n'), parse_mode: 'HTML', disable_web_page_preview: true }),
    muteHttpExceptions: true
  });
}

function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Запустите вручную один раз из редактора, чтобы проверить таблицу и Telegram. */
function testLead() {
  const fake = { postData: { contents: JSON.stringify({
    sent_at: new Date().toISOString(), form: 'Тест', name: 'Тестовый клиент', contact: '@test', message: 'Проверка связи'
  }) } };
  Logger.log(doPost(fake).getContent());
}

/* ---------- уведомление на почту ---------- */

function notifyEmail_(data) {
  const to = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL');
  if (!to) return; // почта не указана — пропускаем
  try {
    const esc = function (v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    const rows = Object.keys(COLUMNS)
      .filter(function (k) { return data[k]; })
      .map(function (k) {
        return '<tr><td style="padding:4px 14px 4px 0;color:#888">' + COLUMNS[k] +
               '</td><td style="padding:4px 0"><b>' + esc(data[k]) + '</b></td></tr>';
      }).join('');
    const contact = String(data.contact || '');
    MailApp.sendEmail({
      to: to,
      subject: 'Новая заявка с сайта' + (data.name ? ': ' + data.name : ''),
      htmlBody: '<h3 style="margin:0 0 12px">Новая заявка</h3><table>' + rows + '</table>',
      replyTo: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact) ? contact : undefined
    });
  } catch (err) {
    console.error('Email notify failed: ' + err);
  }
}
