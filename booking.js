// ===== УНИВЕРСАЛЬНАЯ ОНЛАЙН-ЗАПИСЬ =====
// Настройки клиники — в config.js, дизайны — в designs.js. Они подключаются раньше этого файла.
//   <button data-booking>Записаться</button>             — открывает окно записи
//   <button data-booking="implant">Записаться</button>   — сразу с выбранной услугой (id из config.js)
//   <button data-booking-group="kids">Детям</button>     — описание направления с ценами (id направления из config.js)
//   <div data-booking-inline></div>                      — запись прямо на странице, без окна
//   <div data-booking-inline="start"></div>              — страница, где только запись: начинается с выбора языка

// ---------- Общие правила: ими пользуются и сайт, и сервер (worker.js) ----------
globalThis.BookingCore = (() => {
  const cfg = () => globalThis.BOOKING_CONFIG;
  const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const toTime = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  // День в виде числа: так даты не зависят от часового пояса посетителя
  const dayNumber = (date) => Math.round(Date.parse(`${date}T00:00:00Z`) / 86400000);

  // Который час сейчас в клинике
  let clock;
  function now() {
    clock ||= new Intl.DateTimeFormat('en-GB', {
      timeZone: cfg().timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });
    const parts = Object.fromEntries(clock.formatToParts(new Date()).map((p) => [p.type, p.value]));
    return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
  }

  // Все часы приёма в этот день по расписанию, прошедшие тоже
  function hours(date) {
    const c = cfg();
    const rule = c.schedule[new Date(`${date}T00:00:00Z`).getUTCDay()];
    if (!rule || c.daysOff.includes(date)) return [];
    let list = [];
    if (Array.isArray(rule)) list = rule;
    else {
      const breaks = (rule.breaks || []).map((b) => b.map(minutes));
      for (let m = minutes(rule.from); rule.step > 0 && m + rule.step <= minutes(rule.to); m += rule.step) {
        // Приём не должен заходить на перерыв
        if (!breaks.some(([from, to]) => m < to && m + rule.step > from)) list.push(toTime(m));
      }
    }
    return list;
  }
  // Часы, на которые ещё можно записаться
  function slots(date) {
    const c = cfg();
    const day = dayNumber(date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(day) || new Date(day * 86400000).toISOString().slice(0, 10) !== date) return [];
    const current = now();
    const ahead = day - dayNumber(current.date);
    if (ahead < 0 || ahead > c.maxDaysAhead) return [];
    return hours(date).filter((time) => ahead * 1440 + minutes(time) >= current.minutes + c.minHoursAhead * 60);
  }

  const service = (id) => cfg().services.flatMap((g) => g.items).find((s) => s.id === id) || null;
  const text = (value, lang) => (value && typeof value === 'object' ? value[lang] ?? Object.values(value)[0] : value ?? '');

  // Стоимость: full — обычная, amount — со скидкой
  function price(item, people = 1) {
    if (item.price == null) return null;
    const c = cfg();
    const cut = (sum) => (c.discount ? Math.round(sum * (1 - c.discount / 100) / c.roundTo) * c.roundTo : sum);
    const full = item.price + (item.extraPerson ? (people - 1) * item.extraPerson : 0);
    return { full, amount: cut(full), from: !item.exact }; // from — показывать «от …»: точная сумма после осмотра
  }

  // ---------- То, что владелец меняет в панели: услуги, цены, расписание, контакты ----------
  const OWN = ['discount', 'patientsPerSlot', 'schedule', 'daysOff', 'services'];
  let base = null; // то, что написано в config.js
  const catalog = () => { const c = cfg(); return { clinic: { phone: c.clinic.phone, address: c.clinic.address, hours: c.clinic.hours }, ...Object.fromEntries(OWN.map((k) => [k, c[k]])) }; };
  // Накладывает сохранённые настройки поверх config.js; без них остаётся config.js
  function apply(saved) {
    const c = cfg(); base ||= catalog();
    const next = { ...base, ...(saved || {}) };
    c.clinic = { ...c.clinic, ...base.clinic, ...next.clinic };
    OWN.forEach((k) => { c[k] = next[k]; });
    return catalog();
  }
  // Проверка перед сохранением: одна и та же в демо и на сервере. Лишние поля отбрасываются
  function checkCatalog(input) {
    const fail = (text) => { throw Object.assign(new Error('catalog'), { status: 400, text }); };
    const langs = ['ru', 'uz', 'en'];
    const words = (value, max, label) => {
      const source = typeof value === 'string' ? { ru: value } : value || {};
      const out = Object.fromEntries(langs.map((l) => [l, String(source[l] ?? '').trim().slice(0, max)]).filter(([, v]) => v));
      if (label && !out.ru) fail(`${label}: заполните русский текст.`);
      return out;
    };
    const number = (value, label, from, to) => { if (!Number.isInteger(value) || value < from || value > to) fail(`${label}: введите число от ${from} до ${to}.`); return value; };
    const time = (value) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : fail('Проверьте время в расписании.'));
    const id = (value) => (/^[a-z0-9-]{1,40}$/.test(value) ? value : fail('Неверный код услуги.'));
    if (!input || !Array.isArray(input.services) || !input.services.length || input.services.length > 20) fail('Нужно хотя бы одно направление, но не больше 20.');
    const seen = new Set();
    const services = input.services.map((g) => ({
      id: id(g.id), icon: String(g.icon || 'tooth').slice(0, 20), title: words(g.title, 80, 'Название направления'), about: words(g.about, 400),
      items: (Array.isArray(g.items) ? g.items : []).slice(0, 80).map((s) => {
        const name = words(s.name, 120, 'Название услуги'); if (seen.has(id(s.id))) fail('Код услуги повторяется.'); seen.add(s.id);
        const price = s.price == null ? null : number(s.price, name.ru, 0, 1000000000);
        const out = { id: s.id, name, price };
        if (price != null && s.max) { out.max = number(s.max, name.ru, 0, 1000000000); if (out.max <= price) fail(`${name.ru}: цена «до» должна быть больше цены «от».`); }
        if (['tooth', 'canal', 'cavity'].includes(s.unit)) out.unit = s.unit;
        if (price != null && s.extraPerson) out.extraPerson = number(s.extraPerson, name.ru, 0, 1000000000);
        ['exact', 'priceOnly', 'off'].forEach((k) => { if (s[k]) out[k] = true; });
        return out;
      })
    }));
    if (!services.some((g) => g.items.some((s) => !s.off && !s.priceOnly))) fail('Оставьте хотя бы одну услугу, на которую можно записаться.');
    const schedule = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => {
      const rule = input.schedule?.[d]; if (!rule) return [d, null];
      if (Array.isArray(rule)) return [d, rule.slice(0, 60).map(time)];
      const out = { from: time(rule.from), to: time(rule.to), step: number(rule.step, 'Длина приёма', 10, 480), breaks: (rule.breaks || []).slice(0, 5).map((b) => [time(b[0]), time(b[1])]) };
      if (minutes(out.to) - minutes(out.from) < out.step) fail('Рабочий день короче одного приёма.');
      if (out.breaks.some(([a, z]) => minutes(z) <= minutes(a))) fail('Перерыв должен заканчиваться позже, чем начинается.');
      return [d, out];
    }));
    const phone = String(input.clinic?.phone ?? '').trim().slice(0, 40); if (phone.replace(/\D/g, '').length < 7) fail('Проверьте телефон клиники.');
    return {
      clinic: { phone, address: words(input.clinic.address, 200, 'Адрес'), hours: words(input.clinic.hours, 200) }, services, schedule,
      discount: number(input.discount, 'Скидка', 0, 50), patientsPerSlot: number(input.patientsPerSlot, 'Пациентов на одно время', 1, 20),
      daysOff: [...new Set((Array.isArray(input.daysOff) ? input.daysOff : []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort().slice(0, 100)
    };
  }

  return { apply, checkCatalog, now, hours, slots, service, text, price, dayNumber, minutes };
})();

