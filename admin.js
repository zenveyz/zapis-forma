// ===== ПАНЕЛЬ ВЛАДЕЛЬЦА =====
// «Записи» — кто записан, пришёл или нет; «Дашборд» — вся картина в цифрах; «Настройки» — услуги, цены, расписание и контакты (admin-set.js).
// Данные отдаёт worker.js после входа по паролю. В демо (apiUrl: 'demo') пациенты выдуманы, а отметки хранятся в этом браузере.
(() => {
  const CFG = globalThis.BOOKING_CONFIG;
  const core = globalThis.BookingCore;
  const { esc, icon, I, iso, num, today, weekday, human, short, money, plural, load, store, toast, columns, table, liquidNav, problem, loginForm, call } = globalThis.PanelUI;
  const DEMO = CFG.apiUrl === 'demo';
  const app = document.getElementById('app');
  const STATE = { new: ['Новая', I.wait], confirmed: ['Подтверждена', I.yes], came: ['Пришёл', I.yes], missed: ['Не пришёл', I.no], cancelled: ['Отменена', I.no] };
  const started = (b) => { const now = core.now(); return b.date < now.date || (b.date === now.date && core.minutes(b.time) <= now.minutes); };
  const serviceName = (id) => core.text(core.service(id)?.name, 'ru') || 'Услуга удалена из списка';

  // ---------- Данные ----------
  // Выдуманные записи: всегда одни и те же для одного и того же дня
  function sample() {
    const first = ['Азиз', 'Малика', 'Тимур', 'Нигора', 'Сардор', 'Дилноза', 'Рустам', 'Камила', 'Бекзод', 'Лола', 'Жасур', 'Севара', 'Игорь', 'Анна', 'Отабек', 'Зарина'];
    const last = ['Каримов', 'Юсупова', 'Рахимов', 'Алиева', 'Турсунов', 'Назарова', 'Исмоилов', 'Ким', 'Хасанов', 'Умарова', 'Собиров', 'Ли', 'Петров', 'Орлова', 'Эргашев', 'Садыкова'];
    const services = CFG.services.flatMap((g) => g.items.filter((s) => !s.priceOnly)); const popular = ['consultation', 'cleaning', 'filling', 'kids-exam', 'extraction', 'root-canal'].map(core.service).filter(Boolean);
    const marks = load('zapisDemoStatus', {}); const list = []; const now = num(today());
    for (let day = now - 180; day <= now + 9; day++) {
      let seed = day * 7919; const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
      for (const time of core.hours(iso(day))) {
        random(); if (random() > (day > now ? .4 : .56) - (core.minutes(time) < 600 ? .12 : 0)) continue;
        const who = Math.floor(random() * 16); const service = random() < .7 ? popular[Math.floor(random() * popular.length)] : services[Math.floor(random() * services.length)];
        const b = { id: `s-${day}-${time}`, code: '', firstName: first[who], lastName: last[(Math.floor(random() * 8) * 2 + who % 2)], phone: `+998 00 000-${String(Math.floor(random() * 90) + 10)}-${String(Math.floor(random() * 90) + 10)}`, notes: random() < .08 ? 'Боюсь уколов, предупредите врача' : '', serviceId: service.id, people: 1, date: iso(day), time, inBot: random() < .6, price: core.price(service)?.amount ?? null };
        const luck = random(); const past = started(b);
        b.status = marks[b.id] || (past && day < now - 1 ? (luck < .79 ? 'came' : luck < .9 ? 'missed' : 'cancelled') : past ? (luck < .5 ? 'came' : 'confirmed') : luck < .7 ? 'confirmed' : 'new');
        list.push(b);
      }
    }
    return [...list, ...load('zapisDemo', [])];
  }

  const api = DEMO ? {
    bookings: async () => sample(),
    status: async (id, status) => {
      const all = sample(); const b = all.find((x) => x.id === id);
      if (status !== 'cancelled' && all.filter((x) => x.id !== id && x.date === b.date && x.time === b.time && ['confirmed', 'came', 'missed'].includes(x.status)).length >= CFG.patientsPerSlot) throw Object.assign(new Error('busy'), { status: 409 });
      if (id.startsWith('demo-')) store('zapisDemo', load('zapisDemo', []).map((x) => (x.id === id ? { ...x, status } : x))); else store('zapisDemoStatus', { ...load('zapisDemoStatus', {}), [id]: status });
      return { news: ['confirmed', 'cancelled'].includes(status), informed: Boolean(b.inBot) };
    },
    getCatalog: async () => core.apply(load('zapisSetup', null)), setCatalog: async (catalog) => { const clean = core.checkCatalog(catalog); store('zapisSetup', clean); return core.apply(clean); }
  } : {
    bookings: async () => (await call(`${CFG.apiUrl}/api/admin/bookings`)).bookings, status: (id, status) => call(`${CFG.apiUrl}/api/admin/status`, { id, status }),
    getCatalog: async () => core.apply(await call(`${CFG.apiUrl}/api/admin/catalog`)), setCatalog: async (catalog) => core.apply(await call(`${CFG.apiUrl}/api/admin/catalog`, catalog))
  };

  // ---------- Состояние ----------
  const s = { tab: 'list', view: 'day', day: today(), find: '', edit: '', open: '', period: 30, bookings: [], ready: false };
  const settings = globalThis.AdminSettings({ save: (catalog) => api.setCatalog(catalog), render: () => render(), look: DEMO ? { get: () => load('zapisLook', null), set: (look) => store('zapisLook', look) } : null }); // раздел «Настройки»
  const byTime = (a, b) => (a.date + a.time < b.date + b.time ? -1 : 1);
  const fresh = () => s.bookings.filter((b) => b.status === 'new' && !started(b)).sort(byTime);
  const unmarked = () => s.bookings.filter((b) => ['new', 'confirmed'].includes(b.status) && started(b)).sort(byTime).reverse();

  // ---------- Записи ----------
  // Карточка пациента: видно главное и нужная сейчас кнопка. Телефон, цена, код и исправления — по нажатию
  function visit(b) {
    const past = started(b); const open = s.open === b.id || s.edit === b.id; const name = [b.firstName, b.lastName].filter(Boolean).join(' ');
    const act = (status, label, cls = '') => `<button type="button" class="btn ${cls}" data-act="status" data-id="${esc(b.id)}" data-to="${status}">${label}</button>`;
    const link = (action, label) => `<button type="button" class="link" data-act="${action}" data-id="${esc(b.id)}" ${action === 'status' ? 'data-to="cancelled"' : ''}>${label}</button>`;
    const came = act('came', `${icon(I.yes)}Пришёл`, 'go') + act('missed', 'Не пришёл'); const settled = ['came', 'missed', 'cancelled'].includes(b.status);
    const quick = s.edit === b.id ? came + act('cancelled', 'Отменена') : settled ? '' : past ? came : b.status === 'new' ? act('confirmed', `${icon(I.yes)}Подтвердить`, 'go') + act('cancelled', 'Отменить') : '';
    const extra = s.edit === b.id ? '' : settled ? (b.status === 'cancelled' && !past ? act('confirmed', 'Вернуть запись') : link('edit', 'Исправить отметку')) : past || b.status === 'confirmed' ? link('status', 'Отменить запись') : '';
    const [label, sign] = STATE[b.status]; const phone = b.phone ? b.phone.replace(/[^+\d]/g, '') : '';
    const row = (title, value) => (value ? `<div><dt>${title}</dt><dd>${value}</dd></div>` : '');
    return `<article class="visit ${b.status} ${open ? 'open' : ''}"><div class="head"><button type="button" class="who" data-act="more" data-id="${esc(b.id)}" aria-expanded="${open}">
        <span class="face" aria-hidden="true">${esc((b.firstName || '?')[0] + (b.lastName || '')[0] || '')}</span><span class="txt"><b>${esc(name)}</b><span>${esc(serviceName(b.serviceId))}</span>${quick && (!past || b.status !== 'new') ? '' : `<em>${icon(sign)}${b.status === 'new' ? 'Не подтверждена' : label}</em>`}</span></button>
        ${phone ? `<a class="call" href="tel:${esc(phone)}" aria-label="Позвонить: ${esc(name)}">${icon(I.call)}</a>` : ''}</div>
      ${quick ? `<div class="quick">${quick}</div>` : ''}
      ${open ? `<div class="more"><dl>${row('Телефон', phone && `<a href="tel:${esc(phone)}">${esc(b.phone)}</a>`)}${row('Цена', b.price == null ? 'по договорённости' : `${core.service(b.serviceId)?.exact ? '' : 'от '}${money(b.price)}`)}${row('Человек', b.people > 1 ? b.people : '')}${row('Комментарий', esc(b.notes || ''))}${row('Код', esc(b.code || ''))}</dl>${extra}</div>` : ''}</article>`;
  }
  const slot = (time, body, cls = '') => `<div class="slot ${cls}"><time>${time}</time><div>${body}</div></div>`;
  // Список по датам: новые заявки, неотмеченные и поиск
  function byDates(list) {
    const days = [...new Set(list.map((b) => b.date))];
    return days.map((d) => `<h2 class="date">${d === today() ? 'Сегодня, ' : ''}${weekday(d)}, ${human(d)}</h2><div class="hours">${list.filter((b) => b.date === d).map((b) => slot(b.time, visit(b))).join('')}</div>`).join('');
  }
  const until = (m) => (m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ''}`);

  function viewDay() {
    const clock = core.now(); const isToday = s.day === clock.date; const first = num(s.day) - (new Date(`${s.day}T00:00:00Z`).getUTCDay() + 6) % 7;
    const active = (d) => s.bookings.filter((b) => b.date === d && b.status !== 'cancelled');
    // Полоска под числом показывает, насколько день заполнен
    const week = Array.from({ length: 7 }, (_, i) => iso(first + i)).map((d) => {
      const n = active(d).length; const places = core.hours(d).length * CFG.patientsPerSlot; const fill = Math.min(100, Math.round(n / Math.max(places, n, 1) * 100));
      return `<button type="button" class="${places || n ? '' : 'shut'} ${d === clock.date ? 'today' : ''}" data-act="day" data-day="${d}" aria-pressed="${d === s.day}" aria-label="${weekday(d)}, ${human(d)}, ${places || n ? plural(n, 'запись', 'записи', 'записей') : 'выходной'}"><span>${weekday(d)}</span><b>${Number(d.slice(8))}</b><u><i style="width:${fill}%"></i></u></button>`;
    }).join('');
    const live = active(s.day).sort(byTime); const gone = s.bookings.filter((b) => b.date === s.day && b.status === 'cancelled').sort(byTime);
    const times = [...new Set([...core.hours(s.day), ...live.map((b) => b.time)])].sort(); const places = Math.max(core.hours(s.day).length * CFG.patientsPerSlot, live.length);
    const ahead = isToday ? live.find((b) => core.minutes(b.time) > clock.minutes) : null; const count = (x) => live.filter((b) => b.status === x).length;
    const marks = [count('came') && `пришли ${count('came')}`, count('missed') && `не пришли ${count('missed')}`].filter(Boolean).join(', ');
    const map = times.map((t) => { const b = live.find((x) => x.time === t); return `<i class="${b ? b.status : ''}"></i>`; }).join('');
    const top = ahead ? `<p>Следующий через ${until(core.minutes(ahead.time) - clock.minutes)}</p><h2>${ahead.time} · ${esc(ahead.firstName)} ${esc(ahead.lastName || '')}</h2>`
      : `<p>${s.day < clock.date ? 'День прошёл' : isToday ? (live.length ? 'На сегодня приёмы закончились' : 'Сегодня') : dayAhead(s.day)}</p><h2>${live.length ? plural(live.length, 'запись', 'записи', 'записей') : 'Записей нет'}</h2>`;
    let line = !isToday; const rows = times.map((t) => {
      const m = core.minutes(t); const here = live.filter((b) => b.time === t); const free = CFG.patientsPerSlot - here.length; let out = '';
      if (!line && m > clock.minutes) { line = true; out += `<div class="now"><time>${String(Math.floor(clock.minutes / 60)).padStart(2, '0')}:${String(clock.minutes % 60).padStart(2, '0')}</time><span>сейчас</span></div>`; }
      const future = s.day > clock.date || (isToday && m > clock.minutes);
      return out + here.map((b) => slot(t, visit(b))).join('') + (free > 0 && future ? slot(t, `Свободно${CFG.patientsPerSlot > 1 ? `, мест: ${free}` : ''}`, 'free') : '');
    }).join('');
    if (PANEL_VIEW() === 'setka') return weekGrid(Array.from({ length: 7 }, (_, i) => iso(first + i)), active, clock);
    return `<section class="weekbox"><div class="month"><b>${MONTH[Number(s.day.slice(5, 7)) - 1]} ${s.day.slice(0, 4)}</b>${isToday ? '' : `<button type="button" class="link" data-act="day" data-day="${clock.date}">Сегодня</button>`}<button type="button" class="arrow" data-act="shift" data-by="-7" aria-label="Прошлая неделя">${icon(I.left)}</button><button type="button" class="arrow" data-act="shift" data-by="7" aria-label="Следующая неделя">${icon(I.right)}</button></div><div class="week">${week}</div></section>
      ${times.length ? `<section class="next">${top}<div class="map" aria-hidden="true">${map}</div><small>Занято ${live.length} из ${places}${marks ? `, ${marks}` : ''}</small></section><div class="hours">${rows}</div>` : '<p class="empty">Выходной. Записаться на этот день нельзя.</p>'}
      ${gone.length ? `<details class="gone"><summary>Отменённые: ${gone.length}</summary><div class="hours">${gone.map((b) => slot(b.time, visit(b))).join('')}</div></details>` : ''}`;
  }
  // Вид «Сетка недели»: дни сверху, часы слева, в клетках маленькие записи. Нажали на запись — под сеткой её карточка
  const PANEL_VIEW = () => load('zapisPanelView', 'kabinet');
  function weekGrid(days, active, clock) {
    const past = (d, t) => d < clock.date || (d === clock.date && core.minutes(t) <= clock.minutes);
    const chip = (b) => `<button type="button" class="chip ${b.status}" data-act="more" data-id="${esc(b.id)}" aria-pressed="${s.open === b.id}" aria-label="${weekday(b.date)}, ${b.time}, ${esc(b.firstName)} ${esc(b.lastName || '')}, ${esc(serviceName(b.serviceId))}, ${STATE[b.status][0]}"><b>${esc(b.lastName || b.firstName)}${b.lastName ? ` ${esc((b.firstName || '')[0] || '')}.` : ''}</b><i>${esc((b.firstName || '?')[0] + ((b.lastName || '')[0] || ''))}</i><span>${esc(serviceName(b.serviceId))}</span></button>`;
    const shown = days.flatMap(active); const hours = [...new Set([...days.flatMap((d) => core.hours(d)), ...shown.map((b) => b.time)])].sort();
    const places = days.reduce((n, d) => n + core.hours(d).length * CFG.patientsPerSlot, 0);
    const left = days.reduce((n, d) => n + core.hours(d).filter((t) => !past(d, t)).reduce((k, t) => k + Math.max(0, CFG.patientsPerSlot - active(d).filter((b) => b.time === t).length), 0), 0);
    const cell = (d, t) => { const here = active(d).filter((b) => b.time === t); return `<div class="cel ${here.length ? 'busy' : core.hours(d).includes(t) ? 'free' : 'closed'} ${past(d, t) ? 'old' : ''} ${d === s.day ? 'on' : ''}">${here.map(chip).join('')}</div>`; };
    const head = days.map((d) => `<button type="button" class="dayh ${d === clock.date ? 'today' : ''} ${core.hours(d).length ? '' : 'shut'}" data-act="day" data-day="${d}" aria-pressed="${d === s.day}" aria-label="${weekday(d)}, ${human(d)}, ${plural(active(d).length, 'запись', 'записи', 'записей')}"><span>${weekday(d)}</span><b>${Number(d.slice(8))}</b></button>`).join('');
    const picked = s.bookings.find((b) => b.id === s.open && days.includes(b.date)); const gone = s.bookings.filter((b) => days.includes(b.date) && b.status === 'cancelled').sort(byTime);
    return `<section class="v-week"><div class="month"><b>${MONTH[Number(s.day.slice(5, 7)) - 1]} ${s.day.slice(0, 4)}</b>${s.day === clock.date ? '' : `<button type="button" class="link" data-act="day" data-day="${clock.date}">Сегодня</button>`}<button type="button" class="arrow" data-act="shift" data-by="-7" aria-label="Прошлая неделя">${icon(I.left)}</button><button type="button" class="arrow" data-act="shift" data-by="7" aria-label="Следующая неделя">${icon(I.right)}</button></div>
      <div class="gridw"><span></span>${head}${hours.map((t) => `<time>${t}</time>${days.map((d) => cell(d, t)).join('')}`).join('')}</div>
      ${picked && picked.status !== 'cancelled' ? `<div class="detail"><p>${weekday(picked.date)}, ${human(picked.date)}, ${picked.time}</p>${visit(picked)}</div>` : ''}
      <div class="foot"><p class="total"><b>Занято ${shown.length}</b> из ${places}${left ? `<span>ещё свободно ${left}</span>` : ''}</p><p class="legend"><span class="new">Ждёт ответа</span><span class="confirmed">Записан</span><span class="came">Пришёл</span><span class="missed">Не пришёл</span></p></div></section>
      ${gone.length ? `<details class="gone"><summary>Отменённые за неделю: ${gone.length}</summary>${byDates(gone)}</details>` : ''}`;
  }
  const MONTH = 'Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ');
  const dayAhead = (d) => { const n = num(d) - num(today()); return n === 1 ? 'Завтра' : `Через ${plural(n, 'день', 'дня', 'дней')}`; };

  function viewList() {
    const news = fresh(); const wait = unmarked(); const find = s.find.trim().toLowerCase(); const digits = find.replace(/\D/g, '');
    const tab = (id, label, n) => `<button type="button" data-act="view" data-view="${id}" aria-pressed="${s.view === id && !find}">${label}${n ? `<i>${n}</i>` : ''}</button>`;
    let body;
    if (find) {
      const list = s.bookings.filter((b) => `${b.firstName} ${b.lastName} ${b.code}`.toLowerCase().includes(find) || (digits.length > 3 && (b.phone || '').replace(/\D/g, '').includes(digits))).sort(byTime).reverse();
      body = list.length ? `<p class="soft">Найдено: ${list.length}${list.length > 50 ? ', показаны последние 50' : ''}</p>${byDates(list.slice(0, 50))}` : '<p class="empty">Никого не нашли. Проверьте имя или номер.</p>';
    } else if (s.view === 'new') body = news.length ? byDates(news) : '<p class="empty">Новых заявок нет. Когда пациент запишется, заявка появится здесь.</p>';
    else if (s.view === 'mark') body = wait.length ? `<p class="soft">Приём уже был. Отметьте, кто пришёл, и дашборд станет точным.</p>${byDates(wait)}` : '<p class="empty">Всё отмечено.</p>';
    else body = viewDay();
    return `<div class="top"><h1>Записи</h1><label class="find">${icon(I.find)}<input type="search" id="find" placeholder="Имя, телефон или код" aria-label="Найти пациента" value="${esc(s.find)}"></label></div><div class="seg wide3" role="group" aria-label="Что показать">${tab('day', 'По дням')}${tab('new', 'Новые', news.length)}${tab('mark', 'Отметить', wait.length)}</div>${body}`;
  }

  // ---------- Дашборд ----------
  function viewDash() {
    const end = num(today()); const inside = (from, to) => s.bookings.filter((b) => num(b.date) > from && num(b.date) <= to && started(b));
    const list = inside(end - s.period, end); const before = inside(end - s.period * 2, end - s.period);
    const n = (l, status) => l.filter((b) => b.status === status).length; const share = (l) => (n(l, 'came') + n(l, 'missed') ? Math.round(n(l, 'came') / (n(l, 'came') + n(l, 'missed')) * 100) : null);
    const now = share(list); const old = n(before, 'came') + n(before, 'missed') >= 5 ? share(before) : null; const diff = now != null && old != null ? now - old : null;
    const sum = list.filter((b) => b.status === 'came').reduce((t, b) => t + (b.price || 0), 0); const open = list.filter((b) => ['new', 'confirmed'].includes(b.status)).length;
    const parts = [{ key: 'came', label: 'Пришли', color: 'var(--came)' }, { key: 'missed', label: 'Не пришли', color: 'var(--missed)' }, { key: 'cancelled', label: 'Отменили', color: 'var(--off)' }];
    const size = s.period > 31 ? 7 : 1; const groups = [];
    for (let from = end - s.period + 1; from <= end; from += size) {
      const to = Math.min(end, from + size - 1); const l = list.filter((b) => num(b.date) >= from && num(b.date) <= to);
      groups.push({ label: short(iso(from)), name: size === 1 ? `${weekday(iso(from))}, ${human(iso(from))}` : `${human(iso(from))} – ${human(iso(to))}`, came: n(l, 'came'), missed: n(l, 'missed'), cancelled: n(l, 'cancelled') });
    }
    const real = list.filter((b) => b.status !== 'cancelled');
    const top = Object.entries(real.reduce((m, b) => ({ ...m, [b.serviceId]: (m[b.serviceId] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]); const best = top[0]?.[1] || 1;
    const hours = [...new Set(real.map((b) => b.time.slice(0, 2)))].sort().map((h) => ({ label: `${Number(h)}`, name: `${Number(h)}:00 – ${Number(h) + 1}:00`, all: real.filter((b) => b.time.startsWith(h)).length }));
    const lost = list.filter((b) => b.status === 'missed').sort(byTime).reverse();
    const periods = `<div class="seg" role="group" aria-label="Период">${[7, 30, 90].map((p) => `<button type="button" data-act="period" data-period="${p}" aria-pressed="${s.period === p}">${p} дней</button>`).join('')}</div>`;
    const warn = open ? `<div class="warn"><span>${plural(open, 'приём', 'приёма', 'приёмов')} за этот период без отметки. Пока они не посчитаны.</span><button type="button" class="link" data-act="mark">Отметить</button></div>` : '';
    if (!list.length) return `<div class="top"><h1>Дашборд</h1>${periods}</div><p class="empty">За этот период приёмов не было.</p>`;
    return `<div class="top"><h1>Дашборд</h1>${periods}</div>${warn}
      <div class="sum"><section class="hero"><div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/>${now ? `<circle class="arc" cx="60" cy="60" r="54" pathLength="100" stroke-dasharray="${now} 100"/>` : ''}</svg><b>${now == null ? '–' : `${now}<small>%</small>`}</b></div>
          <div><h2>Приходят на приём</h2><p>${diff == null ? 'из тех, кого отметили' : diff === 0 ? `Столько же, сколько за прошлые ${s.period} дней` : `На ${plural(Math.abs(diff), 'пункт', 'пункта', 'пунктов')} ${diff > 0 ? 'выше' : 'ниже'}, чем за прошлые ${s.period} дней`}</p></div></section>
        ${[['Всего записей', list.length, ''], ...parts.map((p) => [p.label, n(list, p.key), p.color])].map(([label, value, color]) => `<div><span class="l">${color ? `<i style="background:${color}"></i>` : ''}${label}</span><span class="n">${value}</span></div>`).join('')}
        <div class="money"><span class="l">Приёмы тех, кто пришёл, по прайсу</span><span class="n">от ${money(sum)}</span><span class="soft small">Нижняя граница цен со скидкой. Точную выручку знает касса.</span></div></div>
      <div class="cards"><section class="card full"><h2>Кто пришёл, а кто нет, по ${size === 1 ? 'дням' : 'неделям'}</h2><div class="key">${parts.map((p) => `<span><i style="background:${p.color}"></i>${p.label}</span>`).join('')}</div>${columns(groups, parts, { every: s.period === 30 ? 5 : s.period === 90 ? 3 : 1 })}${table([size === 1 ? 'День' : 'Неделя', ...parts.map((p) => p.label)], groups.map((g) => [g.name, g.came, g.missed, g.cancelled]))}</section>
        <section class="card"><h2>На что записываются чаще</h2><div class="bars">${top.slice(0, 6).map(([id, c]) => `<div><span>${esc(serviceName(id))}</span><b>${c}</b><u><i style="width:${c / best * 100}%"></i></u></div>`).join('')}</div>${top.length > 6 ? table(['Услуга', 'Записей'], top.map(([id, c]) => [serviceName(id), c])) : ''}</section>
        <section class="card"><h2>В какие часы записываются</h2><p class="key">Сколько записей на каждый час</p>${columns(hours, [{ key: 'all', label: 'Записей', color: 'var(--came)' }], { showMax: true })}${table(['Час', 'Записей'], hours.map((h) => [h.name, h.all]))}</section>
        <section class="card full"><h2>Не пришли: можно позвонить и записать снова</h2>${lost.length ? `<ul class="people">${lost.slice(0, 8).map((b) => `<li><span><b>${esc(b.firstName)} ${esc(b.lastName)}</b><br><span class="soft small">${esc(serviceName(b.serviceId))}, ${human(b.date)}</span></span>${b.phone ? `<a class="link" href="tel:${esc(b.phone.replace(/[^+\d]/g, ''))}">${esc(b.phone)}</a>` : ''}</li>`).join('')}</ul>${lost.length > 8 ? `<p class="soft small" style="margin-top:10px">И ещё ${lost.length - 8}. Все они есть в «Записях» по дням.</p>` : ''}` : '<p class="soft" style="margin-top:8px">Таких нет.</p>'}</section></div>`;
  }

  // ---------- Сборка страницы ----------
  function render(entering = false) {
    // Шапка с навигацией рисуется один раз: иначе капля прыгала бы на место при каждом обновлении
    if (!app.querySelector('nav')) {
      const tab = (id, label, d) => `<button type="button" data-act="tab" data-tab="${id}">${icon(d)}<span>${label}</span></button>`;
      app.innerHTML = `<header><b>${esc(core.text(CFG.clinic.name, 'ru'))}</b><nav aria-label="Разделы"><i class="drop"></i>${tab('list', 'Записи', I.list)}${tab('dash', 'Дашборд', I.chart)}${tab('set', 'Настройки', I.set)}</nav><span class="push"></span>${DEMO ? '' : '<button type="button" class="link" data-act="logout">Выйти</button>'}</header>
        ${DEMO ? `<p class="demo">Это демо: пациенты выдуманы, входа по паролю нет. Запишитесь через <a href="${document.getElementById('one-file') ? 'forma.html' : 'index.html'}" target="_blank">форму</a>, и ваша заявка появится в «Новых».</p>` : ''}<main class="wrap"></main>`;
      drop = liquidNav(app.querySelector('nav'), (id) => actions.tab({ tab: id }));
    }
    const wait = fresh().length + unmarked().length;
    app.querySelectorAll('nav button').forEach((b) => { if (b.dataset.tab === s.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const first = app.querySelector('nav [data-tab=list]'); first.querySelector('.badge')?.remove();
    if (wait) first.insertAdjacentHTML('beforeend', `<span class="badge" aria-label="${plural(wait, 'запись ждёт', 'записи ждут', 'записей ждут')} вас">${wait}</span>`);
    drop.move(s.tab);

    const cursor = document.activeElement?.id === 'find' ? document.activeElement.selectionStart : null;
    const main = app.querySelector('main'); main.classList.toggle('enter', entering);
    main.innerHTML = { list: viewList, dash: viewDash, set: settings.view }[s.tab]();
    if (cursor != null) { const f = document.getElementById('find'); f.focus(); f.setSelectionRange(cursor, cursor); }
  }

  // ---------- Навигация с каплей ----------
  // Каплю двигают три пружины: x — место, w — ширина, g — «поднята» (чуть больше). Пружина слегка проскакивает и
  // успокаивается, а на скорости капля вытягивается. Её можно тащить пальцем вдоль панели: где отпустил, та вкладка и откроется.
  let drop = null;
  function login(error = '') {
    app.innerHTML = loginForm('Вход для владельца', core.text(CFG.clinic.name, 'ru'), error);
    document.getElementById('pw').focus();
  }

  async function refresh() { s.bookings = await api.bookings(); }
  async function start() {
    try {
      await Promise.all([refresh(), api.getCatalog()]); s.ready = true; render();
    } catch (e) { login(e.status === 401 ? '' : problem(e)); }
  }

  // Новый день мягко проявляется, а неделя остаётся на месте
  const slide = () => document.querySelectorAll('main .next, main > .hours').forEach((el) => el.classList.add('fresh'));
  const actions = {
    tab: (d) => { s.tab = d.tab; settings.reset(); render(true); scrollTo(0, 0); },
    view: (d) => { s.view = d.view; s.find = ''; s.edit = ''; s.open = ''; render(true); }, day: (d) => { s.day = d.day; s.edit = ''; s.open = ''; render(); slide(); }, shift: (d) => { s.day = iso(num(s.day) + Number(d.by)); s.open = ''; render(); slide(); },
    more: (d) => { s.open = s.open === d.id ? '' : d.id; s.edit = ''; render(); document.querySelector(`[data-act=more][data-id="${CSS.escape(d.id)}"]`)?.focus({ preventScroll: true }); },
    edit: (d) => { s.edit = d.id; render(); }, period: (d) => { s.period = Number(d.period); render(true); }, mark: () => { s.tab = 'list'; s.view = 'mark'; s.find = ''; render(); scrollTo(0, 0); },
    async status(d) {
      const b = s.bookings.find((x) => x.id === d.id);
      if (d.to === 'cancelled' && !started(b) && !confirm(`Отменить запись: ${b.firstName}, ${human(b.date)}, ${b.time}? Если пациент открыл бота, он получит сообщение.`)) return;
      const r = await api.status(d.id, d.to); s.edit = ''; await refresh(); render();
      const word = { confirmed: 'Запись подтверждена', cancelled: 'Запись отменена', came: 'Отметка сохранена: на приёме были', missed: 'Отметка сохранена: на приём не пришли' }[d.to];
      toast(r.news && !started(b) ? `${word}. ${r.informed ? 'Пациент получил сообщение.' : 'Пациент не в боте, позвоните ему.'}` : word);
    },
    async logout() { await call(`${CFG.apiUrl}/api/admin/logout`, {}); s.ready = false; s.bookings = []; login(); }
  };
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
    try { el.disabled = el.dataset.act === 'status'; await (actions[el.dataset.act] || settings.actions[el.dataset.act])(el.dataset); } catch (error) {
      if (error.status === 401) return login('Вход устарел, войдите ещё раз.');
      toast(error.text || (error.status === 409 ? 'На это время уже есть другой пациент.' : 'Не получилось сохранить. Проверьте связь и попробуйте ещё раз.'));
    }
    el.disabled = false; return undefined;
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'find') { s.find = e.target.value; render(); } });
  document.addEventListener('submit', async (e) => {
    if (!e.target.matches('.login')) return; e.preventDefault();
    try { await call(`${CFG.apiUrl}/api/admin/login`, { password: document.getElementById('pw').value }); await start(); } catch (error) { login(problem(error)); }
  });
  // Новые заявки появляются сами: раз в минуту, если панель открыта и никто не печатает
  setInterval(async () => { if (document.hidden || !s.ready || s.tab === 'set' || s.edit || document.activeElement?.id === 'find' || document.querySelector('.login')) return; try { await refresh(); render(); } catch { /* попробуем через минуту */ } }, 60000);
  start();
})();
