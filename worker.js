// Сервер онлайн-записи для Cloudflare: принимает заявку, отправляет её в Telegram клиники, помнит занятое время
// и через бота показывает пациенту статус. Для новой клиники менять не нужно, все настройки — в public/config.js.
//
// Секреты задаются в панели Cloudflare (Settings → Variables and Secrets), не в файлах:
//   TELEGRAM_BOT_TOKEN — токен бота ЭТОЙ клиники (у каждой клиники свой бот)
//   TELEGRAM_CHAT_ID   — номер группы или чата, куда приходят заявки
import QRCode from 'qrcode';
import './public/config.js';
import './public/booking.js';

const CFG = globalThis.BOOKING_CONFIG;
const core = globalThis.BookingCore;

// ---------- Что бот пишет пациенту ----------
const TEXT = {
  ru: {
    hello: 'Здравствуйте, {name}!', request: 'Ваша заявка', service: 'Услуга', price: 'Стоимость', when: 'Дата и время', people: 'Человек', address: 'Адрес',
    discount: 'со скидкой {n}% за онлайн-запись', after: 'Точная стоимость — после осмотра.', agreed: 'по договорённости', from: 'от {p}', tooth: 'за зуб', canal: 'за канал', cavity: 'за полость',
    new: '⏳ Ожидает подтверждения', confirmed: '✅ Подтверждена', cancelled: '❌ Отменена',
    updates: 'Когда клиника подтвердит запись, мы сообщим вам здесь. Чтобы снова увидеть заявку, отправьте /status.',
    yes: '✅ Ваша запись подтверждена! Ждём вас {date} в {time}.', no: '❌ К сожалению, запись на {date} в {time} отменена. Позвоните нам, чтобы выбрать другое время: {phone}.',
    notFound: 'Заявка не найдена. Проверьте код или позвоните нам: {phone}.', none: 'У вас пока нет заявок. Запишитесь на сайте и откройте ссылку на бота после записи.',
    tooMany: 'Слишком много попыток. Попробуйте через час или позвоните нам: {phone}.',
    menu: 'Здравствуйте! Это бот записи «{clinic}».\n\nОтправьте код заявки с сайта (например, {code}), чтобы увидеть её статус.', book: '📅 Записаться', info: 'ℹ️ Услуги и адрес', prices: 'Услуги и цены', hours: 'Часы работы',
    months: 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря', date: '{d} {m}'
  },
  uz: {
    hello: 'Assalomu alaykum, {name}!', request: 'Arizangiz', service: 'Xizmat', price: 'Narxi', when: 'Sana va vaqt', people: 'Kishilar', address: 'Manzil',
    discount: 'onlayn yozilish uchun {n}% chegirma bilan', after: 'Aniq narx ko‘rikdan so‘ng belgilanadi.', agreed: 'kelishuv asosida', from: '{p}dan', tooth: 'bir tish uchun', canal: 'bir kanal uchun', cavity: 'bir kovak uchun',
    new: '⏳ Tasdiqlanishi kutilmoqda', confirmed: '✅ Tasdiqlandi', cancelled: '❌ Bekor qilindi',
    updates: 'Klinika qabulni tasdiqlaganda shu yerda xabar beramiz. Arizani qayta ko‘rish uchun /status yuboring.',
    yes: '✅ Qabulingiz tasdiqlandi! Sizni {date}, soat {time} da kutamiz.', no: '❌ Afsuski, {date}, soat {time} dagi qabul bekor qilindi. Boshqa vaqtni tanlash uchun qo‘ng‘iroq qiling: {phone}.',
    notFound: 'Ariza topilmadi. Kodni tekshiring yoki bizga qo‘ng‘iroq qiling: {phone}.', none: 'Sizda hali arizalar yo‘q. Saytda yoziling va yozilgandan so‘ng bot havolasini oching.',
    tooMany: 'Urinishlar juda ko‘p. Bir soatdan keyin urinib ko‘ring yoki qo‘ng‘iroq qiling: {phone}.',
    menu: 'Assalomu alaykum! Bu «{clinic}» qabulga yozilish boti.\n\nHolatini ko‘rish uchun saytdagi ariza kodini yuboring (masalan, {code}).', book: '📅 Qabulga yozilish', info: 'ℹ️ Xizmatlar va manzil', prices: 'Xizmatlar va narxlar', hours: 'Ish vaqti',
    months: 'yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr', date: '{d}-{m}'
  },
  en: {
    hello: 'Hello, {name}!', request: 'Your request', service: 'Service', price: 'Price', when: 'Date & time', people: 'People', address: 'Address',
    discount: 'including {n}% online discount', after: 'The exact cost is confirmed after an exam.', agreed: 'by agreement', from: 'from {p}', tooth: 'per tooth', canal: 'per canal', cavity: 'per cavity',
    new: '⏳ Awaiting confirmation', confirmed: '✅ Confirmed', cancelled: '❌ Cancelled',
    updates: 'We will let you know here when the clinic confirms your visit. Send /status to see your request again.',
    yes: '✅ Your appointment is confirmed! See you on {date} at {time}.', no: '❌ Unfortunately, your appointment on {date} at {time} was cancelled. Please call us to pick another time: {phone}.',
    notFound: 'Request not found. Please check the code or call us: {phone}.', none: 'You have no requests yet. Book on our website and open the bot link after booking.',
    tooMany: 'Too many attempts. Please try again in an hour or call us: {phone}.',
    menu: 'Hello! This is the booking bot of {clinic}.\n\nSend the request code from the website (e.g. {code}) to see its status.', book: '📅 Book a visit', info: 'ℹ️ Services & address', prices: 'Services & prices', hours: 'Opening hours',
    months: 'January February March April May June July August September October November December', date: '{m} {d}'
  }
};