// ---------- Окно записи (только в браузере) ----------
if (typeof document !== 'undefined') (() => {
  const CFG = globalThis.BOOKING_CONFIG;
  const BASE = (document.currentScript?.src || '').replace(/[^/]*$/, ''); // папка, где лежит booking.js
  const core = globalThis.BookingCore;
  if (!CFG) { console.error('Запись: сначала подключи config.js, потом booking.js'); return; }
  const DESIGNS = globalThis.BookingDesigns || { TEXT: {}, BASE: '', list: {} };
  // Просмотр в панели владельца: заявка не отправляется, как в демо
  const query = new URLSearchParams(location.search);
  const PREVIEW = globalThis.BOOKING_PREVIEW || (query.has('preview') ? { design: query.get('design'), color: Number(query.get('color')) || 0 } : null);
  const DEMO = CFG.apiUrl === 'demo' || Boolean(PREVIEW);
  // Демо-заявки лежат только в этом браузере: так их видно в демо-панели
  const demoList = () => { try { return JSON.parse(localStorage.getItem('zapisDemo')) || []; } catch { return []; } };

  const TEXTS = {
    ru: {
      kicker: 'Запись на приём', heading1: 'Выберите услугу', heading2: 'Выберите время', heading3: 'Расскажите о себе',
      discount: 'Скидка {n}% за онлайн-запись', close: 'Закрыть', back: 'Назад', next: 'Далее', language: 'Язык',
      people: 'Сколько человек?', peopleNote: '1 человек — {base}, каждый следующий +{p}', less: 'Меньше', more: 'Больше',
      prevMonth: 'Предыдущий месяц', nextMonth: 'Следующий месяц', pickDay: 'Выберите день, чтобы увидеть время', timesFor: 'Свободное время на {date}',
      noTimes: 'На этот день свободного времени нет. Выберите другой.', taken: 'занято', loading: 'Проверяем свободное время…',
      busy: 'Это время только что заняли. Выберите, пожалуйста, другое.', at: '{date}, {time}',
      firstName: 'Имя', lastName: 'Фамилия', phone: 'Телефон', email: 'Электронная почта', notes: 'Комментарий', optional: 'необязательно',
      notesHelp: 'Не указывайте здесь историю болезни и другие медицинские данные.',
      consent: 'Я согласен(на) на обработку моих данных клиникой для записи на приём.', privacy: 'Политика конфиденциальности',
      submit: 'Отправить заявку', sending: 'Отправляем…',
      needName: 'Напишите имя', needLastName: 'Напишите фамилию', needPhone: 'Проверьте номер телефона', needEmail: 'Проверьте адрес почты', needNotes: 'Заполните это поле', needConsent: 'Нужно ваше согласие',
      error: 'Не удалось отправить заявку. Попробуйте ещё раз или позвоните: {phone}', off: 'Онлайн-запись пока не включена. Позвоните нам: {phone}',
      done: 'Заявка принята', doneText: 'Клиника свяжется с вами, чтобы подтвердить запись.', demo: 'Это демонстрация: заявка никуда не отправлена.', ok: 'Готово',
      from: 'от {p}', agreed: 'по договорённости', tooth: '/ зуб', canal: '/ канал', cavity: '/ полость', person: '/ чел.',
      months: 'Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь',
      monthsGen: 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря', weekdays: 'Пн Вт Ср Чт Пт Сб Вс', date: '{d} {m}',
      step1: 'Услуга', step2: 'Дата и время', step3: 'Ваши данные', category: 'Выберите направление', which: 'Какая услуга вам нужна?', chooseDate: 'Выбрать дату', total: 'Итого онлайн', yourVisit: 'Ваша запись', headDay: 'Выберите день', waiting: 'Ждёт подтверждения клиники', tgNote: 'Подтверждение придёт в Telegram', tgShort: 'Открыть Telegram', save: 'Сохранить визитку', saveShort: 'Фото', photoHint: 'Если картинка не сохранилась сама, зажмите её пальцем или нажмите правой кнопкой мыши.', cardPrice: 'Стоимость', cardPeople: 'Человек', cardPatient: 'Пациент', cardAddress: 'Адрес', map: 'Открыть на карте', book: 'Записаться', priceList: 'Услуги и цены', priceNote: 'Цены ориентировочные. Точную стоимость врач назовёт после осмотра.', firstNamePh: 'Азиз',
      lastNamePh: 'Каримов', phonePh: '+998 90 123-45-67', emailPh: 'aziz@example.com', notesPh: 'Опишите, что беспокоит, или ваши пожелания.', tgTitle: 'Статус заявки — в Telegram',
      tgText: 'Откройте нашего бота: там стоимость, адрес и время приёма. Когда клиника подтвердит запись, придёт уведомление.', tgOpen: 'Открыть в Telegram', tgCode: 'Код заявки', tgHint: 'Если ссылка не открылась, отправьте код заявки боту {bot}', tgScan: 'или отсканируйте камерой телефона', tgQr: 'QR-код для перехода в Telegram-бот клиники'
    },
    uz: {
      kicker: 'Qabulga yozilish', heading1: 'Xizmatni tanlang', heading2: 'Vaqtni tanlang', heading3: 'O‘zingiz haqingizda',
      discount: 'Onlayn yozilishda {n}% chegirma', close: 'Yopish', back: 'Orqaga', next: 'Davom etish', language: 'Til',
      people: 'Necha kishi?', peopleNote: '1 kishi — {base}, har bir keyingisi +{p}', less: 'Kamroq', more: 'Ko‘proq',
      prevMonth: 'Oldingi oy', nextMonth: 'Keyingi oy', pickDay: 'Vaqtlarni ko‘rish uchun kunni tanlang', timesFor: '{date} uchun bo‘sh vaqtlar',
      noTimes: 'Bu kunda bo‘sh vaqt yo‘q. Boshqa kunni tanlang.', taken: 'band', loading: 'Bo‘sh vaqtlar tekshirilmoqda…',
      busy: 'Bu vaqt hozirgina band qilindi. Iltimos, boshqa vaqtni tanlang.', at: '{date}, soat {time}',
      firstName: 'Ism', lastName: 'Familiya', phone: 'Telefon raqami', email: 'Elektron pochta', notes: 'Izoh', optional: 'ixtiyoriy',
      notesHelp: 'Bu yerda kasallik tarixi va boshqa tibbiy ma’lumotlarni yozmang.',
      consent: 'Qabulga yozilish uchun klinika ma’lumotlarimdan foydalanishiga roziman.', privacy: 'Maxfiylik siyosati',
      submit: 'Ariza yuborish', sending: 'Yuborilmoqda…',
      needName: 'Ismingizni yozing', needLastName: 'Familiyangizni yozing', needPhone: 'Telefon raqamini tekshiring', needEmail: 'Pochta manzilini tekshiring', needNotes: 'Bu maydonni to‘ldiring', needConsent: 'Roziligingiz kerak',
      error: 'Arizani yuborib bo‘lmadi. Qayta urinib ko‘ring yoki qo‘ng‘iroq qiling: {phone}', off: 'Onlayn yozilish hali yoqilmagan. Bizga qo‘ng‘iroq qiling: {phone}',
      done: 'Ariza qabul qilindi', doneText: 'Klinika qabulni tasdiqlash uchun siz bilan bog‘lanadi.', demo: 'Bu namoyish: ariza hech qayerga yuborilmadi.', ok: 'Tayyor',
      from: '{p}dan', agreed: 'kelishuv asosida', tooth: '/ tish', canal: '/ kanal', cavity: '/ kovak', person: '/ kishi',
      months: 'Yanvar Fevral Mart Aprel May Iyun Iyul Avgust Sentabr Oktabr Noyabr Dekabr',
      monthsGen: 'yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr', weekdays: 'Du Se Ch Pa Ju Sh Ya', date: '{d}-{m}',
      step1: 'Xizmat', step2: 'Sana va vaqt', step3: 'Ma’lumotlaringiz', category: 'Yo‘nalishni tanlang', which: 'Sizga qaysi xizmat kerak?', chooseDate: 'Sanani tanlash', total: 'Onlayn jami', yourVisit: 'Sizning qabulingiz', headDay: 'Kunni tanlang', waiting: 'Klinika tasdig‘i kutilmoqda', tgNote: 'Tasdiq Telegram’ga keladi', tgShort: 'Telegram’ni ochish', save: 'Vizitkani saqlash', saveShort: 'Rasm', photoHint: 'Rasm o‘zi saqlanmagan bo‘lsa, uni bosib turing yoki sichqonchaning o‘ng tugmasini bosing.', cardPrice: 'Narxi', cardPeople: 'Kishilar', cardPatient: 'Bemor', cardAddress: 'Manzil', map: 'Xaritada ochish', book: 'Yozilish', priceList: 'Xizmatlar va narxlar', priceNote: 'Narxlar taxminiy. Aniq narxni shifokor ko‘rikdan so‘ng aytadi.', firstNamePh: 'Aziz',
      lastNamePh: 'Karimov', phonePh: '+998 90 123-45-67', emailPh: 'aziz@example.com', notesPh: 'Sizni nima bezovta qilayotganini yoki istaklaringizni yozing.', tgTitle: 'Ariza holati — Telegram’da',
      tgText: 'Botimizni oching: u yerda narx, manzil va qabul vaqti bor. Klinika qabulni tasdiqlaganda xabar keladi.', tgOpen: 'Telegram’da ochish', tgCode: 'Ariza kodi', tgHint: 'Havola ochilmasa, ariza kodini {bot} botiga yuboring', tgScan: 'yoki telefon kamerasi bilan skanerlang', tgQr: 'Klinika Telegram-botiga o‘tish uchun QR-kod'
    },
    en: {
      kicker: 'Book an appointment', heading1: 'Choose a service', heading2: 'Pick a time', heading3: 'Tell us about you',
      discount: '{n}% off when you book online', close: 'Close', back: 'Back', next: 'Continue', language: 'Language',
      people: 'How many people?', peopleNote: '1 person is {base}, each additional +{p}', less: 'Fewer', more: 'More',
      prevMonth: 'Previous month', nextMonth: 'Next month', pickDay: 'Select a day to see times', timesFor: 'Available times for {date}',
      noTimes: 'No times left on this day. Please pick another.', taken: 'taken', loading: 'Checking available times…',
      busy: 'This time was just taken. Please choose another one.', at: '{date} at {time}',
      firstName: 'First name', lastName: 'Last name', phone: 'Phone number', email: 'Email address', notes: 'Comment', optional: 'optional',
      notesHelp: 'Please do not include medical history or other health details here.',
      consent: 'I agree to the clinic using my details to handle this appointment request.', privacy: 'Privacy notice',
      submit: 'Request appointment', sending: 'Sending…',
      needName: 'Enter your first name', needLastName: 'Enter your last name', needPhone: 'Check the phone number', needEmail: 'Check the email address', needNotes: 'Fill in this field', needConsent: 'Your consent is needed',
      error: 'We could not send your request. Please try again or call {phone}', off: 'Online booking is not enabled yet. Please call {phone}',
      done: 'Request received', doneText: 'The clinic will contact you to confirm the appointment.', demo: 'This is a demo: nothing was sent.', ok: 'Done',
      from: 'from {p}', agreed: 'by agreement', tooth: '/ tooth', canal: '/ canal', cavity: '/ cavity', person: '/ person',
      months: 'January February March April May June July August September October November December',
      monthsGen: 'January February March April May June July August September October November December', weekdays: 'Mon Tue Wed Thu Fri Sat Sun', date: '{m} {d}',
      step1: 'Service', step2: 'Date & time', step3: 'Your details', category: 'Select a care category', which: 'What service would you like to book?', chooseDate: 'Choose a date', total: 'Online total', yourVisit: 'Your appointment', headDay: 'Pick a day', waiting: 'Awaiting clinic confirmation', tgNote: 'Confirmation will come in Telegram', tgShort: 'Open Telegram', save: 'Save the card', saveShort: 'Photo', photoHint: 'If the picture was not saved, press and hold it or right-click it.', cardPrice: 'Price', cardPeople: 'People', cardPatient: 'Patient', cardAddress: 'Address', map: 'Open in maps', book: 'Book a visit', priceList: 'Services and prices', priceNote: 'Prices are approximate. The dentist confirms the exact cost after an exam.', firstNamePh: 'Aziz',
      lastNamePh: 'Karimov', phonePh: '+998 90 123-45-67', emailPh: 'aziz@example.com', notesPh: 'Tell us about any concerns or wishes.', tgTitle: 'Track your request in Telegram',
      tgText: 'Open our bot to see the price, address and time. You will get a message when the clinic confirms your visit.', tgOpen: 'Open in Telegram', tgCode: 'Request code', tgHint: 'If the link didn’t open, send the request code to {bot}', tgScan: 'or scan with your phone camera', tgQr: 'QR code to open the clinic bot on Telegram'
    }
  };

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

  const CHECK = icon('M5 12.5 10 17.5 19 7');
  const NEXT = icon('m10 6 6 6-6 6');
  // Значки направлений: в config.js указывается имя, например icon: 'tooth'
  const ICONS = {
    tooth: 'M7.5 3.5C4.7 3.5 3 6 3.5 9.5c.3 2.2 1.5 4.3 2.2 6.5.5 1.7 1 4.5 2.3 4.5 1.6 0 1.5-6.2 4-6.2s2.4 6.2 4 6.2c1.3 0 1.8-2.8 2.3-4.5.7-2.2 1.9-4.3 2.2-6.5.5-3.5-1.2-6-4-6-1.7 0-3.1 1-4.5 1s-2.8-1-4.5-1z',
    chat: 'M4 5.5h16v11h-9L6.5 20v-3.5H4zM8 9.5h8M8 12.5h5',
    sparkle: 'M11 4c.8 4.6 2.4 6.2 7 7-4.6.8-6.2 2.4-7 7-.8-4.6-2.4-6.2-7-7 4.6-.8 6.2-2.4 7-7zM19 3v4M17 5h4',
    implant: 'M8 3.5h8v4.5H8zM9 8h6v3H9zM9 14.5l6-1.5M9.5 18l5-1.5M10 11v8l2 2 2-2v-8',
    root: 'M7.5 3.5C4.7 3.5 3 6 3.5 9.5c.3 2.2 1.5 4.3 2.2 6.5.5 1.7 1 4.5 2.3 4.5 1.6 0 1.5-6.2 4-6.2s2.4 6.2 4 6.2c1.3 0 1.8-2.8 2.3-4.5.7-2.2 1.9-4.3 2.2-6.5.5-3.5-1.2-6-4-6-1.7 0-3.1 1-4.5 1s-2.8-1-4.5-1zM8 9.5v5.5M16 9.5v5.5',
    cross: 'M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z',
    crown: 'M4 8l4 3.5L12 5l4 6.5L20 8l-2 10H6z',
    braces: 'M2.5 12h19M4.5 8.5h4v7h-4zM10 8.5h4v7h-4zM15.5 8.5h4v7h-4z',
    smile: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM8 13.5c1.8 3.3 6.2 3.3 8 0M9 9.5v.01M15 9.5v.01'
  };

  // Яркость цвета: по ней выбираем читаемый цвет текста
  function brightness(color) {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
    return .2126 * r + .7152 * g + .0722 * b;
  }
  const textOn = (color) => (brightness(color) < .2 ? '#fff' : '#000'); // белый или чёрный текст на кнопке
  // Цветной текст (цены, скидка): если акцент слишком светлый, затемняем его, пока не станет читаться
  function readable(accent, dark) {
    for (let share = 100; share > 0; share -= 10) {
      const color = `color-mix(in srgb, ${accent} ${share}%, ${dark})`;
      if (brightness(color) < .16) return color;
    }
    return dark;
  }

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; margin: 0; }
    button, input, textarea { font: inherit; color: inherit; letter-spacing: 0; }
    button { cursor: pointer; }
    button:disabled { cursor: default; }
    svg { width: 20px; height: 20px; display: block; flex: none; }
    :focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
    h2:focus-visible { outline: none; } /* заголовок получает фокус сам, рамка ему не нужна */

    /* Окно */
    dialog { width: min(780px, calc(100vw - 24px)); max-width: none; max-height: calc(100dvh - 24px); margin: auto; padding: 0; border: 0;
      border-radius: calc(var(--r) * 1.6); overflow: hidden; background: var(--bg); box-shadow: 0 40px 90px -20px var(--shade); }
    dialog[open] { display: flex; }
    dialog::backdrop { background: var(--shade); backdrop-filter: blur(4px); }
    .panel { display: flex; flex-direction: column; flex: 1; min-width: 0; background: var(--bg); color: var(--dark); font: 400 16px/1.5 var(--text); container-type: inline-size; -webkit-font-smoothing: antialiased; }
    .inline .panel { border: 1px solid var(--line); border-radius: calc(var(--r) * 1.6); overflow: clip; } /* clip, а не hidden: иначе кнопки внизу не прилипают к краю экрана */

    .start .panel { box-shadow: 0 30px 70px -30px var(--shade); }

    /* Шапка */
    header { display: grid; grid-template-columns: 1fr auto; column-gap: 16px; padding: 28px 32px 0; }
    .kicker { align-self: center; color: var(--soft-text); font: 600 13px/1.4 var(--text); letter-spacing: 1px; text-transform: uppercase; }
    h2 { grid-column: 1; margin-top: 4px; font: 400 40px/1.1 var(--title); outline: none; text-wrap: balance; }
    .discount { grid-column: 1; margin-top: 8px; color: var(--accent-text); font-weight: 600; font-size: 14px; }
    .tools { grid-column: 2; grid-row: 1 / span 2; align-self: start; display: flex; align-items: center; gap: 10px; }
    .langs { display: flex; padding: 3px; border-radius: var(--pill); background: var(--tint); }
    .langs button { min-width: 38px; height: 38px; padding: 0 9px; border: 0; border-radius: var(--pill); background: none; font: 600 13px var(--text); color: var(--soft-text); }
    .langs button[aria-pressed=true] { background: #fff; color: var(--dark); }
    .round { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 1px solid var(--line); border-radius: 50%; background: #fff; transition: background-color .25s, transform .3s; }
    .round:hover { background: var(--tint); transform: rotate(90deg); }

    /* Шаги 1–2–3 */
    ol { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 22px 32px 0; padding: 0 0 18px; list-style: none; border-bottom: 1px solid var(--line); }
    li { display: flex; align-items: center; gap: 10px; color: var(--soft-text); font-weight: 600; font-size: 14px; }
    li + li::before { content: ""; flex: 0 1 40px; height: 1px; background: var(--line); }
    li i { display: grid; place-items: center; flex: none; width: 34px; height: 34px; border-radius: 50%; background: var(--tint); font: 700 14px/1 var(--text); transition: background-color .3s; }
    li i svg { width: 16px; height: 16px; stroke-width: 3; }
    li.on i { background: var(--dark); color: var(--on-dark); }

    .body { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 22px 32px 0; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
    .inline .body { overflow: visible; }
    .label { margin: 4px 0 12px; color: var(--soft-text); font: 700 15px/1.35 var(--text); }

    /* Услуги */
    .cats { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 24px; }
    .cats button { min-height: 44px; padding: 0 18px; border: 1px solid var(--line); border-radius: var(--pill); background: #fff; font: 600 14px var(--text); transition: border-color .2s, background-color .2s; }
    .cats button:hover { border-color: var(--off); }
    .cats button[aria-pressed=true] { border-color: var(--dark); background: var(--dark); color: var(--on-dark); }
    .items { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .item { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 78px; padding: 12px 16px 12px 20px; border: 1px solid var(--line); border-radius: var(--r);
      background: #fff; text-align: start; transition: border-color .25s, box-shadow .25s; }
    .item:hover { border-color: var(--accent); }
    .item[aria-checked=true] { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
    .item span { display: grid; gap: 5px; min-width: 0; font-weight: 700; line-height: 1.3; }
    .item small { color: var(--accent-text); font-size: 14px; }
    .dot { display: grid; place-items: center; flex: none; width: 28px; height: 28px; border: 1px solid var(--off); border-radius: 50%; }
    .dot svg { width: 16px; height: 16px; stroke-width: 3; transform: scale(0); transition: transform .15s; }
    [aria-checked=true] .dot { border-color: var(--accent); background: var(--accent); color: var(--on-accent); }
    [aria-checked=true] .dot svg { transform: none; }

    /* Телефон: крупные строки, нажатие сразу ведёт дальше */
    .rows { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
    .row { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 76px; padding: 14px 14px 14px 16px; border: 1px solid var(--line); border-radius: var(--r); background: #fff; text-align: start; transition: transform .15s, border-color .2s; }
    .row:active { transform: scale(.98); border-color: var(--accent); } .row.chosen { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
    .row i { display: grid; place-items: center; flex: none; width: 48px; height: 48px; border-radius: 50%; background: var(--tint); } .row i svg { width: 24px; height: 24px; stroke-width: 1.6; }
    .row span { flex: 1; min-width: 0; font-weight: 700; font-size: 17px; line-height: 1.3; } .row > svg { color: var(--off); }
    .row small { display: block; margin-top: 3px; overflow: hidden; color: var(--soft-text); font-size: 14px; font-weight: 400; text-overflow: ellipsis; white-space: nowrap; } .row small.price { color: var(--accent-text); font-weight: 700; white-space: normal; }

    .rows.two { grid-template-columns: repeat(2, minmax(0, 1fr)); } .rows:last-child { margin-bottom: 28px; }
    .row i:not(:has(svg)) { font: 700 14px var(--text); } @media (hover: hover) { .row:hover { border-color: var(--accent); } }

    /* Описание направления и цены */
    .about { display: grid; grid-template-columns: minmax(0, .8fr) minmax(0, 1.2fr); gap: 28px; }
    .about > div:first-child i { display: grid; place-items: center; width: 72px; height: 72px; margin-bottom: 16px; border-radius: 50%; background: var(--tint); } .about > div:first-child i svg { width: 34px; height: 34px; stroke-width: 1.5; }
    .about > div:first-child p { font-size: 17px; }
    .prices { padding: 18px 20px; border: 1px solid var(--line); border-radius: var(--r); background: #fff; } .prices h3 { font: 400 22px/1.2 var(--title); }
    ul { margin: 8px 0 12px; padding: 0; list-style: none; } ul li { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 16px; padding: 10px 0; border-bottom: 1px solid var(--line); color: var(--dark); font-weight: 400; font-size: 15px; line-height: 1.35; }
    ul li + li::before { content: none; } ul li span { flex: 1 1 150px; } ul li b { color: var(--accent-text); font-size: 14px; } .prices > p { color: var(--soft-text); font-size: 14px; }

    .people { display: grid; grid-template-columns: 1fr auto auto; align-items: center; gap: 20px; margin-top: 14px; padding: 16px 20px; border-radius: calc(var(--r) * .9); background: var(--tint); }
    .people p { color: var(--soft-text); font-size: 14px; line-height: 1.4; margin-top: 2px; }
    .count { display: flex; align-items: center; gap: 12px; }
    .count output { min-width: 22px; text-align: center; font-size: 20px; font-weight: 700; }
    .count button { width: 44px; height: 44px; padding: 0; border: 1px solid var(--line); border-radius: 50%; background: #fff; font: 700 18px var(--text); }
    .count button:last-child { background: var(--dark); border-color: var(--dark); color: var(--on-dark); }
    .count button:disabled { opacity: .4; }
    .sum { display: grid; justify-items: end; gap: 2px; }
    .sum span { color: var(--soft-text); font: 700 11px var(--text); letter-spacing: 1px; text-transform: uppercase; }
    .sum b { font: 400 24px/1.2 var(--title); white-space: nowrap; font-variant-numeric: lining-nums; }

    /* Кнопки внизу всегда на виду */
    .actions { position: sticky; bottom: 0; z-index: 2; display: grid; grid-template-columns: 1fr 1.4fr; gap: 12px; margin: 8px -32px 0; padding: 20px 32px 28px; background: linear-gradient(to bottom, transparent, var(--bg) 18px); }
    .actions.one { grid-template-columns: 1fr; }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 54px; padding: 0 26px; border: 1px solid transparent; border-radius: var(--pill); background: var(--btn); color: var(--on-btn);
      font: 600 15px/1.2 var(--text); text-decoration: none; transition: transform .25s, filter .25s, opacity .25s; }
    .btn:disabled { opacity: .45; }
    .btn.plain { border-color: var(--line); background: #fff; color: var(--dark); }
    @media (hover: hover) { .btn:hover:not(:disabled) { transform: translateY(-2px); filter: brightness(1.08); } .btn.plain:hover:not(:disabled) { filter: none; border-color: var(--off); } }

    /* Дата и время */
    .when { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); gap: 24px; }
    .cal { align-self: start; width: 100%; padding: 20px 22px; border: 1px solid var(--line); border-radius: var(--r); background: #fff; }
    .month { display: flex; align-items: center; gap: 2px; margin-bottom: 14px; }
    .month h3 { flex: 1; font: 400 26px/1.1 var(--title); font-variant-numeric: lining-nums; }
    .month button { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--soft-text); }
    .month button:hover:not(:disabled) { background: var(--tint); } .month button:disabled { opacity: .3; }
    .grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); justify-items: center; row-gap: 4px; }
    .grid span { padding-bottom: 6px; color: var(--soft-text); font-size: 12px; font-weight: 700; }
    .grid button { width: 100%; max-width: 42px; aspect-ratio: 1; padding: 0; border: 0; border-radius: 50%; background: none; font: 600 15px var(--text); font-variant-numeric: tabular-nums; transition: background-color .2s; }
    .grid button:hover:not(:disabled) { background: var(--tint); }
    .grid button:disabled { color: var(--off); font-weight: 400; }
    .times { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .times button { min-height: 52px; padding: 0; border: 1px solid var(--line); border-radius: calc(var(--r) * .75); background: #fff; font: 700 15px var(--text); font-variant-numeric: tabular-nums; transition: border-color .25s; }
    .times button:hover:not(:disabled) { border-color: var(--dark); }
    .times button:disabled { background: none; color: var(--off); font-weight: 400; text-decoration: line-through; }
    .grid button[aria-pressed=true], .times button[aria-pressed=true] { border-color: var(--dark); background: var(--dark); color: var(--on-dark); }
    .hint { color: var(--soft-text); font-size: 15px; } .hint + .times { margin-top: 12px; }

    /* Данные пациента */
    .summary { margin-bottom: 18px; padding: 16px 20px; border-radius: calc(var(--r) * .9); background: var(--tint); }
    .cap { color: var(--soft-text); font: 700 12px/1.4 var(--text); letter-spacing: 1.1px; text-transform: uppercase; }
    .summary strong { display: block; margin: 4px 0 2px; font-size: 19px; line-height: 1.3; } .summary em { color: var(--accent-text); font-style: normal; font-weight: 600; }
    .fields { display: grid; grid-template-columns: 1fr 1fr; gap: 16px 18px; } .wide { grid-column: 1 / -1; }
    .field { display: block; color: var(--soft-text); font: 700 13px/1.4 var(--text); letter-spacing: .4px; text-transform: uppercase; }
    .field small, .err { font-size: 14px; font-weight: 400; letter-spacing: 0; text-transform: none; }
    .field input, textarea { display: block; width: 100%; min-height: 52px; margin-top: 8px; padding: 12px 16px; border: 1px solid var(--line); border-radius: calc(var(--r) * .7); background: #fff; color: var(--dark);
      font: 400 16px/1.4 var(--text); transition: border-color .2s, box-shadow .2s; }
    textarea { min-height: 90px; margin-bottom: 6px; resize: vertical; }
    ::placeholder { color: var(--soft-text); opacity: .75; }
    .field input:focus, textarea:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 25%, transparent); }
    .field [aria-invalid=true] { border-color: #b3261e; } .err { display: block; margin-top: 6px; color: #b3261e; } .err:empty { display: none; }
    .consent { display: flex; gap: 12px; color: var(--soft-text); font-size: 14px; cursor: pointer; } .consent input { flex: none; width: 22px; height: 22px; margin: 0; accent-color: var(--dark); } .consent a { color: var(--accent-text); }
    .trap { position: absolute; left: -9999px; }
    .alert { margin-top: 16px; padding: 12px 16px; border-radius: calc(var(--r) * .7); background: #fdeceb; color: #8c1d18; font-size: 15px; } .alert:empty { display: none; } .alert.first { margin: 0 0 16px; }

    /* Заявка принята */
    .done { display: grid; justify-items: center; padding: 4px 0 24px; text-align: center; }
    .done-top { display: flex; align-items: center; gap: 14px; } .done-top i { display: grid; place-items: center; flex: none; width: 52px; height: 52px; border-radius: 50%; background: var(--tint); } .done-top i svg { width: 26px; height: 26px; }
    .done h2 { margin: 0; font-size: 36px; } .done > p { max-width: 46ch; margin-top: 10px; color: var(--soft-text); }
    .btn.blue { background: #1a7fb5; color: #fff; } .phone-only { display: none !important; }
    .code { padding: 3px 9px; border-radius: 8px; background: var(--tint); font: 700 16px/1.4 ui-monospace, Consolas, monospace; letter-spacing: 1px; user-select: all; }
    .link { min-height: 44px; margin-top: 4px; padding: 0 20px; border: 0; background: none; color: var(--soft-text); font: 600 15px var(--text); text-decoration: underline; text-underline-offset: 3px; }
    /* Готовая картинка поверх формы */
    .photo { position: fixed; inset: 0; z-index: 5; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 20px; background: var(--bg); text-align: center; }
    .photo img { max-width: 100%; max-height: calc(100% - 150px); border-radius: 16px; box-shadow: 0 18px 50px -20px var(--shade); } .photo p { max-width: 40ch; color: var(--soft-text); font-size: 15px; }
    .finish { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); align-items: start; gap: 16px; width: 100%; margin-top: 20px; text-align: start; } .finish.alone { grid-template-columns: minmax(0, 440px); justify-content: center; }
    .ticket { overflow: hidden; border: 1px solid var(--line); border-radius: calc(var(--r) * 1.1); background: #fff; box-shadow: 0 18px 40px -24px var(--shade); }
    .ticket .brand { display: flex; align-items: center; gap: 12px; padding: 16px 20px; background: var(--dark); color: var(--on-dark); font-size: 17px; line-height: 1.3; } .brand i { flex: none; } .brand i svg { width: 28px; height: 28px; stroke-width: 1.5; }
    .when-big { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 16px; padding: 18px 20px 0; font: 400 24px/1.25 var(--title); } .when-big b { font: 700 30px/1.2 var(--text); }
    .what { padding: 6px 20px 0; font-size: 17px; font-weight: 600; line-height: 1.35; }
    .badge { display: inline-block; margin: 12px 20px 0; padding: 5px 12px; border-radius: 999px; background: #fdf0d5; color: #6d4a00; font-size: 14px; font-weight: 600; line-height: 1.4; }
    /* Линия отрыва, как на талоне */
    dl { position: relative; margin: 18px 0 0; padding: 8px 20px 14px; border-top: 2px dashed var(--line); } dl::before, dl::after { content: ""; position: absolute; top: -10px; width: 18px; height: 18px; border: 1px solid var(--line); border-radius: 50%; background: var(--bg); } dl::before { left: -10px; } dl::after { right: -10px; }
    dl div { display: grid; grid-template-columns: 92px minmax(0, 1fr); gap: 12px; padding: 7px 0; font-size: 15px; line-height: 1.45; } dt { color: var(--soft-text); } dd { margin: 0; overflow-wrap: anywhere; } dd a { color: var(--accent-text); font-weight: 600; } dd a[target] { display: block; }

    .tg { display: grid; gap: 10px; padding: 20px; border-radius: calc(var(--r) * 1.1); background: #e6f1f8; text-align: start; }
    .tg h3 { font: 400 25px/1.15 var(--title); } .tg p { color: var(--soft-text); font-size: 14px; }
    .tg .btn { padding-inline: 14px; min-height: 50px; }
    .qr { justify-self: center; width: 140px; color: var(--soft-text); font-size: 13px; line-height: 1.35; text-align: center; } .qr img { display: block; width: 140px; height: 140px; margin-bottom: 8px; padding: 8px; border-radius: 14px; background: #fff; }

    /* Телефон */
    dialog.sheet { width: min(460px, calc(100vw - 24px)); }
    @container (max-width: 600px) {
      header { padding: 16px 16px 0; } .kicker { font-size: 12px; letter-spacing: .4px; } h2 { grid-column: 1 / -1; font-size: 32px; } .discount { grid-column: 1 / -1; margin-top: 6px; } .tools { grid-row: 1; }
      ol { gap: 6px; margin: 14px 16px 0; padding: 0; border: 0; } li { display: block; font-size: 0; } li + li::before { display: none; }
      li i { width: 100%; height: 4px; border-radius: 4px; font-size: 0; background: var(--line); } li i svg { display: none; }
      .body { padding: 18px 16px 0; }
      .cats { flex-wrap: nowrap; overflow-x: auto; margin-inline: -16px; padding-inline: 16px; scrollbar-width: none; } .cats::-webkit-scrollbar { display: none; } .cats button { flex: none; }
      .items, .when, .fields, .rows.two, .about { grid-template-columns: minmax(0, 1fr); } .about { gap: 18px; } .about > div:first-child { display: flex; gap: 14px; align-items: center; } .about > div:first-child i { flex: none; width: 56px; height: 56px; margin: 0; } .about > div:first-child i svg { width: 27px; height: 27px; } .about > div:first-child p { font-size: 16px; line-height: 1.45; } .prices { padding: 16px; } .items { gap: 8px; } .item { min-height: 68px; padding: 12px 14px 12px 16px; } .when { gap: 18px; }
      .people { grid-template-columns: 1fr auto; gap: 14px; } .sum { grid-column: 1 / -1; display: flex; justify-content: space-between; align-items: center; }
      .cal { padding: 16px 12px; } .grid { row-gap: clamp(4px, 1.4dvh, 14px); } .grid button { max-width: 60px; font-size: 17px; } .month h3 { padding-inline-start: 6px; } .times { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; } .times button { min-height: 60px; font-size: 17px; }
      dialog .body { display: flex; flex-direction: column; } dialog .body > * { flex: none; } dialog .body > .actions { margin-top: auto; } /* кнопки у нижнего края, под большим пальцем */
      .actions { margin-inline: -16px; padding: 20px 16px calc(14px + env(safe-area-inset-bottom)); } .actions .btn { padding-inline: 14px; }
      .phone-only { display: revert !important; } .btn.phone-only { display: inline-flex !important; } .wide-only { display: none; }
      .done { justify-items: stretch; padding-bottom: 12px; } .done-top { gap: 12px; } .done-top i { width: 44px; height: 44px; } .done h2 { font-size: 27px; } .done > p { margin-top: 8px; text-align: start; } .done > .small { font-size: 14px; } .link { justify-self: center; }
      .finish, .finish.alone { grid-template-columns: minmax(0, 1fr); margin-top: 14px; } .tg { display: none; }
      .bar { grid-template-columns: 1fr auto; gap: 10px; padding-top: 14px; border-top: 1px solid var(--line); background: #fff; box-shadow: 0 -14px 30px -20px var(--shade); } .bar p { grid-column: 1 / -1; font-weight: 600; } .bar .btn { padding-inline: 18px; }
    }
    @media (max-width: 640px) {
      /* Страница, где только форма: на телефоне — на весь экран, кнопки внизу */
      .start .panel { min-height: calc(100dvh - var(--over, 0px)); border: 0; border-radius: 0; box-shadow: none; } .start .body { display: flex; flex-direction: column; } .start .body > * { flex: none; } .start .body > .actions { margin-top: auto; }
      dialog, dialog.sheet { width: 100vw; height: 100dvh; max-height: 100dvh; border-radius: 0; } dialog header { padding-top: calc(16px + env(safe-area-inset-top)); }
      /* Выбор языка — невысокая карточка снизу, сайт за ней виден */
      dialog.sheet { height: fit-content; margin: auto 0 0; border-radius: calc(var(--r) * 1.4) calc(var(--r) * 1.4) 0 0; } dialog.sheet header { padding-top: 22px; } dialog.sheet .rows { margin-bottom: calc(20px + env(safe-area-inset-bottom)); } }

    @media (prefers-reduced-motion: no-preference) {
      dialog[open] { animation: pop .35s cubic-bezier(.2, .8, .2, 1); }
      .fresh > * { animation: rise .4s cubic-bezier(.2, .8, .2, 1) backwards; } .fresh > *:nth-child(n+3) { animation-delay: .05s; } .fresh > .actions { animation: none; }
      @keyframes pop { from { opacity: 0; transform: scale(.96) translateY(12px); } }
      @keyframes rise { from { opacity: 0; transform: translateY(10px); } }
      @media (max-width: 640px) { dialog[open] { animation: sheet .4s cubic-bezier(.2, .8, .2, 1); } @keyframes sheet { from { transform: translateY(100%); } } }
    }
  `;

  // Экраны по порядку: язык → направления → описание с ценами → услуга → (сколько человек) → день → время → данные.
  // Язык спрашиваем только при первом входе на сайт (welcome в config.js). На компьютере услуги, день и время — на одном экране.
  const STEP = { lang: 1, cats: 1, about: 1, items: 1, people: 1, days: 2, times: 2, form: 3 };
  const INTRO = ['lang', 'cats', 'about'];
  let FIRST = CFG.services.length > 1 ? 'cats' : 'about';
  const LANG_NAMES = { ru: 'Русский', uz: 'O‘zbekcha', en: 'English' };
  const LANG_ASK = { ru: 'Выберите язык', uz: 'Tilni tanlang', en: 'Choose your language' };
  const bookable = (group) => group.items.filter((s) => !s.priceOnly); // priceOnly — только в списке цен, записаться отдельно нельзя

  class Booking {
    constructor(host, inline, start = false, design = {}) {
      this.inline = inline;
      this.start = start; // страница, где только форма
      this.root = host.attachShadow({ mode: 'open' });
      this.h = { esc, icon, ICONS, NEXT, core, CFG, DEMO, bookable };
      this.look = DESIGNS.list[design.design] || null; // null — прежний вид
      this.askLang = start && CFG.languages.length > 1;
      const th = this.look || !design.color ? CFG.theme : { ...CFG.theme, ...DESIGNS.classic?.[design.color] };
      const mix = (color, share) => `color-mix(in srgb, ${color} ${share}%, ${th.background})`;
      const vars = {
        '--accent': th.accent, '--dark': th.dark, '--btn': th.button, '--bg': th.background, '--r': `${Number(th.radius)}px`, '--pill': th.roundButtons ? '999px' : `${th.radius * .6}px`,
        '--title': th.fontTitle, '--text': th.fontText === 'inherit' ? getComputedStyle(host.parentElement || document.body).fontFamily : th.fontText,
        '--on-accent': textOn(th.accent), '--on-dark': textOn(th.dark), '--on-btn': textOn(th.button), '--accent-text': readable(th.accent, th.dark),
        '--tint': mix(th.accent, 17), '--line': mix(th.dark, 13), '--soft-text': mix(th.dark, 70), '--off': mix(th.dark, 38), '--shade': `color-mix(in srgb, ${th.dark} 45%, transparent)`
      };
      const fontUrl = this.look ? this.look.fontUrl : th.fontUrl;
      if (fontUrl && ![...document.querySelectorAll('link[data-booking-font]')].some((l) => l.href === fontUrl)) { // шрифт подключается один раз на страницу
        const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: fontUrl }); link.dataset.bookingFont = ''; document.head.append(link);
      }
      if (th.fontTitle === 'inherit') vars['--title'] = vars['--text'];
      this.root.innerHTML = `<style>${CSS}${this.look ? DESIGNS.BASE + this.look.css : ''}</style>${inline ? `<div class="inline ${start ? 'start' : ''}">` : '<dialog aria-labelledby="h">'}<div class="panel"></div>${inline ? '</div>' : '</dialog>'}`;
      this.box = this.root.lastElementChild;
      this.panel = this.box.firstElementChild;
      for (const [k, v] of Object.entries(vars)) this.box.style.setProperty(k, v);
      if (this.look) {
        const c = this.color = this.look.colors[design.color] || this.look.colors[0];
        this.box.classList.add('dz', { chat: 'chat', screens: 'screens', ticket: 'ticket-d', wheel: 'wheel-d' }[design.design]);
        const own = { '--bg': c.bg, '--ink': c.ink, '--soft-text': c.soft, '--line': c.line, '--text': this.look.text, '--title': this.look.title, '--round': this.look.round, '--btn': 'var(--go)', '--on-btn': 'var(--on-go)', '--tint': 'var(--line)', '--accent-text': 'inherit', ...this.look.vars(c) };
        for (const [k, v] of Object.entries(own)) if (v) this.box.style.setProperty(k, v);
        if (start) document.body.style.background = c.outer;
      }
      this.usePageLang();
      this.reset();
      if (start && CFG.languages.length > 1) this.screen = 'lang';

      this.panel.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) this.act(...b.dataset.do.split('|')); });
      this.panel.addEventListener('input', (e) => {
        const f = e.target; if (!f.name) return;
        this.form[f.name] = f.type === 'checkbox' ? f.checked : f.value;
        if (this.errors[f.name]) { delete this.errors[f.name]; f.removeAttribute('aria-invalid'); this.root.getElementById(`e-${f.name}`).textContent = ''; }
      });
      this.panel.addEventListener('submit', (e) => { e.preventDefault(); if (this.look) this.submitScreen(); else this.send(); });
      this.panel.addEventListener('change', (e) => { if (e.target.matches('[data-lang]')) this.act('lang', e.target.value); });
      if (!inline) this.box.addEventListener('cancel', (e) => { // кнопка «назад» на телефоне — предыдущий экран, а не закрытие
        const back = this.look ? this.before() : this.phone && this.step < 4 && this.prev(); if (back) { e.preventDefault(); this.go(back); }
      });
      if (!inline) this.box.addEventListener('close', () => { if (!this.box.open) document.documentElement.style.overflow = ''; }); // закрыли клавишей Esc
      if (!inline) this.box.addEventListener('click', (e) => { if (e.target === this.box) this.close(); }); // клик по тёмному фону
      if (inline) this.render();
      window.addEventListener('booking:lang', (e) => { if (e.detail !== this.lang) { this.lang = e.detail; if (this.panel.offsetWidth) this.render(); } });
      // Повернули телефон или изменили ширину окна — переключаемся между видами
      new ResizeObserver(() => setTimeout(() => { if (!this.look && this.panel.offsetWidth && this.isPhone() !== this.phone) this.render(); })).observe(this.panel);
    }

    isPhone() { return this.inline ? this.panel.offsetWidth <= 600 : window.innerWidth <= 640; }
    go(screen) { if (this.look) return this.goLook(screen); this.screen = screen; this.step = STEP[screen]; this.alert = ''; this.render(true); return undefined; }

    // Язык берём у страницы; выбранный в окне остаётся, пока его не сменят на самой странице
    usePageLang() {
      const page = document.documentElement.lang.slice(0, 2);
      if (this.lang && page === this.pageLang) return;
      this.pageLang = page;
      this.lang = CFG.languages.includes(page) ? page : CFG.languages[0];
    }
    // Сообщаем о выборе странице, чтобы она тоже переключилась: window.addEventListener('booking:lang', (e) => …e.detail)
    setLang(lang) { this.lang = lang; window.dispatchEvent(new CustomEvent('booking:lang', { detail: lang })); }

    reset(serviceId) {
      const item = core.service(serviceId);
      Object.assign(this, { step: 1, id: item ? item.id : null, people: 1, date: null, time: null, busy: new Set(), loading: false, notice: '', alert: '', sending: false, form: {}, errors: {}, result: {}, photo: '', ask: 0, peopleOk: false, allDays: false });
      this.screen = item || (!this.isPhone() && !this.start) ? 'items' : FIRST;
      this.cat = Math.max(0, CFG.services.findIndex((g) => g.items.includes(item)));
      if (this.look) this.screen = item ? this.flow()[this.flow().indexOf('items') + 1] : this.flow().find((x) => x !== 'lang');
      this.month = core.now().date.slice(0, 7);
      // Если в этом месяце записаться уже нельзя, сразу открываем следующий
      while (!this.monthHasDays(this.month) && this.monthInRange(this.nextMonth(1))) this.month = this.nextMonth(1);
    }

    open(serviceId, screen, groupId) {
      this.usePageLang(); this.reset(serviceId);
      if (groupId) this.cat = Math.max(0, CFG.services.findIndex((g) => g.id === groupId));
      if (screen) this.screen = screen;
      if (this.look) {
        this.askLang = screen === 'lang';
        if (screen === 'about') this.screen = 'items';
        this.enter();
      }
      this.render(); if (!this.box.open) this.box.showModal(); this.root.getElementById('h').focus(); document.documentElement.style.overflow = 'hidden';
    }
    close() { this.box.close(); document.documentElement.style.overflow = ''; } // страница снова прокручивается

    // ----- Помощники -----
    t(key, vars = {}) {
      const s = CFG.texts?.[this.lang]?.[key] ?? (this.look && DESIGNS.TEXT[this.lang]?.[key]) ?? (TEXTS[this.lang] || TEXTS.ru)[key];
      return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
    }
    money(n) { return `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')}\u00a0${core.text(CFG.currency, this.lang)}`; }
    day(date) { return this.t('date', { d: Number(date.slice(8)), m: this.t('monthsGen').split(' ')[Number(date.slice(5, 7)) - 1] }); }
    priceLabel(s) {
      if (s.price == null) return this.t('agreed');
      const p = s.max ? `${this.money(s.price).split('\u00a0').slice(0, -1).join('\u00a0')} – ${this.money(s.max)}` : this.money(s.price);
      const unit = s.unit || (s.extraPerson ? 'person' : '');
      return unit ? `${p} ${this.t(unit)}` : p;
    }
    // Итог со скидкой
    total(s) {
      const p = core.price(s, this.people);
      if (!p) return this.t('agreed');
      return p.from ? this.t('from', { p: this.money(p.amount) }) : this.money(p.amount);
    }
    nextMonth(step) { const [y, m] = this.month.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + step, 1)).toISOString().slice(0, 7); }
    monthInRange(month) {
      const today = core.now().date;
      return month >= today.slice(0, 7) && core.dayNumber(`${month}-01`) <= core.dayNumber(today) + CFG.maxDaysAhead;
    }
    monthDays(month) { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
    monthHasDays(month) { for (let d = 1; d <= this.monthDays(month); d++) if (core.slots(`${month}-${String(d).padStart(2, '0')}`).length) return true; return false; }

    // ----- Нажатия -----
    act(name, value) {
      if (name === 'close') return this.inline ? (this.reset(), this.render(true)) : this.close();
      if (this.look) return this.actLook(name, value);
      if (name === 'save') return this.savePicture();
      this.photo = '';
      if (name === 'lang') { this.setLang(value); if (this.screen === 'lang') return this.go(FIRST); }
      if (name === 'go') return this.go(value);
      if (name === 'cat') { this.cat = Number(value); if (this.screen !== 'items') return this.go('about'); }
      if (name === 'service') { if (this.id !== value) this.people = 1; this.id = value; if (this.phone) return this.go(this.afterItem()); }
      if (name === 'people') this.people = Math.min(10, Math.max(1, this.people + Number(value)));
      if (name === 'month') this.month = this.nextMonth(Number(value));
      if (name === 'date') { this.date = value; this.time = null; this.notice = ''; this.loadBusy(); this.screen = 'times'; if (this.phone) return this.go('times'); }
      if (name === 'time') { this.time = value; this.notice = ''; if (this.phone) return this.go('form'); }
      if (name === 'step') return this.go([, 'items', this.date ? 'times' : 'days', 'form'][value]);
      this.render();
    }

    // ----- Экраны новых дизайнов: порядок у каждого свой (steps в designs.js) -----
    langAsk() { return LANG_ASK[this.lang] || LANG_ASK.en; }
    langName(l) { return LANG_NAMES[l] || l.toUpperCase(); }
    flow() {
      const people = core.service(this.id)?.extraPerson;
      return [this.askLang && 'lang', CFG.services.length > 1 && 'cats', 'items', people && 'people', ...this.look.steps, 'done'].filter(Boolean);
    }
    before() { const flow = this.flow().filter((s) => s !== 'lang'); return this.screen === 'done' ? '' : flow[flow.indexOf(this.screen) - 1] || ''; }
    isAnswered(screen) {
      const errors = this.check();
      return { lang: true, cats: this.id, items: this.id, people: this.peopleOk, day: this.date, time: this.time, when: this.time, name: !errors.firstName && !errors.lastName, phone: !errors.phone && !errors.email && !errors.notes }[screen];
    }
    // Следующий экран, где ещё нет ответа: после исправления не заставляем проходить всё заново
    advance() { const flow = this.flow(); this.goLook(flow.slice(flow.indexOf(this.screen) + 1).find((s) => !this.isAnswered(s))); }
    goLook(screen) { this.screen = screen; this.alert = ''; this.allDays = false; this.enter(); this.render(true); }
    enter() {
      if (this.screen === 'when' && !this.date) {
        const first = core.dayNumber(core.now().date);
        for (let n = 0; n <= CFG.maxDaysAhead && !this.date; n++) { const date = new Date((first + n) * 86400000).toISOString().slice(0, 10); if (core.slots(date).length) this.date = date; }
        if (this.date) this.loadBusy();
      }
      this.look.enter?.(this);
    }
    actLook(name, value) {
      if (name === 'save') return this.savePicture();
      this.photo = '';
      if (name === 'go') return this.goLook(value);
      if (name === 'next') { if (this.screen === 'people') this.peopleOk = true; return this.screen === 'cats' ? this.goLook('items') : this.advance(); }
      if (name === 'lang') { this.setLang(value); if (this.screen === 'lang') return this.advance(); }
      if (name === 'cat') { this.cat = Number(value); return this.goLook('items'); }
      if (name === 'service') { if (this.id !== value) { this.people = 1; this.peopleOk = false; } this.id = value; return this.advance(); }
      if (name === 'people') this.people = Math.min(10, Math.max(1, this.people + Number(value)));
      if (name === 'days') this.allDays = !this.allDays;
      if (name === 'month') this.month = this.nextMonth(Number(value));
      if (name === 'date') {
        this.date = value; this.time = null; this.notice = ''; this.allDays = false; this.loadBusy();
        if (this.screen === 'day') return this.goLook('time');
      }
      if (name === 'time') { this.time = value; this.notice = ''; if (this.screen === 'time') return this.advance(); }
      return this.render();
    }
    submitScreen() {
      const own = { name: ['firstName', 'lastName'], phone: ['phone', 'email', 'notes'] }[this.screen];
      if (!own) return this.send();
      const errors = this.check(); this.errors = Object.fromEntries(own.filter((k) => errors[k]).map((k) => [k, errors[k]]));
      const first = own.find((k) => errors[k]);
      if (!first) return this.advance();
      this.render(); this.root.querySelector(`[name=${first}]`).focus(); return undefined;
    }

    prev() {
      return { about: FIRST === 'cats' ? 'cats' : '', items: 'about', people: 'items', days: this.id && this.afterItem() === 'people' ? 'people' : 'items', times: 'days', form: 'times' }[this.screen] || '';
    }
    afterItem() { return core.service(this.id).extraPerson ? 'people' : 'days'; }

    // Спрашиваем у сервера, какие часы этого дня уже заняты
    async loadBusy() {
      this.busy = new Set(DEMO ? demoList().filter((b) => b.date === this.date && ['confirmed', 'came'].includes(b.status)).map((b) => b.time) : []);
      if (DEMO) return;
      const ask = ++this.ask; this.loading = true;
      try {
        const data = await (await fetch(`${CFG.apiUrl}/api/busy?date=${this.date}`)).json();
        if (ask !== this.ask) return;
        this.busy = new Set(data.times || []);
        if (this.busy.has(this.time)) this.time = null;
      } catch { /* нет связи — показываем все часы, сервер всё равно проверит при отправке */ }
      if (ask !== this.ask) return;
      this.loading = false;
      if (this.look?.onBusy) this.look.onBusy(this); else if (this.look ? ['day', 'time', 'when'].includes(this.screen) : this.step === 2) this.render();
    }

    check() {
      const f = this.form; const e = {}; const has = (k) => (f[k] || '').trim();
      if (!has('firstName')) e.firstName = 'needName';
      if (CFG.fields.lastName === true && !has('lastName')) e.lastName = 'needLastName';
      const digits = has('phone').replace(/\D/g, '').length;
      if (digits < 9 || digits > 15) e.phone = 'needPhone';
      if ((CFG.fields.email === true || (CFG.fields.email && has('email'))) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(has('email'))) e.email = 'needEmail';
      if (CFG.fields.notes === true && !has('notes')) e.notes = 'needNotes';
      if (!f.consent) e.consent = 'needConsent';
      return e;
    }

    async send() {
      if (this.sending) return;
      this.errors = this.check();
      const first = ['firstName', 'lastName', 'phone', 'email', 'notes', 'consent'].find((k) => this.errors[k]);
      if (first) {
        if (this.look && !this.flow().includes('form')) this.screen = { firstName: 'name', lastName: 'name', consent: 'check' }[first] || 'phone';
        this.render(); this.root.querySelector(`[name=${first}]`).focus(); return;
      }
      if (DEMO) { if (!PREVIEW) this.saveDemo(); return this.finished(); }
      this.sending = true; this.alert = ''; this.render();
      let status = 0;
      try {
        const { firstName, lastName, phone, email, notes, website, consent } = this.form;
        const response = await fetch(`${CFG.apiUrl}/api/appointments`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ firstName, lastName, phone, email, notes, website, consent, privacyConsent: consent, serviceId: this.id, people: this.people, date: this.date, time: this.time, lang: this.lang })
        });
        this.result = await response.json().catch(() => ({}));
        status = response.status;
      } catch { /* нет связи */ }
      this.sending = false;
      if (status === 201) return this.finished();
      if (status === 409) { // время успели занять — возвращаем к выбору времени
        this.time = null; this.step = 2; this.screen = !this.look ? 'times' : this.flow().includes('when') ? 'when' : 'time'; this.notice = this.t('busy'); this.loadBusy(); return this.render(true);
      }
      this.alert = this.t(status === 503 ? 'off' : 'error', { phone: core.text(CFG.clinic.phone, this.lang) });
      this.render();
      this.root.querySelector('.alert').scrollIntoView({ block: 'nearest' });
    }
    finished() { this.step = 4; if (this.look) this.screen = 'done'; this.render(true); }
    saveDemo() {
      const { firstName, lastName = '', phone, notes = '' } = this.form;
      const price = core.price(core.service(this.id), this.people);
      const item = { id: `demo-${Date.now()}`, code: this.doneInfo().code || '', firstName, lastName, phone, notes, serviceId: this.id, people: this.people, date: this.date, time: this.time, lang: this.lang, status: 'new', price: price ? price.amount : null };
      try { localStorage.setItem('zapisDemo', JSON.stringify([...demoList(), item].slice(-50))); } catch { /* браузер запретил запоминать */ }
    }

    // ----- Отрисовка -----
    renderLook(newStep) {
      const active = this.root.activeElement; const key = active?.dataset.do || active?.name;
      const top = this.root.querySelector('.scroll')?.scrollTop || 0;
      this.isNew = newStep; this.panel.lang = this.lang;
      if (this.look.page) this.panel.style.backgroundColor = this.look.page(this.color, this.screen);
      this.panel.innerHTML = this.look.view(this);
      const box = this.root.querySelector('.scroll'); if (!newStep) box.scrollTop = top;
      if (newStep) this.root.getElementById('h')?.focus({ preventScroll: true });
      this.look.after?.(this);
      if (!newStep && key) [...this.panel.querySelectorAll('[data-do],[name]')].find((el) => (el.dataset.do || el.name) === key)?.focus({ preventScroll: true });
    }

    render(newStep = false) {
      if (this.look) return this.renderLook(newStep);
      const active = this.root.activeElement; const key = active?.dataset.do || active?.name;
      const top = this.root.querySelector('.body')?.scrollTop || 0; const left = this.root.querySelector('.cats')?.scrollLeft || 0;
      const service = core.service(this.id);
      const done = this.step === 4;
      this.phone = this.isPhone();
      const intro = !done && INTRO.includes(this.screen);
      this.box.classList.toggle('sheet', this.screen === 'lang');
      const heading = done ? '' : this.phone || intro ? this.phoneHeading() : this.t(`heading${this.step}`);
      this.panel.lang = this.lang;
      const langs = CFG.languages.length > 1 && this.screen !== 'lang' ? `<div class="langs" role="group" aria-label="${esc(this.t('language'))}">${CFG.languages.map((l) => `<button type="button" data-do="lang|${l}" aria-pressed="${l === this.lang}">${l.toUpperCase()}</button>`).join('')}</div>` : '';
      const close = this.inline ? '' : `<button type="button" class="round" data-do="close" aria-label="${esc(this.t('close'))}">${icon('M6 6l12 12M18 6 6 18')}</button>`;
      const head = `<p class="kicker">${esc(intro ? core.text(CFG.clinic.name, this.lang) : this.t('kicker'))}</p><div class="tools">${langs}${close}</div>`;
      const steps = [1, 2, 3].map((n) => `<li class="${n <= this.step ? 'on' : ''}" ${n === this.step ? 'aria-current="step"' : ''}><i>${n < this.step ? CHECK : n}</i>${esc(this.t(`step${n}`))}</li>`).join('');
      this.panel.innerHTML = done
        ? `<header>${head}</header><div class="body">${this.viewDone()}</div>`
        : `<header>${head}<h2 id="h" tabindex="-1">${esc(heading)}</h2>${CFG.discount && this.screen !== 'lang' ? `<p class="discount">${esc(this.t('discount', { n: CFG.discount }))}</p>` : ''}</header>
          ${intro ? '' : `<ol>${steps}</ol>`}<div class="body ${newStep ? 'fresh' : ''}">${intro ? this.viewIntro() : this.phone ? this.viewPhone(service) : [this.viewServices, this.viewTimes, this.viewForm][this.step - 1].call(this, service)}</div>`;
      const body = this.root.querySelector('.body');
      if (newStep) {
        body.scrollTop = 0;
        this.root.getElementById('h').focus({ preventScroll: true });
        if (this.inline && this.panel.getBoundingClientRect().top < 0) this.panel.scrollIntoView({ block: 'start' });
        return undefined;
      }
      // Возвращаем прокрутку и фокус туда, где они были до обновления
      body.scrollTop = top;
      const cats = this.root.querySelector('.cats'); if (cats) cats.scrollLeft = left;
      if (key) [...this.panel.querySelectorAll('[data-do],[name]')].find((el) => (el.dataset.do || el.name) === key)?.focus({ preventScroll: true });
      return undefined;
    }

    actions(label, ready, submit = false) {
      const back = this.step > 1 ? `<button type="button" class="btn plain" data-do="${this.phone ? 'go|times' : `step|${this.step - 1}`}" ${this.sending ? 'disabled' : ''}>${esc(this.t('back'))}</button>` : '';
      const how = submit ? 'type="submit"' : `type="button" data-do="step|${this.step + 1}"`;
      return `<div class="actions ${back ? '' : 'one'}">${back}<button ${how} class="btn" ${ready ? '' : 'disabled'}>${esc(this.t(label))}${icon('M6 12h12m0 0-5-5m5 5-5 5')}</button></div>`;
    }

    // ----- Телефон: один вопрос на экран -----
    phoneHeading() {
      return { lang: LANG_ASK[this.lang] || LANG_ASK.en, cats: this.t('category'), about: core.text(CFG.services[this.cat].title, this.lang), items: core.text(CFG.services[this.cat].title, this.lang), people: this.t('people'), days: this.t('headDay'), times: this.t('heading2'), form: this.t('heading3') }[this.screen];
    }
    // Внизу «Назад» и, если ответ уже выбран (вернулись посмотреть), «Далее»
    phoneActions(next, nextLabel = next === 'days' ? 'chooseDate' : 'next') {
      const back = this.prev();
      const button = (to, label, plain) => `<button type="button" class="btn ${plain ? 'plain' : ''}" data-do="go|${to}">${esc(this.t(label))}${plain ? '' : icon('M6 12h12m0 0-5-5m5 5-5 5')}</button>`;
      return back || next ? `<div class="actions ${back && next ? '' : 'one'}">${back ? button(back, 'back', true) : ''}${next ? button(next, nextLabel) : ''}</div>` : '';
    }
    // Язык, направления и описание направления — одинаковые на телефоне и компьютере
    viewIntro() {
      if (this.screen === 'lang') {
        return `<div class="rows">${CFG.languages.map((l) => `<button type="button" class="row" lang="${l}" data-do="lang|${l}"><i>${l.toUpperCase()}</i><span>${esc(LANG_NAMES[l] || l)}<small>${esc(LANG_ASK[l] || '')}</small></span>${NEXT}</button>`).join('')}</div>`;
      }
      if (this.screen === 'cats') {
        return `<div class="rows two">${CFG.services.map((g, i) => `<button type="button" class="row" data-do="cat|${i}"><i>${icon(ICONS[g.icon] || ICONS.tooth)}</i><span>${esc(core.text(g.title, this.lang))}<small>${esc(bookable(g).map((s) => core.text(s.name, this.lang)).join(', '))}</small></span>${NEXT}</button>`).join('')}</div>`;
      }
      const g = CFG.services[this.cat];
      return `<div class="about"><div><i>${icon(ICONS[g.icon] || ICONS.tooth)}</i><p>${esc(core.text(g.about, this.lang))}</p></div>
        <div class="prices"><h3>${esc(this.t('priceList'))}</h3><ul>${g.items.map((s) => `<li><span>${esc(core.text(s.name, this.lang))}</span><b>${esc(this.priceLabel(s))}</b></li>`).join('')}</ul><p>${esc(this.t('priceNote'))}</p></div></div>${this.phoneActions('items', 'book')}`;
    }
    viewPhone(service) {
      const group = CFG.services[this.cat];
      const chosen = service && group.items.includes(service);
      if (this.screen === 'items') {
        return `<div class="rows">${bookable(group).map((s) => `<button type="button" class="row ${s.id === this.id ? 'chosen' : ''}" data-do="service|${esc(s.id)}" ${s.id === this.id ? 'aria-current="true"' : ''}><span>${esc(core.text(s.name, this.lang))}<small class="price">${esc(this.priceLabel(s))}</small></span>${NEXT}</button>`).join('')}</div>${this.phoneActions(chosen ? this.afterItem() : '')}`;
      }
      if (this.screen === 'people') return `${this.peopleBox(service, core.text(service.name, this.lang))}${this.phoneActions('days')}`;
      if (this.screen === 'days') return `${this.calendar()}${this.phoneActions(this.date ? 'times' : '')}`;
      if (this.screen === 'times') return `${this.noticeBox()}${this.timeList()}${this.phoneActions(this.time ? 'form' : '')}`;
      return this.viewForm(service);
    }

    peopleBox(service, title = this.t('people')) {
      return `<div class="people"><div><b>${esc(title)}</b><p>${esc(this.t('peopleNote', { base: this.money(service.price), p: this.money(service.extraPerson) }))}</p></div>
        <div class="count"><button type="button" data-do="people|-1" aria-label="${esc(this.t('less'))}" ${this.people < 2 ? 'disabled' : ''}>−</button><output>${this.people}</output><button type="button" data-do="people|1" aria-label="${esc(this.t('more'))}" ${this.people > 9 ? 'disabled' : ''}>+</button></div>
        <div class="sum"><span>${esc(this.t('total'))}</span><b>${esc(this.money(core.price(service, this.people).amount))}</b></div></div>`;
    }

    viewServices(service) {
      const group = CFG.services[this.cat];
      const cats = CFG.services.length > 1 ? `<h3 class="label">${esc(this.t('category'))}</h3><div class="cats">${CFG.services.map((g, i) => `<button type="button" data-do="cat|${i}" aria-pressed="${i === this.cat}">${esc(core.text(g.title, this.lang))}</button>`).join('')}</div>` : '';
      const items = bookable(group).map((s) => `<button type="button" class="item" role="radio" data-do="service|${esc(s.id)}" aria-checked="${s.id === this.id}"><span>${esc(core.text(s.name, this.lang))}<small>${esc(this.priceLabel(s))}</small></span><i class="dot">${CHECK}</i></button>`).join('');
      const people = service?.extraPerson && group.items.includes(service) ? this.peopleBox(service) : '';
      return `${cats}<h3 class="label" id="which">${esc(this.t('which'))}</h3><div class="items" role="radiogroup" aria-labelledby="which">${items}</div>${people}${this.actions('chooseDate', service)}`;
    }

    calendar() {
      const [y, m] = this.month.split('-').map(Number);
      const blank = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // неделя с понедельника
      let days = this.t('weekdays').split(' ').map((d) => `<span aria-hidden="true">${esc(d)}</span>`).join('') + '<span aria-hidden="true"></span>'.repeat(blank);
      for (let d = 1; d <= this.monthDays(this.month); d++) {
        const date = `${this.month}-${String(d).padStart(2, '0')}`;
        days += `<button type="button" data-do="date|${date}" aria-label="${esc(this.day(date))}" aria-pressed="${date === this.date}" ${core.slots(date).length ? '' : 'disabled'}>${d}</button>`;
      }
      return `<div class="cal"><div class="month"><h3 aria-live="polite">${esc(this.t('months').split(' ')[m - 1])} ${y}</h3>
        <button type="button" data-do="month|-1" aria-label="${esc(this.t('prevMonth'))}" ${this.monthInRange(this.nextMonth(-1)) ? '' : 'disabled'}>${icon('m14 6-6 6 6 6')}</button>
        <button type="button" data-do="month|1" aria-label="${esc(this.t('nextMonth'))}" ${this.monthInRange(this.nextMonth(1)) ? '' : 'disabled'}>${icon('m10 6 6 6-6 6')}</button></div>
        <div class="grid">${days}</div></div>`;
    }

    timeList() {
      const list = this.date ? core.slots(this.date) : [];
      const free = list.some((s) => !this.busy.has(s));
      return !this.date ? `<h3 class="label">${esc(this.t('pickDay'))}</h3>`
        : `<h3 class="label">${esc(this.t('timesFor', { date: this.day(this.date) }))}</h3>${this.loading ? `<p class="hint">${esc(this.t('loading'))}</p>` : `${free ? '' : `<p class="hint">${esc(this.t('noTimes'))}</p>`}
          <div class="times">${list.map((s) => `<button type="button" data-do="time|${s}" aria-pressed="${s === this.time}" ${this.busy.has(s) ? `disabled aria-label="${s}, ${esc(this.t('taken'))}"` : ''}>${s}</button>`).join('')}</div>`}`;
    }

    noticeBox() { return this.notice ? `<p class="alert first" role="alert">${esc(this.notice)}</p>` : ''; }

    viewTimes() {
      return `${this.noticeBox()}<div class="when">${this.calendar()}<div aria-live="polite">${this.timeList()}</div></div>${this.actions('next', this.time)}`;
    }

    field(name, type, auto, rule, wide = false) {
      if (!rule) return '';
      const bad = this.errors[name] ? 'aria-invalid="true"' : '';
      const common = `name="${name}" placeholder="${esc(this.t(`${name}Ph`))}" aria-describedby="e-${name}" ${rule === true ? 'aria-required="true"' : ''} ${bad}`;
      const value = esc(this.form[name] || '');
      const input = type === 'textarea' ? `<textarea ${common} maxlength="1000">${value}</textarea><small>${esc(this.t('notesHelp'))}</small>` : `<input ${common} type="${type}" autocomplete="${auto}" maxlength="${type === 'email' ? 254 : 80}" value="${value}">`;
      return `<label class="field ${wide ? 'wide' : ''}">${esc(this.t(name))}${rule === true ? '' : ` <small>(${esc(this.t('optional'))})</small>`}${input}<span class="err" id="e-${name}">${bad ? esc(this.t(this.errors[name])) : ''}</span></label>`;
    }
    consentBox() {
      const url = CFG.clinic.privacyUrl;
      return `<div class="wide"><label class="consent"><input type="checkbox" name="consent" aria-describedby="e-consent" ${this.form.consent ? 'checked' : ''} ${this.errors.consent ? 'aria-invalid="true"' : ''}><span>${esc(this.t('consent'))}${url ? ` <a href="${esc(url)}" target="_blank" rel="noopener">${esc(this.t('privacy'))}</a>` : ''}</span></label>
        <span class="err" id="e-consent">${this.errors.consent ? esc(this.t('needConsent')) : ''}</span></div>
        <label class="trap" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>`;
    }
    allFields() {
      const F = CFG.fields;
      return `${this.field('firstName', 'text', 'given-name', true, !F.lastName)}${this.field('lastName', 'text', 'family-name', F.lastName)}
        ${this.field('phone', 'tel', 'tel', true, !F.email)}${this.field('email', 'email', 'email', F.email)}${this.field('notes', 'textarea', '', F.notes, true)}${this.consentBox()}`;
    }

    viewForm(service) {
      return `<div class="summary"><p class="cap">${esc(this.t('yourVisit'))}</p><strong>${esc(core.text(service.name, this.lang))}</strong><p>${esc(this.t('at', { date: this.day(this.date), time: this.time }))} · <em>${esc(this.total(service))}</em></p></div>
        <form novalidate><div class="fields">${this.allFields()}</div><p class="alert" role="alert">${esc(this.alert)}</p>
        ${this.actions(this.sending ? 'sending' : 'submit', !this.sending, true)}</form>`;
    }

    // ----- Последний экран: визитка записи, Telegram и сохранение картинкой -----
    // Ссылка на бота, код заявки и QR; в демо — ненастоящие
    doneInfo() {
      if (DEMO) return CFG.telegramBot ? { telegramLink: 'https://t.me/telegram', code: `${CFG.codePrefix}-4K7P2Q`, qr: `${BASE}demo-qr.svg` } : {};
      const { telegramLink, code, qrSvg } = this.result;
      return String(telegramLink || '').startsWith('https://t.me/') ? { telegramLink, code, qr: qrSvg ? `data:image/svg+xml,${encodeURIComponent(qrSvg)}` : '' } : {};
    }

    // Что написано на визитке: одинаково на экране и на картинке
    ticketData() {
      const c = CFG.clinic; const service = core.service(this.id);
      const weekday = this.t('weekdays').split(' ')[(new Date(`${this.date}T00:00:00Z`).getUTCDay() + 6) % 7];
      const code = this.doneInfo().code;
      return {
        clinic: core.text(c.name, this.lang), date: `${weekday}, ${this.day(this.date)}`, time: this.time, service: core.text(service.name, this.lang),
        rows: [
          ['price', this.t('cardPrice'), this.total(service)],
          this.people > 1 && ['people', this.t('cardPeople'), String(this.people)],
          ['name', this.t('cardPatient'), [this.form.firstName, this.form.lastName].map((v) => (v || '').trim()).filter(Boolean).join(' ')],
          ['address', this.t('cardAddress'), core.text(c.address, this.lang)],
          ['phone', this.t('phone'), core.text(c.phone, this.lang)],
          code && ['code', this.t('tgCode'), code]
        ].filter(Boolean)
      };
    }

    mapLink(address) {
      const place = CFG.clinic.location;
      return `${esc(address)} <a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(place ? `${place.lat},${place.lng}` : address)}" target="_blank" rel="noopener">${esc(this.t('map'))}</a>`;
    }
    photoBox() {
      return this.photo ? `<div class="photo" role="dialog" aria-label="${esc(this.t('save'))}"><img src="${this.photo}" alt="${esc(this.t('save'))}"><p>${esc(this.t('photoHint'))}</p><button type="button" class="btn plain" data-do="photo">${esc(this.t('ok'))}</button></div>` : '';
    }

    ticket() {
      const d = this.ticketData();
      const value = {
        price: (v) => `<b>${esc(v)}</b>`,
        address: (v) => this.mapLink(v),
        phone: (v) => `<a href="tel:${esc(v.replace(/[^+\d]/g, ''))}">${esc(v)}</a>`,
        code: (v) => `<b class="code">${esc(v)}</b>`
      };
      return `<article class="ticket"><header class="brand"><i>${icon(ICONS.tooth)}</i><b>${esc(d.clinic)}</b></header>
        <div class="when-big"><span>${esc(d.date)}</span><b>${d.time}</b></div>
        <p class="what">${esc(d.service)}</p><p class="badge">${esc(this.t('waiting'))}</p>
        <dl>${d.rows.map(([kind, label, v]) => `<div><dt>${esc(label)}</dt><dd>${(value[kind] || esc)(v)}</dd></div>`).join('')}</dl></article>`;
    }

    viewDone() {
      const demo = DEMO; const info = this.doneInfo(); const link = info.telegramLink;
      const plane = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.2 4.4 2.9 10.7c-1.1.4-1.1 1.1-.2 1.3l4.1 1.3 1.6 4.8c.2.5.1.7.6.7.4 0 .6-.2.8-.4l2-2 4.2 3.1c.8.4 1.3.2 1.5-.7l2.8-13.1c.3-1.1-.4-1.7-1.1-1.3ZM17.1 7.4l-7.8 7.1-.3 3.3-1.6-4.8 9.2-5.8c.4-.3.8-.1.5.2Z"/></svg>';
      const open = (label, cls) => `<a class="btn blue ${cls}" href="${esc(link)}" target="_blank" rel="noopener">${plane}${esc(this.t(label))}</a>`;
      const hint = link ? esc(this.t('tgHint', { bot: `@${CFG.telegramBot}` })) : '';
      const note = demo ? 'demo' : link ? '' : 'doneText';
      // На компьютере Telegram с QR-кодом стоит рядом с визиткой, на телефоне — закреплён внизу экрана
      const side = link ? `<div class="tg"><h3>${esc(this.t('tgTitle'))}</h3><p>${esc(this.t('tgText'))}</p>${open('tgOpen', '')}
        ${info.qr ? `<div class="qr"><img src="${esc(info.qr)}" alt="${esc(this.t('tgQr'))}">${esc(this.t('tgScan'))}</div>` : ''}<p>${hint}</p></div>` : '';
      return `<div class="done"><div class="done-top"><i>${CHECK}</i><h2 id="h" tabindex="-1">${esc(this.t('done'))}</h2></div>
        ${note ? `<p>${esc(this.t(note))}</p>` : ''}<div class="finish ${link ? '' : 'alone'}">${this.ticket()}${side}</div>
        ${hint ? `<p class="phone-only small">${hint}</p>` : ''}${link ? `<button type="button" class="link phone-only" data-do="close">${esc(this.t('ok'))}</button>` : ''}</div>
        <div class="actions bar">${link ? `<p class="phone-only">${esc(this.t('tgNote'))}</p>${open('tgShort', 'phone-only')}` : ''}
        <button type="button" class="btn plain" data-do="save">${icon('M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14')}<span class="${link ? 'wide-only' : ''}">${esc(this.t('save'))}</span>${link ? `<span class="phone-only">${esc(this.t('saveShort'))}</span>` : ''}</button>
        <button type="button" class="btn ${link ? 'wide-only' : ''}" data-do="close">${esc(this.t('ok'))}</button></div>${this.photoBox()}`;
    }

    // Рисует визитку на картинке теми же цветами и шрифтами, что на экране
    drawPicture() {
      const d = this.ticketData();
      const $ = (q) => getComputedStyle(this.root.querySelector(q)); const c = this.color; const look = this.look;
      const [text, title, dark, onDark, ink, soft, line, page] = look
        ? [look.text, look.title, c.p || (c.bg && c.bg !== '#ffffff' ? c.bg : '#14181f'), '#ffffff', c.p ? c.ink : '#14181f', c.p ? c.soft : '#555c64', c.p ? c.line : '#cfd4d8', c.p ? c.bg : c.set ? c.set[4] : '#e9ebed']
        : [$('.ticket').fontFamily, $('.when-big').fontFamily, $('.brand').backgroundColor, $('.brand').color, $('.ticket').color, $('dt').color, $('.ticket').borderTopColor, $('.panel').backgroundColor];
      const W = 460; const M = 20; const L = M + 24; const R = W - M - 24; const LABEL = 112;
      const canvas = document.createElement('canvas'); const g = canvas.getContext('2d');
      const font = (size, weight = 400, family = text) => { g.font = `${weight} ${size}px ${family}`; };
      const wrap = (value, width) => { // длинный текст — на несколько строк
        const lines = []; let row = '';
        for (const word of value.split(' ')) { const next = row ? `${row} ${word}` : word; if (row && g.measureText(next).width > width) { lines.push(row); row = word; } else row = next; }
        return [...lines, row];
      };
      // Сначала считаем, сколько строк займёт текст, потом рисуем нужной высоты
      font(18, 700); const clinic = wrap(d.clinic, R - L - 40);
      font(18, 600); const what = wrap(d.service, R - L);
      const rows = d.rows.map(([kind, label, v]) => { font(16); const left = wrap(label, LABEL - 10); font(16, kind === 'price' || kind === 'code' ? 700 : 500); return { kind, left, right: wrap(v, R - L - LABEL) }; });
      const head = 32 + clinic.length * 24;
      const cut = M + head + 62 + what.length * 25 + 54;
      const H = cut + 16 + rows.reduce((sum, row) => sum + Math.max(row.left.length, row.right.length) * 23 + 11, 0) + 12 + M;
      const scale = 3; canvas.width = W * scale; canvas.height = H * scale; g.scale(scale, scale); g.textBaseline = 'alphabetic';
      g.fillStyle = page; g.fillRect(0, 0, W, H);
      g.save(); g.beginPath(); g.roundRect(M, M, W - M * 2, H - M * 2, 22); g.fillStyle = '#fff'; g.fill(); g.clip();
      g.fillStyle = dark; g.fillRect(M, M, W, head);
      g.save(); g.translate(L, M + head / 2 - 14); g.scale(28 / 24, 28 / 24); g.strokeStyle = onDark; g.lineWidth = 1.5; g.lineJoin = 'round'; g.stroke(new Path2D(ICONS.tooth)); g.restore();
      g.fillStyle = onDark; font(18, 700); clinic.forEach((row, i) => g.fillText(row, L + 40, M + 22 + i * 24 + 12));
      let y = M + head + 44;
      g.fillStyle = ink; font(32, 700); g.textAlign = 'right'; g.fillText(d.time, R, y); const timeWidth = g.measureText(d.time).width; g.textAlign = 'left';
      let size = 26; do { font(size--, 400, title); } while (g.measureText(d.date).width > R - L - timeWidth - 16 && size > 14);
      g.fillText(d.date, L, y); y += 30;
      font(18, 600); what.forEach((row) => { g.fillText(row, L, y); y += 25; });
      font(14, 600); const badge = this.t('waiting'); g.fillStyle = '#fdf0d5'; g.beginPath(); g.roundRect(L, y - 12, g.measureText(badge).width + 24, 28, 14); g.fill(); g.fillStyle = '#6d4a00'; g.fillText(badge, L + 12, y + 7);
      g.strokeStyle = line; g.lineWidth = 2; g.setLineDash([7, 5]); g.beginPath(); g.moveTo(M, cut); g.lineTo(W - M, cut); g.stroke(); g.setLineDash([]);
      g.fillStyle = page; for (const x of [M, W - M]) { g.beginPath(); g.arc(x, cut, 10, 0, Math.PI * 2); g.fill(); }
      y = cut + 34;
      for (const row of rows) {
        g.fillStyle = soft; font(16); row.left.forEach((v, i) => g.fillText(v, L, y + i * 23));
        g.fillStyle = ink; font(16, row.kind === 'price' || row.kind === 'code' ? 700 : 500); row.right.forEach((v, i) => g.fillText(v, L + LABEL, y + i * 23));
        y += Math.max(row.left.length, row.right.length) * 23 + 11;
      }
      g.restore();
      return canvas;
    }

    // Телефон: меню «Поделиться», там есть «Сохранить изображение». Компьютер: файл скачивается.
    // И ещё показываем саму картинку: в браузере Instagram или Telegram скачивание бывает закрыто
    async savePicture() {
      const canvas = this.drawPicture();
      const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
      const file = new File([blob], `zapis-${this.date}.png`, { type: 'image/png' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
      } else {
        const url = URL.createObjectURL(blob);
        const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      }
      this.photo = canvas.toDataURL('image/png'); this.render();
      this.root.querySelector('.photo button').focus();
    }
  }

  // ----- Подключение к странице -----
  // Услуги, цены и расписание из панели владельца. Скрытые услуги пациент не видит
  function useCatalog(saved) {
    core.apply(saved);
    CFG.services = CFG.services.map((g) => ({ ...g, items: g.items.filter((s) => !s.off) })).filter((g) => g.items.some((s) => !s.priceOnly));
    FIRST = CFG.services.length > 1 ? 'cats' : 'about';
  }
  // Дизайн и настройки клиники. Нет ответа за 2,5 секунды — берём то, что в config.js
  async function loadDesign() {
    const own = { design: CFG.design, color: CFG.designColor || 0 };
    try {
      if (CFG.apiUrl === 'demo') { useCatalog(JSON.parse(localStorage.getItem('zapisSetup'))); return PREVIEW || JSON.parse(localStorage.getItem('zapisLook')) || own; }
      const saved = await (await fetch(`${CFG.apiUrl}/api/setup`, { signal: AbortSignal.timeout(2500) })).json();
      useCatalog(saved.catalog);
      return PREVIEW || (saved.design ? saved : own);
    } catch { return PREVIEW || own; }
  }
  const design = document.documentElement.hasAttribute('data-booking-off') ? Promise.resolve({}) : loadDesign(); // в панелях форма не нужна
  let modal = null;
  // open('implant') — с выбранной услугой; open('', 'about', 'kids') — описание направления; open('', 'cats') — список направлений
  async function open(serviceId, screen, groupId) {
    const look = await design;
    if (!modal) modal = new Booking(document.body.appendChild(document.createElement('div')), false, false, look);
    modal.open(serviceId, screen, groupId);
  }
  globalThis.Booking = { open };
  document.addEventListener('click', (e) => {
    const button = e.target.closest?.('[data-booking], [data-booking-group]');
    if (!button) return;
    e.preventDefault();
    if (button.dataset.bookingGroup) open('', 'about', button.dataset.bookingGroup); else open(button.dataset.booking);
  });
  // Первый вход на сайт: спрашиваем язык, потом показываем направления. Второй раз не спрашиваем
  function welcome() {
    if (!CFG.welcome || document.documentElement.hasAttribute('data-booking-off') || document.querySelector('[data-booking-inline="start"]')) return; // такая форма сама начинается с языка
    try {
      if (localStorage.getItem('bookingWelcome') || localStorage.getItem('lang')) return;
      localStorage.setItem('bookingWelcome', '1');
    } catch { return; } // браузер запретил запоминать — не спрашиваем каждый раз заново
    open('', CFG.languages.length > 1 ? 'lang' : FIRST);
  }
  const start = async () => { const look = await design; document.querySelectorAll('[data-booking-inline]').forEach((el) => new Booking(el, true, el.dataset.bookingInline === 'start', look)); };
  window.addEventListener('load', () => setTimeout(welcome, 500));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
