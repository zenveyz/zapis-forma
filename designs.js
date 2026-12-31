// ===== ДИЗАЙНЫ ФОРМЫ =====
// Дизайн и цвет выбирает владелец в панели (admin.html → «Дизайн»), первый запуск — design и designColor в config.js.
//   classic — прежний вид (цвета в config.js → theme), chat — переписка, screens — цветные экраны, ticket — талон, wheel — колесо
// Логика записи общая для всех, она в booking.js. Здесь только внешний вид и порядок экранов.
globalThis.BookingDesigns = (() => {
  const TEXT = {
    ru: {
      hello: 'Здравствуйте! Помогу записаться.', askCat: 'Что вас беспокоит?', askItem: 'Что именно нужно?', askDay: 'Когда вам удобно?', askTime: '{date}. Во сколько?', askName: 'Как вас зовут?', askPhone: 'Ваш номер телефона?', askCheck: 'Проверьте, всё верно?',
      yes: 'Да, записаться', edit: 'Изменить', editHint: 'Чтобы исправить, нажмите на свой ответ.', otherDay: 'Другой день', hide: 'Скрыть календарь', today: 'Сегодня', tomorrow: 'Завтра', extra: 'Отдельно оплачивается: {list}',
      ticket: 'Талон на приём', service: 'Услуга', when: 'Когда', stamp: 'Ждёт ответа', thanks: 'Спасибо, {name}!', scroll: 'Прокрутите до нужного', tgAnswer: 'Получить ответ в Telegram', newOne: 'Записать ещё раз', free: 'Когда придёте?', who: 'Кого записать?', empty: 'пока не выбрано'
    },
    uz: {
      hello: 'Assalomu alaykum! Yozilishga yordam beraman.', askCat: 'Sizni nima bezovta qilyapti?', askItem: 'Aynan nima kerak?', askDay: 'Sizga qachon qulay?', askTime: '{date}. Soat nechada?', askName: 'Ismingiz nima?', askPhone: 'Telefon raqamingiz?', askCheck: 'Tekshiring, hammasi to‘g‘rimi?',
      yes: 'Ha, yozilaman', edit: 'O‘zgartirish', editHint: 'Tuzatish uchun javobingizni bosing.', otherDay: 'Boshqa kun', hide: 'Kalendarni yopish', today: 'Bugun', tomorrow: 'Ertaga', extra: 'Alohida to‘lanadi: {list}',
      ticket: 'Qabul taloni', service: 'Xizmat', when: 'Qachon', stamp: 'Javob kutilmoqda', thanks: 'Rahmat, {name}!', scroll: 'Keraklisigacha aylantiring', tgAnswer: 'Javobni Telegram’da olish', newOne: 'Yana yozilish', free: 'Qachon kelasiz?', who: 'Kimni yozamiz?', empty: 'hali tanlanmagan'
    },
    en: {
      hello: 'Hello! I’ll help you book a visit.', askCat: 'What brings you in?', askItem: 'What exactly do you need?', askDay: 'When suits you?', askTime: '{date}. What time?', askName: 'What’s your name?', askPhone: 'Your phone number?', askCheck: 'Is everything correct?',
      yes: 'Yes, book it', edit: 'Change', editHint: 'To fix something, tap your answer.', otherDay: 'Another day', hide: 'Hide calendar', today: 'Today', tomorrow: 'Tomorrow', extra: 'Charged separately: {list}',
      ticket: 'Visit ticket', service: 'Service', when: 'When', stamp: 'Awaiting reply', thanks: 'Thank you, {name}!', scroll: 'Scroll to the one you need', tgAnswer: 'Get the reply in Telegram', newOne: 'Book another visit', free: 'When will you come?', who: 'Who is the visit for?', empty: 'not chosen yet'
    }
  };

  const font = (family) => `https://fonts.googleapis.com/css2?family=${family}&display=swap`;

  // ---------- Общие детали ----------
  const plane = '<svg viewBox="0 0 24 24" class="fill" aria-hidden="true"><path d="M19.2 4.4 2.9 10.7c-1.1.4-1.1 1.1-.2 1.3l4.1 1.3 1.6 4.8c.2.5.1.7.6.7.4 0 .6-.2.8-.4l2-2 4.2 3.1c.8.4 1.3.2 1.5-.7l2.8-13.1c.3-1.1-.4-1.7-1.1-1.3ZM17.1 7.4l-7.8 7.1-.3 3.3-1.6-4.8 9.2-5.8c.4-.3.8-.1.5.2Z"/></svg>';

  // День словами: «Завтра, 30 декабря» или «Чт, 31 декабря»
  function dayName(b, date, short = false) {
    const ahead = b.h.core.dayNumber(date) - b.h.core.dayNumber(b.h.core.now().date);
    const word = ahead === 0 ? b.t('today') : ahead === 1 ? b.t('tomorrow') : b.t('weekdays').split(' ')[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7];
    return short && ahead < 2 ? word : `${word}, ${b.day(date)}`;
  }
  // Ближайшие дни, на которые можно записаться
  function openDays(b, count) {
    const { core, CFG } = b.h; const first = core.dayNumber(core.now().date); const list = [];
    for (let n = 0; n <= CFG.maxDaysAhead && list.length < count; n++) {
      const date = new Date((first + n) * 86400000).toISOString().slice(0, 10);
      if (core.slots(date).length) list.push(date);
    }
    return list;
  }
  const freeTimes = (b) => (b.date ? b.h.core.slots(b.date).filter((time) => !b.busy.has(time)) : []);
  const button = (b, action, label, cls = '', off = false) => `<button type="button" class="${cls}" data-do="${action}" ${off ? 'disabled' : ''}>${label}</button>`;
  const go = (b, label, off = false) => `<button type="button" class="main" data-do="next" ${off ? 'disabled' : ''}>${b.h.esc(label)}</button>`;
  const send = (b, label) => `<button type="submit" class="main" ${b.sending ? 'disabled' : ''}>${b.h.esc(b.t(b.sending ? 'sending' : label))}</button>`;
  const notice = (b) => (b.notice ? `<p class="alert" role="alert">${b.h.esc(b.notice)}</p>` : '');
  const failed = (b) => `<p class="alert" role="alert">${b.h.esc(b.alert)}</p>`;
  // Что в списке только с ценой (например, анестезия)
  function extra(b) {
    const list = b.h.CFG.services[b.cat].items.filter((s) => s.priceOnly).map((s) => `${b.h.core.text(s.name, b.lang)}, ${b.priceLabel(s)}`);
    return `<p class="note">${list.length ? `${b.h.esc(b.t('extra', { list: list.join('; ') }))}. ` : ''}${b.h.esc(b.t('priceNote'))}</p>`;
  }
  const about = (b) => b.h.esc(b.h.core.text(b.h.CFG.services[b.cat].about, b.lang));
  const title = (b) => b.h.esc(b.h.core.text(b.h.CFG.services[b.cat].title, b.lang));
  const items = (b) => b.h.bookable(b.h.CFG.services[b.cat]);
  const chosen = (b) => b.h.core.service(b.id);
  const sale = (b) => (b.h.CFG.discount ? b.h.esc(b.t('discount', { n: b.h.CFG.discount })) : '');
  const count = (b) => `<div class="count"><button type="button" data-do="people|-1" aria-label="${b.h.esc(b.t('less'))}" ${b.people < 2 ? 'disabled' : ''}>−</button><output>${b.people}</output><button type="button" data-do="people|1" aria-label="${b.h.esc(b.t('more'))}" ${b.people > 9 ? 'disabled' : ''}>+</button></div>`;
  const peopleNote = (b) => b.h.esc(b.t('peopleNote', { base: b.money(chosen(b).price), p: b.money(chosen(b).extraPerson) }));
  const times = (b) => {
    if (b.loading) return `<p class="note">${b.h.esc(b.t('loading'))}</p>`;
    const list = freeTimes(b);
    return list.length ? `<div class="hours">${list.map((time) => `<button type="button" data-do="time|${time}" aria-pressed="${time === b.time}">${time}</button>`).join('')}</div>` : `<p class="note">${b.h.esc(b.t('noTimes'))}</p>`;
  };
  // Верхняя строка: «назад», язык и крестик
  function tools(b, back = true) {
    const { esc, icon, CFG } = b.h; const prev = back && b.before();
    const names = { ru: 'Рус', uz: 'O‘zb', en: 'Eng' };
    const lang = CFG.languages.length > 1 && b.screen !== 'lang' ? `<select class="lng" data-lang aria-label="${esc(b.t('language'))}">${CFG.languages.map((l) => `<option value="${l}" ${l === b.lang ? 'selected' : ''}>${names[l] || l.toUpperCase()}</option>`).join('')}</select>` : '';
    return `${prev ? `<button type="button" class="sq back" data-do="go|${prev}" aria-label="${esc(b.t('back'))}">${icon('m14 6-6 6 6 6')}</button>` : ''}<span class="gap"></span>${lang}${b.inline ? '' : `<button type="button" class="sq" data-do="close" aria-label="${esc(b.t('close'))}">${icon('M6 6l12 12M18 6 6 18')}</button>`}`;
  }
  // Кнопки последнего экрана: Telegram, картинка, новая запись
  function finish(b, saveLabel = 'save') {
    const { esc } = b.h; const link = b.doneInfo().telegramLink;
    return `<div class="foot">${link ? `<a class="main" href="${esc(link)}" target="_blank" rel="noopener">${plane}${esc(b.t('tgAnswer'))}</a>` : ''}
      <div class="pair">${button(b, 'save', esc(b.t(saveLabel)), 'quiet')}${button(b, 'close', esc(b.t(b.inline ? 'newOne' : 'ok')), 'quiet')}</div></div>${b.photoBox()}`;
  }
  const doneNote = (b) => b.h.esc(b.t(b.h.DEMO ? 'demo' : b.doneInfo().telegramLink ? 'tgText' : 'doneText'));

  // Стили, общие для всех четырёх
  const BASE = `
    .dz { width: 100%; max-width: 440px; margin: auto; } dialog.dz { max-width: none; width: min(440px, calc(100vw - 24px)); height: min(800px, calc(100dvh - 24px)); border-radius: 32px; }
    .dz .panel { position: relative; height: min(800px, calc(100dvh - 64px)); min-height: 560px; border: 0; border-radius: 32px; overflow: hidden; background: var(--bg); color: var(--ink); font: 500 17px/1.4 var(--text); box-shadow: 0 30px 60px -30px #0007; }
    dialog.dz .panel { height: auto; min-height: 0; border-radius: 0; }
    .dz #h { outline: none; } .dz h2 { text-wrap: balance; } .dz .scroll { flex: 1; min-height: 0; overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
    .dz button, .dz select, .dz a.main { -webkit-tap-highlight-color: transparent; touch-action: manipulation; } .dz :focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
    .dz .bar { all: unset; display: flex; align-items: center; gap: 8px; min-height: 44px; } .dz .gap { flex: 1; }
    .dz .sq { display: grid; place-items: center; flex: none; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 14px; background: none; color: inherit; } .dz .sq svg { width: 24px; height: 24px; } .dz .back { margin-inline-start: -10px; }
    .dz .lng { height: 44px; padding: 0 10px; border: 0; border-radius: 14px; background: transparent; color: inherit; font: 600 15px var(--text); cursor: pointer; } .dz .lng option { background: #fff; color: #111; }
    .dz .main { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; min-height: 58px; padding: 8px 18px; border: 0; border-radius: var(--round); background: var(--go); color: var(--on-go); font: 700 17px/1.2 var(--text); text-align: center; text-decoration: none; transition: transform .15s; }
    .dz .main:active, .dz .tap:active { transform: scale(.98); } .dz .main:disabled { opacity: .45; } .fill { fill: currentColor; }
    .dz .quiet { flex: 1; min-height: 48px; padding: 0 8px; border: 0; background: none; color: inherit; font: 600 15px/1.2 var(--text); text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; } .dz .pair { display: flex; }
    .dz .note { color: var(--soft-text); font-size: 15px; } .dz .foot { flex: none; padding: 12px 18px calc(12px + env(safe-area-inset-bottom)); }
    .dz .hours { display: grid; grid-template-columns: repeat(auto-fill, minmax(74px, 1fr)); gap: 8px; } .dz .hours button { min-height: 50px; padding: 0; font: 700 17px var(--text); }
    .dz .count { display: flex; align-items: center; justify-content: center; gap: 18px; } .dz .count output { min-width: 60px; font: 700 48px/1 var(--title); text-align: center; } .dz .count button, .dz .count button:last-child { width: 58px; height: 58px; border: 2px solid currentColor; border-radius: 50%; background: none; color: inherit; font: 600 26px/1 var(--text); }
    .dz .fields { grid-template-columns: minmax(0, 1fr); gap: 14px; } .dz .field { color: inherit; font: 600 15px/1.35 var(--text); letter-spacing: 0; text-transform: none; } .dz .field small { color: var(--soft-text); }
    .dz .field input, .dz textarea { min-height: 56px; margin-top: 6px; border: 2px solid var(--line); border-radius: 16px; background: var(--field); color: inherit; font: 600 18px/1.35 var(--text); } .dz textarea { min-height: 76px; font-size: 16px; } .dz .field [aria-invalid=true] { border-color: var(--bad); }
    .dz ::placeholder { color: var(--soft-text); font-weight: 500; opacity: .8; }
    .dz .err { color: var(--bad); font-weight: 600; } .dz .consent { color: inherit; font-size: 15px; line-height: 1.4; } .dz .consent a { color: inherit; } .dz .consent input { accent-color: var(--go); } .dz .alert { margin: 0 0 12px; font-weight: 600; } .dz .alert:empty { display: none; }
    .dz .cal { border-radius: 20px; color: #1b1f24; --dark: #1b1f24; --on-dark: #fff; --tint: #eceff1; --off: #8b949b; --soft-text: #59636b; --line: #dde2e5; } .dz .cal h3 { font: 700 19px var(--text); } .dz .photo { background: var(--bg); color: inherit; }
    @media (max-width: 640px) { .dz, .dz .panel { max-width: none; border-radius: 0; } .dz .panel { height: calc(100dvh - var(--over, 0px)); min-height: 0; box-shadow: none; } .inline.dz:not(.start) .panel { height: 640px; border-radius: 28px; } dialog.dz { width: 100vw; height: 100dvh; border-radius: 0; } dialog.dz .panel { height: 100dvh; } }
    @media (prefers-reduced-motion: no-preference) { .dz .fresh { animation: dz-in .35s cubic-bezier(.2, .8, .2, 1) backwards; } @keyframes dz-in { from { opacity: 0; transform: translateY(14px); } } }
  `;

  // ================= 2. ПЕРЕПИСКА =================
  const chat = {
    name: 'Переписка', about: 'Запись идёт как чат: вопрос и готовые ответы. Привычно тем, кто живёт в Telegram.',
    steps: ['day', 'time', 'name', 'phone', 'check'],
    fontUrl: font('Nunito:wght@600;700;800'), text: 'Nunito, "Segoe UI", system-ui, sans-serif', title: 'Nunito, "Segoe UI", system-ui, sans-serif', round: '29px',
    colors: [
      { name: 'Малиновый', p: '#c2185b', bg: '#fff6f8', ink: '#451427', soft: '#7d4459', line: '#f3d3dc', edge: '#d9628d', word: '#a3134c', outer: '#f9d9e1' },
      { name: 'Фиолетовый', p: '#5b34c4', bg: '#f7f4ff', ink: '#24124f', soft: '#62558a', line: '#e0d8f7', edge: '#9b82e0', word: '#4b26b5', outer: '#ddd3fa' },
      { name: 'Синий', p: '#1f5fd0', bg: '#f3f7ff', ink: '#10234d', soft: '#52648c', line: '#d5e1f7', edge: '#6289d8', word: '#1a4fae', outer: '#d5e2fa' },
      { name: 'Зелёный', p: '#137a54', bg: '#f2faf6', ink: '#0c3b2e', soft: '#4a6e60', line: '#cfe8dc', edge: '#46966f', word: '#0f6646', outer: '#cfe8dc' }
    ],
    vars: (c) => ({ '--go': c.p, '--on-go': '#fff', '--dark': c.p, '--on-dark': '#fff', '--field': '#fff', '--edge': c.edge, '--word': c.word, '--focus': c.ink, '--bad': '#a3150b' }),
    css: `
      .chat .who { display: flex; align-items: center; gap: 10px; flex: none; padding: calc(12px + env(safe-area-inset-top)) 12px 12px 18px; background: #fff; border-bottom: 1px solid var(--line); } .who i { display: grid; place-items: center; flex: none; width: 42px; height: 42px; border-radius: 50%; background: var(--go); color: #fff; } .who i svg { width: 24px; height: 24px; } .who b { flex: 1; font-weight: 800; line-height: 1.2; } .who .gap { display: none; }
      .chat .scroll { display: flex; flex-direction: column; gap: 10px; padding: 16px 18px calc(18px + env(safe-area-inset-bottom)); } .chat .scroll > * { flex: none; }
      .q { align-self: flex-start; max-width: 88%; padding: 12px 16px; border-radius: 6px 20px 20px 20px; background: #fff; box-shadow: 0 2px 0 var(--line); font-weight: 600; } .q small { display: block; margin-top: 4px; color: var(--soft-text); font-size: 15px; }
      .me { align-self: flex-end; max-width: 88%; min-height: 44px; padding: 10px 16px; border: 0; border-radius: 20px 20px 6px 20px; background: var(--go); color: #fff; font: 700 17px/1.35 var(--text); text-align: start; }
      .chat .opts { display: grid; gap: 9px; margin-top: auto; padding-top: 8px; } .chat .opts.now { margin-top: 0; }
      .chat .opts > button:not(.main), .chat .hours button { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 12px; min-height: 52px; padding: 9px 18px; border: 2px solid var(--edge); border-radius: 26px; background: #fff; color: var(--word); font: 800 17px/1.25 var(--text); text-align: start; } .chat .opts small { font-size: 15px; font-weight: 700; color: var(--soft-text); } .chat .hours button { justify-content: center; padding: 0; } .chat .opts > button:active, .chat .hours button:active, .chat [aria-pressed=true] { background: var(--go) !important; color: #fff !important; }
      .chat .field input, .chat textarea { border-color: var(--edge); } .chat .count { padding: 12px 0; color: var(--word); } .chat .ticket { width: 100%; box-shadow: 0 2px 0 var(--line); border-color: var(--line); } .chat dd a { color: var(--word); } .chat .foot { background: #fff; border-top: 1px solid var(--line); } .chat .code { background: var(--line); }
    `,
    view(b) {
      const { esc, icon, ICONS, core, CFG } = b.h;
      const ask = {
        lang: () => esc(b.langAsk()), cats: () => esc(b.t('askCat')), items: () => `${about(b)}<br>${esc(b.t('askItem'))}`, people: () => `${esc(b.t('people'))}<small>${peopleNote(b)}</small>`,
        day: () => esc(b.t('askDay')), time: () => esc(b.t('askTime', { date: dayName(b, b.date) })), name: () => esc(b.t('askName')), phone: () => esc(b.t('askPhone'))
      };
      const mine = {
        lang: () => esc(b.langName(b.lang)), cats: () => title(b), items: () => esc(core.text(chosen(b).name, b.lang)), people: () => String(b.people), day: () => esc(dayName(b, b.date, true)), time: () => b.time,
        name: () => esc([b.form.firstName, b.form.lastName].filter(Boolean).join(' ')), phone: () => esc([b.form.phone, b.form.email, b.form.notes].filter(Boolean).join(', '))
      };
      const done = b.screen === 'done'; const flow = b.flow(); const past = done ? [] : flow.slice(0, flow.indexOf(b.screen));
      const history = past.map((s) => `<p class="q">${ask[s]()}</p><button type="button" class="me" data-do="go|${s}" aria-label="${mine[s]()}. ${esc(b.t('edit'))}">${mine[s]()}</button>`).join('');
      const hello = b.screen === 'lang' ? '' : `<p class="q">${esc(b.t('hello'))}${CFG.discount ? ` ${sale(b)}.` : ''}</p>`;
      const F = CFG.fields;
      const opts = {
        lang: () => CFG.languages.map((l) => button(b, `lang|${l}`, esc(b.langName(l)))).join(''),
        cats: () => CFG.services.map((g, i) => button(b, `cat|${i}`, esc(core.text(g.title, b.lang)))).join(''),
        items: () => items(b).map((s) => button(b, `service|${esc(s.id)}`, `${esc(core.text(s.name, b.lang))}<small>${esc(b.priceLabel(s))}</small>`)).join('') + extra(b),
        people: () => count(b) + go(b, `${b.t('next')}: ${b.total(chosen(b))}`),
        day: () => (b.allDays ? b.calendar() : openDays(b, 5).map((date) => button(b, `date|${date}`, esc(dayName(b, date)))).join('')) + button(b, 'days', esc(b.t(b.allDays ? 'hide' : 'otherDay'))),
        time: () => times(b) + button(b, 'go|day', esc(b.t('otherDay'))),
        name: () => `<form novalidate class="fields">${b.field('firstName', 'text', 'given-name', true)}${b.field('lastName', 'text', 'family-name', F.lastName)}<button type="submit" class="main">${esc(b.t('next'))}</button></form>`,
        phone: () => `<form novalidate class="fields">${b.field('phone', 'tel', 'tel', true)}${b.field('email', 'email', 'email', F.email)}${b.field('notes', 'textarea', '', F.notes)}<button type="submit" class="main">${esc(b.t('next'))}</button></form>`,
        check: () => `<form novalidate class="fields">${b.consentBox()}${failed(b)}${send(b, 'yes')}</form>`
      };
      const head = `<div class="who"><i>${icon(ICONS.tooth)}</i><b>${esc(core.text(CFG.clinic.name, b.lang))}</b>${tools(b, false)}</div>`;
      if (done) return `${head}<div class="scroll"><p class="q fresh" id="h" tabindex="-1"><b>${esc(b.t('done'))}</b><small>${doneNote(b)}</small></p><div class="fresh">${b.ticket()}</div></div>${finish(b)}`;
      const now = b.screen === 'check'
        ? `${esc(b.t('askCheck'))}<br><b>${esc(core.text(chosen(b).name, b.lang))}<br>${esc(dayName(b, b.date))}, ${b.time}</b><br>${esc(b.total(chosen(b)))}<small>${esc(b.t('editHint'))}</small>` : ask[b.screen]();
      return `${head}<div class="scroll">${hello}${history}${notice(b)}<p class="q ${b.isNew ? 'fresh' : ''}" id="h" tabindex="-1">${now}</p><div class="opts ${b.isNew ? 'fresh' : ''} ${['name', 'phone', 'check'].includes(b.screen) ? 'now' : ''}">${opts[b.screen]()}</div></div>`;
    },
    // Показываем последний вопрос: он не должен уехать за верхний край, даже если ответов много
    after(b) {
      const box = b.root.querySelector('.scroll'); const q = b.root.getElementById('h');
      if (b.screen !== 'done') box.scrollTop = Math.min(box.scrollHeight, q.offsetTop - box.offsetTop - 14);
      if (b.isNew && ['name', 'phone'].includes(b.screen)) b.root.querySelector('form input')?.focus({ preventScroll: true });
    }
  };

  // ================= 6. ЦВЕТНЫЕ ЭКРАНЫ =================
  const screens = {
    name: 'Цветные экраны', about: 'Один вопрос огромными буквами на весь экран, каждый шаг своего цвета. Легко читать.',
    steps: ['when', 'form'],
    fontUrl: font('Montserrat:wght@600;700;800'), text: 'Montserrat, "Segoe UI", system-ui, sans-serif', title: 'Montserrat, "Segoe UI", system-ui, sans-serif', round: '0px',
    // Цвета по шагам: язык, услуга, время, данные, готово
    colors: [
      { name: 'Яркий', set: ['#ffd84d', '#ff9d6c', '#8fd3ff', '#d9c2ff', '#a8e6a1'], outer: '#e9ebee' },
      { name: 'Море', set: ['#c9f0ee', '#7fd8d4', '#9cc9ff', '#c5d4ff', '#a5ecc8'], outer: '#e4eeee' },
      { name: 'Ягоды', set: ['#ffe0ea', '#ff9fbb', '#d4b5ff', '#ffc9a3', '#b9e6c0'], outer: '#f0e6ea' },
      { name: 'Спокойный', set: ['#ecebe4', '#dfe3d5', '#cfdfe8', '#e3d9ea', '#d3e8d4'], outer: '#f2f2ef' }
    ],
    page: (c, screen) => c.set[{ lang: 0, cats: 1, items: 1, people: 1, when: 2, form: 3, done: 4 }[screen]],
    vars: () => ({ '--ink': '#14181f', '--soft-text': '#2e3640', '--line': '#14181f', '--go': '#14181f', '--on-go': '#fff', '--dark': '#14181f', '--on-dark': '#fff', '--field': '#ffffffb8', '--focus': '#14181f', '--bad': '#8f0f06' }),
    css: `
      .screens .panel { transition: background-color .45s; } .screens .topline { flex: none; padding: calc(12px + env(safe-area-inset-top)) 20px 0; } .steps { display: flex; gap: 5px; } .steps i { flex: 1; height: 4px; border-radius: 4px; background: #14181f33; } .steps .on { background: #14181f; }
      .screens .scroll { display: flex; flex-direction: column; padding: 8px 20px 20px; } .screens .scroll > * { flex: none; } .screens h2 { margin: 0 0 12px; font: 800 clamp(34px, 10.5vw, 42px)/1.04 var(--title); letter-spacing: -1.2px; overflow-wrap: break-word; } .screens .lead { margin-bottom: 20px; font-size: 16px; font-weight: 600; }
      .screens .list { margin-top: auto; } .screens .list > button, .screens .list > div:not(.cal) { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 2px 14px; width: 100%; min-height: 60px; padding: 13px 0; border: 0; border-top: 2px solid #14181f; background: none; color: inherit; font: 700 20px/1.2 var(--text); text-align: start; }
      .screens .list small { font: 600 15px/1.3 var(--text); } .screens .list > button:has(svg) { flex-wrap: nowrap; } .screens .list > button > svg { width: 24px; height: 24px; } .screens .list .hours, .screens .list .note { flex-basis: 100%; padding-top: 12px; } .screens .hours button { border: 0; background: #ffffffa8; } .screens .hours [aria-pressed=true] { background: #14181f; color: #fff; }
      .screens .cal { margin: 4px 0 14px; } .screens .foot { padding: 0; } .screens .foot > .main { min-height: 76px; padding-bottom: calc(8px + env(safe-area-inset-bottom)); font-size: 19px; } .screens .foot .pair { padding: 6px 12px calc(6px + env(safe-area-inset-bottom)); } .screens .foot .main + .pair { padding-top: 6px; }
      .screens .field input, .screens textarea { border-radius: 0; } .screens .count { margin: auto 0; } .screens .clock { margin-top: auto; padding-top: 16px; font: 800 clamp(58px, 19vw, 76px)/1 var(--title); letter-spacing: -3px; } .screens .date { margin: 8px 0 18px; font-size: 21px; font-weight: 700; } .screens .list + .note, .screens .note { font-weight: 600; } .screens .done-list { margin-top: 0; } .screens .done-list div { font-size: 18px; min-height: 0; } .screens a:not(.main) { color: inherit; } .screens .photo { background: #fff; }
    `,
    view(b) {
      const { esc, core, CFG, NEXT } = b.h; const flow = b.flow().filter((s) => s !== 'lang'); const at = flow.indexOf(b.screen);
      const line = b.screen === 'lang' ? '' : `<div class="steps" role="img" aria-label="${at + 1} / ${flow.length}">${flow.map((s, i) => `<i class="${i <= at ? 'on' : ''}"></i>`).join('')}</div>`;
      const head = `<div class="topline">${line}<div class="bar">${tools(b)}</div></div>`; const f = b.isNew ? 'fresh' : '';
      const page = (heading, body, foot = '', lead = '') => `${head}<div class="scroll"><h2 id="h" tabindex="-1" class="${f}">${heading}</h2>${lead ? `<p class="lead ${f}">${lead}</p>` : ''}${body}</div>${foot ? `<div class="foot">${foot}</div>` : ''}`;
      if (b.screen === 'lang') return page(esc(b.langAsk()), `<div class="list ${f}">${CFG.languages.map((l) => button(b, `lang|${l}`, `${esc(b.langName(l))}${NEXT}`)).join('')}</div>`, '', esc(core.text(CFG.clinic.name, b.lang)));
      if (b.screen === 'cats') return page(esc(b.t('askCat')), `<div class="list ${f}">${CFG.services.map((g, i) => button(b, `cat|${i}`, `<span>${esc(core.text(g.title, b.lang))}</span>${NEXT}`)).join('')}</div>`, '', sale(b));
      if (b.screen === 'items') return page(title(b), `<div class="list ${f}">${items(b).map((s) => button(b, `service|${esc(s.id)}`, `<span>${esc(core.text(s.name, b.lang))}</span><small>${esc(b.priceLabel(s))}</small>`)).join('')}<div>${extra(b)}</div></div>`, '', about(b));
      if (b.screen === 'people') return page(esc(b.t('people')), count(b), go(b, `${b.t('next')}: ${b.total(chosen(b))}`), peopleNote(b));
      if (b.screen === 'when') {
        const near = openDays(b, 4); const days = !b.date || near.includes(b.date) ? near : [b.date, ...near.slice(0, 3)];
        const list = days.map((date) => (date === b.date ? `<div><span>${esc(dayName(b, date))}</span>${times(b)}</div>` : button(b, `date|${date}`, `<span>${esc(dayName(b, date))}</span>${NEXT}`))).join('');
        return page(esc(b.t('askDay')), `${notice(b)}<div class="list ${f}">${b.allDays ? b.calendar() : ''}${list}${button(b, 'days', `<span>${esc(b.t(b.allDays ? 'hide' : 'otherDay'))}</span>${NEXT}`)}</div>`, go(b, b.time ? `${dayName(b, b.date, true)}, ${b.time}` : b.t('heading2'), !b.time));
      }
      if (b.screen === 'form') return `${head}<form novalidate class="scroll" id="f"><h2 id="h" tabindex="-1" class="${f}">${esc(b.t('who'))}</h2><p class="lead">${esc(core.text(chosen(b).name, b.lang))}<br>${esc(dayName(b, b.date))}, ${b.time}<br>${esc(b.total(chosen(b)))}</p><div class="fields">${b.allFields()}${failed(b)}</div></form><div class="foot">${send(b, 'yes').replace('type="submit"', 'type="submit" form="f"')}</div>`;
      const d = b.ticketData(); const row = Object.fromEntries(d.rows.map(([k, , v]) => [k, v]));
      return `${head}<div class="scroll"><h2 id="h" tabindex="-1" class="${f}">${esc(b.t('thanks', { name: (b.form.firstName || '').trim() }))}</h2><p class="lead">${doneNote(b)}</p><div class="clock">${d.time}</div><div class="date">${esc(d.date)}</div>
        <div class="list done-list"><div><span>${esc(d.service)}</span><small>${esc(row.price)}</small></div><div>${b.mapLink(row.address)}</div><div><span>${esc(b.t('waiting'))}</span>${row.code ? `<small>${esc(b.t('tgCode'))} ${esc(row.code)}</small>` : ''}</div></div></div>${finish(b)}`;
    }
  };

  // ================= 7. ТАЛОН =================
  const ticket = {
    name: 'Талон', about: 'Талон на приём виден с первого экрана и заполняется с каждым ответом. В конце его можно сохранить.',
    steps: ['when', 'form'],
    fontUrl: font('Onest:wght@400;500;600;700'), text: 'Onest, "Segoe UI", system-ui, sans-serif', title: 'Onest, "Segoe UI", system-ui, sans-serif', round: '18px',
    colors: [
      { name: 'Зелёный', p: '#0f5c46', bg: '#e7f2ec', ink: '#0c3b2e', soft: '#48695e', line: '#bcd6ca', go: '#ff7a45', on: '#2b0d00', stamp: '#b0400e', outer: '#0f5c46' },
      { name: 'Синий', p: '#1d4382', bg: '#e8eff9', ink: '#12294f', soft: '#4b5f85', line: '#bccde8', go: '#ffc23d', on: '#2b1d00', stamp: '#855600', outer: '#1d4382' },
      { name: 'Сливовый', p: '#6a2452', bg: '#f7ebf2', ink: '#3d1230', soft: '#77506a', line: '#e2c3d5', go: '#f2a93b', on: '#2b1700', stamp: '#8a5200', outer: '#6a2452' },
      { name: 'Графит', p: '#2b3036', bg: '#eceeef', ink: '#1c2024', soft: '#555e66', line: '#c8ced2', go: '#7fd67a', on: '#0d2b0b', stamp: '#256f23', outer: '#2b3036' }
    ],
    vars: (c) => ({ '--go': c.go, '--on-go': c.on, '--dark': c.p, '--on-dark': '#fff', '--field': '#fff', '--stamp': c.stamp, '--focus': c.p, '--bad': '#a3150b' }),
    css: `
      .ticket-d .bar { flex: none; padding: calc(4px + env(safe-area-inset-top)) 12px 0 20px; } .ticket-d .name { font-weight: 600; line-height: 1.2; } .ticket-d .back + .name { margin-inline-start: 0; } .ticket-d .name + .gap { display: none; } .ticket-d .name { flex: 1; }
      .ticket-d .scroll { padding: 4px 16px 18px; } .paper { position: sticky; top: 0; z-index: 2; border-radius: 20px; background: #fff; box-shadow: 0 14px 26px -18px var(--ink), 0 -10px 0 var(--bg); } .paper.flat { position: relative; } .paper > b { display: block; padding: 10px 18px; border-radius: 20px 20px 0 0; background: var(--dark); color: #fff; font-weight: 600; }
      .tr { display: block; width: 100%; padding: 10px 18px 11px; border: 0; background: none; color: inherit; font: 600 18px/1.3 var(--text); text-align: start; } .tr small { display: block; color: var(--soft-text); font: 500 14px/1.4 var(--text); } .tr em { font-style: normal; font-weight: 500; font-size: 16px; } .tr.no { color: var(--soft-text); font-weight: 400; font-size: 16px; } button.tr:last-child { border-radius: 0 0 20px 20px; }
      .cut { position: relative; margin: 0 14px; border-top: 3px dotted var(--line); } .cut::before, .cut::after { content: ""; position: absolute; top: -11px; width: 20px; height: 20px; border-radius: 50%; background: var(--bg); } .cut::before { left: -24px; } .cut::after { right: -24px; }
      .ticket-d h2 { margin: 20px 2px 4px; font: 700 25px/1.2 var(--title); } .ticket-d .lead { margin: 0 2px 4px; color: var(--soft-text); font-size: 16px; } .ticket-d .list { display: grid; gap: 8px; margin-top: 12px; }
      .ticket-d .list > button { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1px 14px; min-height: 58px; padding: 11px 16px; border: 0; border-radius: 16px; background: #fff; color: inherit; font: 600 17px/1.3 var(--text); text-align: start; } .ticket-d .list small { color: var(--soft-text); font: 500 15px/1.35 var(--text); } .ticket-d .list svg { color: var(--soft-text); }
      .ticket-d .days { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 14px 0; } .ticket-d .days button { min-height: 64px; padding: 4px 2px; border: 0; border-radius: 16px; background: #fff; color: inherit; font: 500 14px/1.25 var(--text); } .days b { display: block; font-size: 20px; font-weight: 700; } .ticket-d .hours button { border: 0; border-radius: 14px; background: #fff; color: inherit; font-weight: 600; } .ticket-d .days [aria-pressed=true], .ticket-d .hours [aria-pressed=true] { background: var(--dark); color: #fff; }
      .ticket-d .count { margin: 26px 0; } .ticket-d .fields { margin-top: 14px; } .ticket-d .cal { margin: 14px 0; } .ticket-d .quiet.wide { width: 100%; } .ticket-d .foot { background: linear-gradient(transparent, var(--bg) 14px); }
      .stamp { position: absolute; right: 14px; bottom: 16px; padding: 5px 12px; border: 3px solid var(--go); border-radius: 10px; background: #fff; color: var(--stamp); font-weight: 700; font-size: 15px; transform: rotate(-7deg); } .paper.full .tr { padding-block: 7px; } .paper.full a { display: block; color: inherit; font-size: 16px; }
      @media (prefers-reduced-motion: no-preference) { .stamp { animation: stamp .45s .35s cubic-bezier(.2, 1.4, .4, 1) backwards; } @keyframes stamp { from { opacity: 0; transform: rotate(-22deg) scale(2.2); } } .tr.just span { animation: dz-in .4s backwards; } }
    `,
    view(b) {
      const { esc, core, CFG, NEXT } = b.h; const f = b.isNew ? 'fresh' : ''; const s = chosen(b);
      const head = `<div class="bar">${tools(b).replace('<span class="gap"></span>', `<span class="name">${esc(core.text(CFG.clinic.name, b.lang))}</span>`)}</div>`;
      if (b.screen === 'done') {
        const d = b.ticketData(); const row = (label, value) => `<div class="tr"><small>${esc(label)}</small>${value}</div>`;
        return `${head}<div class="scroll"><div class="paper flat full"><b>${esc(b.t('ticket'))}</b>${row(b.t('service'), `${esc(d.service)}<br><em>${esc(b.total(s))}</em>`)}<div class="cut"></div>${row(b.t('when'), `${esc(d.date)}, ${d.time}`)}
          ${d.rows.filter(([k]) => k !== 'price').map(([k, label, v]) => row(label, k === 'address' ? b.mapLink(v) : esc(v))).join('')}<span class="stamp">${esc(b.t('stamp'))}</span></div><h2 id="h" tabindex="-1">${esc(b.t('done'))}</h2><p class="lead">${doneNote(b)}</p></div>${finish(b)}`;
      }
      const none = `<span>${esc(b.t('empty'))}</span>`;
      const paper = b.screen === 'lang' ? '' : `<div class="paper ${b.screen === 'form' ? 'flat' : ''}"><b>${esc(b.t('ticket'))}</b><button type="button" class="tr ${s ? '' : 'no'} ${b.isNew && ['when', 'people'].includes(b.screen) ? 'just' : ''}" data-do="go|${s ? 'items' : 'cats'}"><small>${esc(b.t('service'))}</small>${s ? `<span>${esc(core.text(s.name, b.lang))}, <em>${esc(b.total(s))}</em></span>` : none}</button><div class="cut"></div>
        <button type="button" class="tr ${b.time ? '' : 'no'} ${b.isNew && b.screen === 'form' ? 'just' : ''}" data-do="go|when" ${s ? '' : 'disabled'}><small>${esc(b.t('when'))}</small>${b.date && (b.time || b.screen === 'when') ? `<span>${esc(dayName(b, b.date))}${b.time ? `, ${b.time}` : ''}</span>` : none}</button></div>`;
      const page = (heading, body, foot = '', lead = '') => `${head}<div class="scroll">${paper}<h2 id="h" tabindex="-1" class="${f}">${heading}</h2>${lead ? `<p class="lead ${f}">${lead}</p>` : ''}${body}</div>${foot ? `<div class="foot">${foot}</div>` : ''}`;
      if (b.screen === 'lang') return page(esc(b.langAsk()), `<div class="list ${f}">${CFG.languages.map((l) => button(b, `lang|${l}`, `${esc(b.langName(l))}${NEXT}`)).join('')}</div>`);
      if (b.screen === 'cats') return page(esc(b.t('askCat')), `<div class="list ${f}">${CFG.services.map((g, i) => button(b, `cat|${i}`, `<span>${esc(core.text(g.title, b.lang))}</span>${NEXT}`)).join('')}</div>`, '', sale(b));
      if (b.screen === 'items') return page(title(b), `<div class="list ${f}">${items(b).map((x) => button(b, `service|${esc(x.id)}`, `<span>${esc(core.text(x.name, b.lang))}</span><small>${esc(b.priceLabel(x))}</small>`)).join('')}${extra(b)}${button(b, 'go|cats', `<span>${esc(b.t('category'))}</span>${NEXT}`)}</div>`, '', about(b));
      if (b.screen === 'people') return page(esc(b.t('people')), count(b), go(b, b.t('next')), peopleNote(b));
      if (b.screen === 'when') {
        const near = openDays(b, 4); const days = !b.date || near.includes(b.date) ? near : [...near.slice(0, 3), b.date];
        const week = b.t('weekdays').split(' '); const month = b.t('monthsGen').split(' ');
        const strip = days.map((date) => `<button type="button" data-do="date|${date}" aria-pressed="${date === b.date}" aria-label="${esc(dayName(b, date))}">${esc(week[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7])}<b>${Number(date.slice(8))}</b>${esc(month[Number(date.slice(5, 7)) - 1].slice(0, 3))}</button>`).join('');
        return page(esc(b.t('free')), `${notice(b)}<div class="days">${strip}</div>${b.allDays ? b.calendar() : ''}${times(b)}${button(b, 'days', esc(b.t(b.allDays ? 'hide' : 'otherDay')), 'quiet wide')}`, go(b, b.t('next'), !b.time));
      }
      return `${head}<form novalidate class="scroll" id="f">${paper}<h2 id="h" tabindex="-1" class="${f}">${esc(b.t('who'))}</h2><div class="fields">${b.allFields()}${failed(b)}</div></form><div class="foot">${send(b, 'yes').replace('type="submit"', 'type="submit" form="f"')}</div>`;
    }
  };

  // ================= 12. КОЛЕСО =================
  const ROW = 58; // высота строки колеса
  const spin = (id, list, at, label) => `<div class="wheel" data-wheel="${id}" role="listbox" tabindex="0" aria-label="${label}" data-at="${at}"><div class="pad"></div>${list.map((text, i) => `<button type="button" role="option" tabindex="-1" data-i="${i}" aria-selected="${i === at}">${text}</button>`).join('')}<div class="pad"></div></div>`;
  const wheel = {
    name: 'Колесо', about: 'Строгий чёрно-белый вид и колесо выбора, как в будильнике на телефоне. Для клиник с дорогими услугами.',
    steps: ['when', 'form'],
    fontUrl: font('Onest:wght@300;400;500;600;700'), text: 'Onest, "Segoe UI", system-ui, sans-serif', title: 'Onest, "Segoe UI", system-ui, sans-serif', round: '16px',
    colors: [
      { name: 'Чёрный', bg: '#111111', ink: '#ffffff', soft: '#b0b0b0', line: '#4a4a4a', go: '#ffffff', on: '#111111', field: '#1e1e1e', bad: '#ff9d91', outer: '#000000' },
      { name: 'Ночной синий', bg: '#101c33', ink: '#ffffff', soft: '#b3c1da', line: '#42547a', go: '#ffd166', on: '#1c1400', field: '#1a2946', bad: '#ffa599', outer: '#0a1222' },
      { name: 'Вишнёвый', bg: '#2a0f1c', ink: '#ffffff', soft: '#d6b3c3', line: '#6b3c52', go: '#ffc2d1', on: '#3a0a1d', field: '#3a1828', bad: '#ffab9e', outer: '#1b0811' },
      { name: 'Белый', bg: '#ffffff', ink: '#111111', soft: '#666666', line: '#cfcfcf', go: '#111111', on: '#ffffff', field: '#ffffff', bad: '#a3150b', outer: '#ececec' }
    ],
    vars: (c) => ({ '--go': c.go, '--on-go': c.on, '--dark': c.ink, '--on-dark': c.bg, '--field': c.field, '--focus': c.go, '--bad': c.bad }),
    css: `
      .wheel-d .bar { flex: none; padding: calc(8px + env(safe-area-inset-top)) 16px 0 26px; } .wheel-d .scroll { display: flex; flex-direction: column; padding: 4px 26px 18px; } .wheel-d .scroll > * { flex: none; } .wheel-d h2 { margin: 0 0 4px; font: 500 26px/1.2 var(--title); } .wheel-d .lead { color: var(--soft-text); font-weight: 400; font-size: 16px; } .wheel-d .foot { padding-inline: 26px; }
      .wheels { position: relative; display: flex; gap: 12px; margin: auto 0; } .wheels::before { content: ""; position: absolute; inset: 50% 0 auto; height: ${ROW}px; margin-top: -${ROW / 2}px; border-block: 1px solid var(--line); pointer-events: none; }
      .wheel { flex: 1; min-width: 0; height: ${ROW * 5}px; overflow-y: auto; scroll-snap-type: y mandatory; scrollbar-width: none; overscroll-behavior: contain; -webkit-mask: linear-gradient(transparent, #000 34%, #000 66%, transparent); mask: linear-gradient(transparent, #000 34%, #000 66%, transparent); outline-offset: -3px; } .wheel::-webkit-scrollbar { display: none; } .pad { height: ${ROW * 2}px; }
      .wheel button { display: flex; align-items: center; width: 100%; height: ${ROW}px; padding: 0 2px; border: 0; background: none; color: var(--soft-text); font: 400 18px/1.15 var(--text); text-align: start; scroll-snap-align: center; transition: color .15s; } .wheel [aria-selected=true] { color: var(--ink); font-weight: 600; font-size: 20px; } .wheel[data-wheel=time] { flex: 0 0 92px; } .wheel[data-wheel=time] button { justify-content: flex-end; }
      .live { min-height: 92px; font-size: 16px; font-weight: 400; color: var(--soft-text); } .live b { display: block; margin-bottom: 4px; color: var(--ink); font-size: 20px; font-weight: 600; } .wheel-d .count { margin: auto 0; }
      .wheel-d .fields { margin-top: 18px; } .wheel-d .field { font-weight: 500; } .wheel-d .clock { margin-top: auto; padding-top: 20px; font: 300 78px/1 var(--title); letter-spacing: -2px; } .wheel-d .date { margin: 8px 0 24px; font-size: 21px; } .wheel-d .rows { display: block; margin-bottom: 8px; } .wheel-d .rows div { display: flex; justify-content: space-between; gap: 18px; padding: 12px 0; border-top: 1px solid var(--line); font-weight: 400; font-size: 16px; } .wheel-d .rows span { color: var(--soft-text); flex: none; } .wheel-d .rows b { font-weight: 500; text-align: end; } .wheel-d .rows a { color: inherit; }
    `,
    // Колесо всегда стоит на чём-то, поэтому сразу выбираем первый вариант
    enter(b) {
      if (b.screen === 'items' && !items(b).includes(chosen(b))) { b.id = items(b)[0].id; b.people = 1; b.peopleOk = false; }
      if (b.screen === 'when' && !b.time) b.time = freeTimes(b)[0] || null;
    },
    live(b) {
      if (b.screen === 'cats') return about(b);
      if (b.screen === 'items') return `<b>${b.h.esc(b.priceLabel(chosen(b)))}</b>${extra(b)}`;
      return b.loading ? b.h.esc(b.t('loading')) : b.time ? `<b>${b.h.esc(dayName(b, b.date))}, ${b.time}</b>${b.h.esc(core(b))}` : b.h.esc(b.t('noTimes'));
    },
    view(b) {
      const { esc, core: C, CFG } = b.h; const f = b.isNew ? 'fresh' : ''; const head = `<div class="bar">${tools(b)}</div>`;
      const page = (heading, lead, body, foot) => `${head}<div class="scroll"><h2 id="h" tabindex="-1" class="${f}">${heading}</h2><p class="lead">${lead}</p>${body}</div><div class="foot">${foot}</div>`;
      const live = () => `<div class="live" aria-live="polite">${this.live(b)}</div>`;
      if (b.screen === 'lang') return page(esc(b.langAsk()), esc(C.text(CFG.clinic.name, b.lang)), `<div class="wheels">${spin('lang', CFG.languages.map((l) => esc(b.langName(l))), CFG.languages.indexOf(b.lang), esc(b.t('language')))}</div>`, go(b, b.t('next')));
      if (b.screen === 'cats') return page(esc(b.t('askCat')), sale(b) || esc(b.t('scroll')), `<div class="wheels">${spin('cat', CFG.services.map((g) => esc(C.text(g.title, b.lang))), b.cat, esc(b.t('category')))}</div>${live()}`, go(b, b.t('next')));
      if (b.screen === 'items') return page(title(b), esc(b.t('which')), `<div class="wheels">${spin('service', items(b).map((s) => esc(C.text(s.name, b.lang))), items(b).indexOf(chosen(b)), title(b))}</div>${live()}`, go(b, b.t('next')));
      if (b.screen === 'people') return page(esc(b.t('people')), peopleNote(b), count(b), go(b, `${b.t('next')}: ${b.total(chosen(b))}`));
      if (b.screen === 'when') {
        const days = openDays(b, 99); const free = freeTimes(b);
        return page(esc(b.t('askDay')), esc(b.t('scroll')), `${notice(b)}<div class="wheels">${spin('date', days.map((d) => esc(dayName(b, d, true))), days.indexOf(b.date), esc(b.t('headDay')))}${spin('time', free, free.indexOf(b.time), esc(b.t('heading2')))}</div>${live()}`, go(b, b.t('next'), !b.time));
      }
      if (b.screen === 'form') return `${head}<form novalidate class="scroll" id="f"><h2 id="h" tabindex="-1" class="${f}">${esc(b.t('who'))}</h2><p class="lead">${esc(C.text(chosen(b).name, b.lang))}<br>${esc(dayName(b, b.date))}, ${b.time}<br>${esc(b.total(chosen(b)))}</p><div class="fields">${b.allFields()}${failed(b)}</div></form><div class="foot">${send(b, 'yes').replace('type="submit"', 'type="submit" form="f"')}</div>`;
      const d = b.ticketData();
      return `${head}<div class="scroll"><h2 id="h" tabindex="-1" class="${f}">${esc(b.t('done'))}</h2><p class="lead">${esc(b.t('waiting'))}. ${doneNote(b)}</p><div class="clock">${d.time}</div><div class="date">${esc(d.date)}</div><div class="rows"><div><span>${esc(b.t('service'))}</span><b>${esc(d.service)}</b></div>${d.rows.map(([k, label, v]) => `<div><span>${esc(label)}</span><b>${k === 'address' ? b.mapLink(v) : esc(v)}</b></div>`).join('')}</div></div>${finish(b)}`;
    },
    after(b) { b.root.querySelectorAll('.wheel').forEach((el) => this.bind(b, el)); },
    bind(b, el) {
      const options = () => [...el.querySelectorAll('button')]; let timer; let last = Number(el.dataset.at);
      el.scrollTop = Math.max(0, last) * ROW;
      const mark = () => { const i = Math.max(0, Math.min(options().length - 1, Math.round(el.scrollTop / ROW))); options().forEach((o, n) => { const on = String(n === i); if (o.getAttribute('aria-selected') !== on) o.setAttribute('aria-selected', on); }); return i; };
      const to = (i) => el.scrollTo({ top: i * ROW, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      el.addEventListener('scroll', () => { const i = mark(); clearTimeout(timer); timer = setTimeout(() => { if (i !== last) { last = i; this.pick(b, el, i); } }, 120); }, { passive: true });
      el.addEventListener('click', (e) => { const o = e.target.closest('button'); if (o) to(Number(o.dataset.i)); });
      el.addEventListener('keydown', (e) => { const move = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (move) { e.preventDefault(); to(Math.max(0, Math.min(options().length - 1, mark() + move))); } });
    },
    // Колесо остановилось: запоминаем выбор и меняем только подпись, чтобы не сбить прокрутку
    pick(b, el, i) {
      const id = el.dataset.wheel;
      if (id === 'lang') { b.setLang(b.h.CFG.languages[i]); return b.render(); }
      if (id === 'cat') b.cat = i;
      if (id === 'service') { b.id = items(b)[i].id; b.people = 1; b.peopleOk = false; }
      if (id === 'time') b.time = freeTimes(b)[i] || null;
      if (id === 'date') { b.date = openDays(b, 99)[i]; b.time = null; b.loadBusy(); if (b.loading) this.refresh(b); return undefined; }
      return this.refresh(b, false);
    },
    // Пришёл ответ, какие часы заняты: обновляем только колесо времени
    onBusy(b) { if (b.screen !== 'when') return; const free = freeTimes(b); if (!free.includes(b.time)) b.time = free[0] || null; this.refresh(b); },
    refresh(b, hours = true) {
      const live = b.root.querySelector('.live'); if (live) live.innerHTML = this.live(b);
      const main = b.root.querySelector('.foot .main'); if (main && b.screen === 'when') main.disabled = !b.time;
      const old = hours && b.root.querySelector('[data-wheel=time]');
      if (old) { const free = b.loading ? [] : freeTimes(b); old.outerHTML = spin('time', free, free.indexOf(b.time), b.h.esc(b.t('heading2'))); this.bind(b, b.root.querySelector('[data-wheel=time]')); }
    }
  };
  const core = (b) => b.h.core.text(chosen(b).name, b.lang);

  // Цвета классического вида. Первый — свой у каждой клиники, из config.js → theme
  const classic = [{ name: 'Основной' }, { name: 'Синий', button: '#1b3f7a', dark: '#14294d', accent: '#3a69b5', background: '#f6f8fc' },
    { name: 'Вишнёвый', button: '#7a1f3d', dark: '#431224', accent: '#a8456a', background: '#fcf7f8' }, { name: 'Графит', button: '#2b3036', dark: '#1c2024', accent: '#5a646e', background: '#f7f8f8' }];
  return { TEXT, BASE, classic, list: { chat, screens, ticket, wheel } };
})();