// ---------- Мелкие помощники ----------
const json = (status, body, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }
});
const clean = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const line = (value, max) => clean(value, max).replace(/\s+/g, ' '); // одна строка: в сообщение нельзя подставить лишние строки
const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (m, key) => (key in vars ? vars[key] : m));
const esc = (value) => String(value ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const words = (lang) => TEXT[lang] || TEXT.ru;
const clinic = (key, lang) => core.text(CFG.clinic[key], lang);
const money = (n, lang) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ${core.text(CFG.currency, lang)}`;
const dateText = (date, lang) => fill(words(lang).date, { d: Number(date.slice(8)), m: words(lang).months.split(' ')[Number(date.slice(5, 7)) - 1] });

// Цена считается на сервере по config.js — браузеру в этом не доверяем
function priceText(service, people, lang) {
  const t = words(lang);
  const p = core.price(service, people);
  if (!p) return t.agreed;
  const sum = p.from ? fill(t.from, { p: money(p.amount, lang) }) : money(p.amount, lang);
  return `${sum}${t[service.unit] ? ` ${t[service.unit]}` : ''}${CFG.discount ? ` (${fill(t.discount, { n: CFG.discount })})` : ''}`;
}

async function sha256(text) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const webhookSecret = async (token) => (await sha256(`webhook:${token}`)).slice(0, 48); // по нему видно, что сообщение пришло от Telegram
const randomToken = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g, '-').replace(/\//g, '_');
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // без похожих символов: O/0, I/1, L
const randomCode = () => `${CFG.codePrefix}-${[...crypto.getRandomValues(new Uint8Array(6))].map((b) => LETTERS[b % LETTERS.length]).join('')}`;
// «st 4k7p2q», «ST4K7P2Q» → «ST-4K7P2Q»
function readCode(text) {
  const s = text.toUpperCase().replace(/[\s-]/g, '');
  const prefix = CFG.codePrefix.toUpperCase();
  return s.startsWith(prefix) && /^[A-Z0-9]{6}$/.test(s.slice(prefix.length)) ? `${CFG.codePrefix}-${s.slice(prefix.length)}` : null;
}

// ---------- База ----------
// Хранится только то, что нужно боту: имя, услуга и время. Телефон, почта и комментарий уходят в Telegram клиники и в базу не попадают.
async function openDb(env) {
  if (!env.DB) return null;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, token_hash TEXT UNIQUE NOT NULL, first_name TEXT, service_id TEXT, people INTEGER,
      date TEXT NOT NULL, time TEXT NOT NULL, lang TEXT, status TEXT NOT NULL DEFAULT 'new', patient_chat INTEGER)`),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS code_attempts (chat_id INTEGER PRIMARY KEY, count INTEGER NOT NULL, started INTEGER NOT NULL)')
  ]);
  return env.DB;
}
async function busyTimes(db, date) {
  if (!db) return [];
  const { results } = await db.prepare("SELECT time FROM bookings WHERE date = ? AND status = 'confirmed' GROUP BY time HAVING COUNT(*) >= ?")
    .bind(date, CFG.patientsPerSlot).all();
  return results.map((r) => r.time);
}

// ---------- Telegram ----------
async function telegram(env, method, body) {
  const base = env.TELEGRAM_API_BASE || 'https://api.telegram.org'; // TELEGRAM_API_BASE — только для локальной проверки
  try {
    const response = await fetch(`${base}/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    const data = await response.json();
    if (!data.ok) console.error(`Telegram ${method}: ${data.description}`);
    return data.ok ? data : null;
  } catch {
    console.error(`Telegram ${method}: нет связи`);
    return null;
  }
}
const button = (action, id) => ({ text: action === 'yes' ? '✅ Подтвердить' : '❌ Отменить', callback_data: `${action}:${id}` });

async function sendMap(env, chat, lang) {
  const place = CFG.clinic.location;
  if (place) await telegram(env, 'sendVenue', { chat_id: chat, latitude: place.lat, longitude: place.lng, title: clinic('name', lang), address: clinic('address', lang) });
}

// Карточка заявки для пациента
async function sendCard(env, chat, b) {
  const t = words(b.lang);
  const service = core.service(b.service_id);
  const price = service && core.price(service, b.people);
  await telegram(env, 'sendMessage', {
    chat_id: chat, parse_mode: 'HTML',
    text: [
      `🦷 <b>${esc(clinic('name', b.lang))}</b>`, fill(t.hello, { name: esc(b.first_name) }), '',
      `<b>${t.request} ${b.code}:</b> ${t[b.status]}`, '',
      service && `<b>${t.service}:</b> ${esc(core.text(service.name, b.lang))}`,
      service && `<b>${t.price}:</b> ${esc(priceText(service, b.people, b.lang))}`,
      price?.from && `<i>${t.after}</i>`,
      `<b>${t.when}:</b> ${dateText(b.date, b.lang)}, ${b.time}`,
      b.people > 1 && `<b>${t.people}:</b> ${b.people}`,
      `<b>${t.address}:</b> ${esc(clinic('address', b.lang))}`, `📞 ${esc(clinic('phone', b.lang))}`,
      b.status === 'new' && `\n${t.updates}`
    ].filter((s) => typeof s === 'string').join('\n')
  });
  await sendMap(env, chat, b.lang);
}

async function sendMenu(env, chat, lang) {
  const t = words(lang);
  const rows = [[{ text: t.info, callback_data: 'info' }]];
  if (CFG.clinic.site) rows.unshift([{ text: t.book, url: CFG.clinic.site }]);
  await telegram(env, 'sendMessage', {
    chat_id: chat, text: fill(t.menu, { clinic: clinic('name', lang), code: `${CFG.codePrefix}-4K7P2Q` }), reply_markup: { inline_keyboard: rows }
  });
}

async function sendInfo(env, chat, lang) {
  const t = words(lang);
  const prices = CFG.services.map((group) => {
    const list = group.items.filter((s) => s.price != null).map((s) => s.price);
    return `• ${esc(core.text(group.title, lang))} — ${list.length ? fill(t.from, { p: money(Math.min(...list), lang) }) : t.agreed}`;
  });
  await telegram(env, 'sendMessage', {
    chat_id: chat, parse_mode: 'HTML',
    text: [`🦷 <b>${esc(clinic('name', lang))}</b>`, '', `<b>${t.prices}:</b>`, ...prices, '',
      `<b>${t.address}:</b> ${esc(clinic('address', lang))}`, `<b>${t.hours}:</b> ${esc(clinic('hours', lang))}`, `📞 ${esc(clinic('phone', lang))}`].join('\n'),
    ...(CFG.clinic.site ? { reply_markup: { inline_keyboard: [[{ text: t.book, url: CFG.clinic.site }]] } } : {})
  });
  await sendMap(env, chat, lang);
}

// ---------- Новая заявка с сайта ----------
async function createBooking(request, env) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return json(503, { error: 'not configured' });
  const raw = await request.text();
  if (raw.length > 10000) return json(413, { error: 'too large' });
  let input;
  try { input = JSON.parse(raw); } catch { return json(400, { error: 'invalid' }); }
  if (!input || typeof input !== 'object') return json(400, { error: 'invalid' });
  if (clean(input.website, 100)) return json(201, { ok: true }); // скрытое поле заполнил спам-бот

  const service = core.service(input.serviceId);
  const people = service?.extraPerson ? Number(input.people) : 1;
  const b = {
    firstName: line(input.firstName, 80), lastName: line(input.lastName, 80), phone: line(input.phone, 40), email: line(input.email, 254),
    notes: clean(input.notes, 1000), date: clean(input.date, 10), time: clean(input.time, 5),
    lang: CFG.languages.includes(input.lang) ? input.lang : CFG.languages[0]
  };
  const digits = b.phone.replace(/\D/g, '').length;
  const F = CFG.fields;
  const valid = service && Number.isInteger(people) && people >= 1 && people <= 10 && b.firstName && digits >= 9 && digits <= 15 &&
    (F.lastName !== true || b.lastName) && (F.email !== true || b.email) && (F.notes !== true || b.notes) &&
    (!b.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) && input.consent === true;
  if (!valid) return json(400, { error: 'invalid' });

  const db = await openDb(env);
  // Время вне расписания, уже прошло или занято
  if (!core.slots(b.date).includes(b.time) || (await busyTimes(db, b.date)).includes(b.time)) return json(409, { error: 'busy' });

  const id = crypto.randomUUID();
  const token = randomToken();
  let code = randomCode();
  if (db) {
    await db.prepare("DELETE FROM bookings WHERE date < date('now', '-6 months')").run(); // старые заявки не храним
    while (await db.prepare('SELECT 1 FROM bookings WHERE code = ?').bind(code).first()) code = randomCode();
    await db.prepare('INSERT INTO bookings (id, code, token_hash, first_name, service_id, people, date, time, lang) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, code, await sha256(token), b.firstName, service.id, people, b.date, b.time, b.lang).run();
  }

  const text = [
    `🆕 Новая заявка: ${clinic('name', 'ru')}`, '',
    `Пациент: ${b.firstName} ${b.lastName}`.trim(), `Телефон: ${b.phone}`, b.email && `Почта: ${b.email}`,
    `\nУслуга: ${core.text(service.name, 'ru')}`, people > 1 && `Человек: ${people}`,
    `Когда: ${dateText(b.date, 'ru')}, ${b.time}`, `Стоимость: ${priceText(service, people, 'ru')}`,
    CFG.languages.length > 1 && `Язык пациента: ${b.lang.toUpperCase()}`,
    b.notes && `\nКомментарий: ${b.notes}`, db && `\nКод заявки: ${code}`
  ].filter((s, i) => s || i === 1).join('\n');
  const sent = await telegram(env, 'sendMessage', {
    chat_id: env.TELEGRAM_CHAT_ID, text, ...(db ? { reply_markup: { inline_keyboard: [[button('yes', id), button('no', id)]] } } : {})
  });
  if (!sent) { // клиника заявку не получила — честно говорим об этом пациенту
    if (db) await db.prepare('DELETE FROM bookings WHERE id = ?').bind(id).run();
    return json(502, { error: 'not delivered' });
  }
  if (!db || !CFG.telegramBot) return json(201, { ok: true });

  const telegramLink = `https://t.me/${CFG.telegramBot}?start=${token}`;
  const qrSvg = await QRCode.toString(telegramLink, { type: 'svg', margin: 1 }).catch(() => null);
  return json(201, { ok: true, telegramLink, code, qrSvg });
}

// ---------- Кнопки ✅ / ❌ в чате клиники ----------
async function handleButton(press, env, db) {
  const chat = press.message?.chat.id;
  const answer = (text, alert = false) => telegram(env, 'answerCallbackQuery', { callback_query_id: press.id, text, show_alert: alert });
  if (press.data === 'info' && chat) { await answer(''); return sendInfo(env, chat, userLang(press.from)); }

  const match = /^(yes|no):([0-9a-f-]{36})$/.exec(press.data || '');
  if (!match || String(chat) !== String(env.TELEGRAM_CHAT_ID)) return answer('Недоступно');
  const [, action, id] = match;
  const find = () => db.prepare('SELECT * FROM bookings WHERE id = ?').bind(id).first();
  const row = await find();
  if (!row) return answer('Заявка не найдена', true);
  const status = action === 'yes' ? 'confirmed' : 'cancelled';
  if (row.status === status) return answer('Уже отмечено'); // второе нажатие: пациента повторно не беспокоим
  if (action === 'yes') {
    // Проверка и запись одной командой: два администратора не подтвердят одно время одновременно
    const result = await db.prepare(`UPDATE bookings SET status = 'confirmed' WHERE id = ?1 AND
      (SELECT COUNT(*) FROM bookings WHERE date = ?2 AND time = ?3 AND status = 'confirmed' AND id <> ?1) < ?4`).bind(id, row.date, row.time, CFG.patientsPerSlot).run();
    if (!result.meta.changes) return answer('Это время уже занято другим пациентом. Отмените заявку и предложите другое время.', true);
  } else {
    await db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").bind(id).run();
  }

  // Пациент открыл бота — сообщаем ему сразу
  const b = await find();
  let informed = false;
  if (b.patient_chat) {
    const t = words(b.lang);
    informed = Boolean(await telegram(env, 'sendMessage', {
      chat_id: b.patient_chat, text: fill(t[action], { date: dateText(b.date, b.lang), time: b.time, phone: clinic('phone', b.lang) })
    }));
    if (informed && action === 'yes') await sendCard(env, b.patient_chat, b);
  }
  const who = line(press.from?.first_name, 60);
  const mark = `${action === 'yes' ? '✅ Подтверждено' : '❌ Отменено'}${who ? ` (${who})` : ''} — ${informed ? 'пациент получил сообщение' : 'пациент не в боте, позвоните ему'}`;
  await telegram(env, 'editMessageText', {
    chat_id: chat, message_id: press.message.message_id,
    text: `${(press.message.text || '').split('\n\nСтатус: ')[0]}\n\nСтатус: ${mark}`,
    reply_markup: { inline_keyboard: [[button(action === 'yes' ? 'no' : 'yes', id)]] }
  });
  return answer(action === 'yes' ? 'Подтверждено, время занято' : 'Отменено, время свободно');
}

// ---------- Сообщения боту ----------
function userLang(user) {
  const code = (user?.language_code || '').slice(0, 2);
  return CFG.languages.includes(code) ? code : CFG.languages[0];
}
async function handleUpdate(update, env) {
  const message = update.message;
  const chat = message?.chat?.id;
  const text = (message?.text || '').trim();
  // Номер чата для настройки TELEGRAM_CHAT_ID: работает и в группе
  if (chat && /^\/id(@\w+)?$/.test(text)) return telegram(env, 'sendMessage', { chat_id: chat, text: `Номер этого чата для TELEGRAM_CHAT_ID:\n${chat}` });

  const db = await openDb(env);
  if (!db) return;
  if (update.callback_query) return handleButton(update.callback_query, env, db);
  if (!chat || message.chat.type !== 'private') return; // в группе клиники бот на обычные сообщения не отвечает

  const lang = userLang(message.from);
  const say = (key) => telegram(env, 'sendMessage', { chat_id: chat, text: fill(words(lang)[key], { phone: clinic('phone', lang) }) });
  const open = async (row) => {
    await db.prepare('UPDATE bookings SET patient_chat = ? WHERE id = ?').bind(chat, row.id).run();
    return sendCard(env, chat, row);
  };

  // Пациент пришёл по личной ссылке или QR-коду
  const start = /^\/start ([\w-]{16,64})$/.exec(text);
  if (start) {
    const row = await db.prepare('SELECT * FROM bookings WHERE token_hash = ?').bind(await sha256(start[1])).first();
    return row ? open(row) : say('notFound');
  }
  // Пациент прислал код заявки. Не больше 10 неверных кодов в час, чтобы чужие заявки нельзя было подобрать
  const code = readCode(text);
  if (code) {
    const tries = await db.prepare('SELECT count, started FROM code_attempts WHERE chat_id = ?').bind(chat).first();
    const fresh = !tries || Date.now() - tries.started > 3600000;
    if (!fresh && tries.count >= 10) return say('tooMany');
    const row = await db.prepare('SELECT * FROM bookings WHERE code = ?').bind(code).first();
    if (row) return open(row);
    await db.prepare('INSERT OR REPLACE INTO code_attempts (chat_id, count, started) VALUES (?, ?, ?)').bind(chat, fresh ? 1 : tries.count + 1, fresh ? Date.now() : tries.started).run();
    return say('notFound');
  }
  if (text === '/status') {
    const { results } = await db.prepare('SELECT * FROM bookings WHERE patient_chat = ? ORDER BY date DESC, time DESC LIMIT 3').bind(chat).all();
    if (!results.length) return say('none');
    for (const row of results) await sendCard(env, chat, row);
    return;
  }
  return sendMenu(env, chat, lang);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    // Разрешаем запросы с сайтов из списка allowedSites
    const cors = origin && CFG.allowedSites.includes(origin)
      ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' } : {};
    const reply = (response) => { for (const [k, v] of Object.entries(cors)) response.headers.set(k, v); return response; };

    if (url.pathname === '/api/appointments') {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (request.method !== 'POST') return json(405, { error: 'method' });
      return reply(await createBooking(request, env).catch((e) => { console.error(e.message); return json(500, { error: 'server' }); }));
    }
    if (url.pathname === '/api/busy') {
      const date = url.searchParams.get('date') || '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json(400, { error: 'date' });
      return reply(json(200, { times: await busyTimes(await openDb(env), date) }));
    }
    // Открыть один раз после публикации: подключает бота к этому сайту
    if (url.pathname === '/api/telegram/setup') {
      if (!env.TELEGRAM_BOT_TOKEN) return json(503, { error: 'Сначала добавь TELEGRAM_BOT_TOKEN' });
      const ok = await telegram(env, 'setWebhook', {
        url: `${url.origin}/api/telegram/webhook`, secret_token: await webhookSecret(env.TELEGRAM_BOT_TOKEN), allowed_updates: ['message', 'callback_query']
      });
      return ok ? json(200, { ok: true, message: 'Бот подключён' }) : json(502, { error: 'Telegram не принял настройку, проверь токен' });
    }
    if (url.pathname === '/api/telegram/webhook') {
      if (request.method !== 'POST' || !env.TELEGRAM_BOT_TOKEN) return json(404, { error: 'not found' });
      if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== await webhookSecret(env.TELEGRAM_BOT_TOKEN)) return json(403, { error: 'forbidden' });
      const update = await request.json().catch(() => null);
      if (update) ctx.waitUntil(handleUpdate(update, env).catch((e) => console.error(e.message)));
      return json(200, { ok: true });
    }
    return env.ASSETS.fetch(request);
  }
};
