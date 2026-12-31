// ===== НАСТРОЙКИ КЛИНИКИ: раздел панели владельца =====
// Услуги и цены, расписание, контакты и скидка. «Дизайн» — вид и цвет формы: пока только в демо, на сервере сохранять его некуда.
globalThis.AdminSettings = ({ save, render, look }) => {
  const CFG = globalThis.BOOKING_CONFIG; const core = globalThis.BookingCore;
  const { esc, icon, I, money, plural, human, toast, today, load, store: remember } = globalThis.PanelUI;
  const UNITS = { '': 'за услугу', tooth: 'за зуб', canal: 'за канал', cavity: 'за полость' };
  const LANG = { ru: 'по-русски', uz: 'по-узбекски', en: 'по-английски' };
  const WEEK = [[1, 'Понедельник'], [2, 'Вторник'], [3, 'Среда'], [4, 'Четверг'], [5, 'Пятница'], [6, 'Суббота'], [0, 'Воскресенье']];
  const s = { part: 'services', open: '', edit: '' };
  const now = () => ({ clinic: { phone: CFG.clinic.phone, address: CFG.clinic.address, hours: CFG.clinic.hours }, discount: CFG.discount, patientsPerSlot: CFG.patientsPerSlot, schedule: CFG.schedule, daysOff: CFG.daysOff, services: CFG.services });
  const copy = () => structuredClone(now());
  const lang = (value, l) => (typeof value === 'string' ? (l === 'ru' ? value : '') : value?.[l] || '');
  const input = (name, label, value, more = '') => `<label class="fld">${label}<input name="${name}" value="${esc(value ?? '')}" autocomplete="off" ${more}></label>`;
  const three = (name, label, value, max = 120) => CFG.languages.map((l) => input(`${name}_${l}`, `${label} ${LANG[l] || l}`, lang(value, l), `maxlength="${max}" ${l === 'ru' ? 'required' : ''}`)).join('');
  const digits = (value) => { const d = String(value).replace(/\D/g, ''); return d ? Number(d) : null; };
  const priceText = (x) => (x.price == null ? 'по договорённости' : `${x.max ? `${money(x.price).replace(/ \D+$/, '')} – ${money(x.max)}` : money(x.price)}${x.unit ? ` ${UNITS[x.unit]}` : ''}`);
  const buttons = (label = 'Сохранить') => `<div class="row"><button class="btn go">${label}</button><button type="button" class="btn" data-act="close">Не менять</button></div>`;

  const itemForm = (g, i, x) => `<form class="edit" data-form="item" data-g="${g}" data-i="${i}">${three('name', 'Название', x.name)}
    <div class="two">${input('price', 'Цена от, сум', x.price, 'inputmode="numeric" placeholder="по договорённости"')}${input('max', 'Цена до, сум', x.max, 'inputmode="numeric" placeholder="не указывать"')}</div>
    <div class="two"><label class="fld">Цена указана<select name="unit">${Object.entries(UNITS).map(([k, v]) => `<option value="${k}" ${k === (x.unit || '') ? 'selected' : ''}>${v}</option>`).join('')}</select></label>${input('extraPerson', 'За каждого следующего человека, сум', x.extraPerson, 'inputmode="numeric" placeholder="не спрашивать"')}</div>
    <label class="chk"><input type="checkbox" name="exact" ${x.exact ? 'checked' : ''}><span>Цена точная. Без галочки в заявке будет «от …»</span></label><label class="chk"><input type="checkbox" name="priceOnly" ${x.priceOnly ? 'checked' : ''}><span>Только показать в ценах, записаться нельзя (например, анестезия)</span></label>${buttons()}</form>`;
  const groupForm = (g, x) => `<form class="edit" data-form="group" data-g="${g}">${three('title', 'Название направления', x.title, 80)}${three('about', 'Описание', x.about, 400).replace(/ required/g, '')}${buttons()}</form>`;

  function services() {
    return `<p class="soft">Изменения сразу видны в форме записи. Уже созданные записи остаются с прежней ценой.</p><div class="list">${CFG.services.map((g, gi) => {
      const live = g.items.filter((x) => !x.off).length;
      return `<details class="dir" data-dir="${gi}" ${s.open === String(gi) ? 'open' : ''}><summary><span>${esc(core.text(g.title, 'ru'))}</span><small>${plural(live, 'услуга', 'услуги', 'услуг')}</small></summary>
        ${s.edit === `g${gi}` ? groupForm(gi, g) : `<p class="soft small">${esc(core.text(g.about, 'ru'))} <button type="button" class="link" data-act="edit-set" data-what="g${gi}">Изменить название и описание</button></p>`}
        ${g.items.map((x, i) => (s.edit === `${gi}.${i}` ? itemForm(gi, i, x) : `<div class="srv ${x.off ? 'off' : ''}"><div><b>${esc(core.text(x.name, 'ru'))}</b><span>${esc(priceText(x))}${x.priceOnly ? ', только в ценах' : ''}${x.off ? ', скрыта' : ''}</span></div><button type="button" class="link" data-act="toggle" data-g="${gi}" data-i="${i}">${x.off ? 'Показать' : 'Скрыть'}</button><button type="button" class="btn" data-act="edit-set" data-what="${gi}.${i}">Изменить</button></div>`)).join('')}
        ${s.edit === `${gi}.new` ? itemForm(gi, 'new', { name: '' }) : `<button type="button" class="btn add" data-act="edit-set" data-what="${gi}.new">${icon(I.plus)}Добавить услугу</button>`}</details>`;
    }).join('')}</div>${s.edit === 'gnew' ? `<div class="dir">${groupForm('new', { title: '', about: '' })}</div>` : `<button type="button" class="btn add" data-act="edit-set" data-what="gnew">${icon(I.plus)}Добавить направление</button>`}`;
  }

  function schedule() {
    const rules = Object.fromEntries(WEEK.map(([d]) => { const r = CFG.schedule[d]; if (!r) return [d, null]; if (!Array.isArray(r)) return [d, r]; const end = core.minutes(r.at(-1)) + 60; return [d, { from: r[0], to: `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`, step: 60, breaks: [] }]; }));
    const first = Object.values(rules).find((r) => r?.breaks?.length) || Object.values(rules).find(Boolean) || { step: 60, breaks: [] }; const pause = first.breaks?.[0] || ['', ''];
    return `<form data-form="schedule" class="card"><h2>Часы приёма</h2><div class="days7">${WEEK.map(([d, name]) => `<div><label class="chk"><input type="checkbox" name="on${d}" ${rules[d] ? 'checked' : ''}><span>${name}</span></label><input type="time" name="from${d}" value="${rules[d]?.from || '09:00'}" aria-label="${name}, начало"><input type="time" name="to${d}" value="${rules[d]?.to || '18:00'}" aria-label="${name}, конец"></div>`).join('')}</div>
      <div class="two"><label class="fld">Один приём длится<select name="step">${[15, 20, 30, 40, 45, 60, 75, 90, 120].map((m) => `<option value="${m}" ${m === first.step ? 'selected' : ''}>${m} минут</option>`).join('')}</select></label>${input('patients', 'Пациентов на одно время', CFG.patientsPerSlot, 'inputmode="numeric" required')}</div>
      <div class="two"><label class="fld">Перерыв с<input type="time" name="b0" value="${pause[0]}"></label><label class="fld">Перерыв до<input type="time" name="b1" value="${pause[1]}"></label></div><div class="row"><button class="btn go">Сохранить расписание</button></div></form>
      <form data-form="dayoff" class="card"><h2>Праздники и выходные</h2><p class="soft small">В эти дни записаться нельзя.</p><div class="tags">${CFG.daysOff.filter((d) => d >= today()).map((d) => `<span>${human(d)} ${d.slice(0, 4)}<button type="button" data-act="dayon" data-day="${d}" aria-label="Убрать ${human(d)}">${icon(I.no)}</button></span>`).join('') || '<span class="none">Пока нет</span>'}</div><div class="row"><input type="date" name="day" min="${today()}" required aria-label="День"><button class="btn">${icon(I.plus)}Добавить день</button></div></form>`;
  }
  const clinic = () => `<form data-form="clinic" class="card"><h2>Контакты и скидка</h2>${input('phone', 'Телефон', CFG.clinic.phone, 'type="tel" required')}${three('address', 'Адрес', CFG.clinic.address, 200)}${three('hours', 'Часы работы текстом, для бота,', CFG.clinic.hours, 200).replace(/ required/g, '')}${input('discount', 'Скидка за онлайн-запись, %', CFG.discount, 'inputmode="numeric" required')}<p class="soft small">0 — без скидки.</p><div class="row"><button class="btn go">Сохранить</button></div></form>`;

  // Дизайн: выбор сразу виден в просмотре, пациенты увидят его после «Сохранить»
  const D = globalThis.BookingDesigns; const own = () => ({ design: CFG.design, color: CFG.designColor || 0 });
  const saved = () => { const x = look.get(); return x && (D.list[x.design] || x.design === 'classic') ? { design: x.design, color: Number(x.color) || 0 } : own(); };
  const KINDS = D ? { ...D.list, classic: { name: 'Классический', about: 'Спокойные карточки с услугами и календарём. Подходит к любому сайту.', colors: D.classic.map((c, i) => (i ? c : { ...c, button: CFG.theme.button })) } } : {};
  const swatch = (c) => (c.set ? c.set.slice(1) : [c.p || c.button || c.bg]).map((x) => `<u style="background:${esc(x)}"></u>`).join('');
  function design() {
    const was = saved(); const c = s.look || was; const changed = c.design !== was.design || c.color !== was.color;
    return `<div class="pick"><div class="looks">${Object.entries(KINDS).map(([k, x]) => { const on = k === c.design; return `<div class="look ${on ? 'on' : ''}"><button type="button" data-act="look" data-design="${k}" data-color="${k === was.design ? was.color : 0}" aria-pressed="${on}"><h3>${x.name}${k === was.design ? '<span>Сейчас в форме</span>' : ''}</h3><p>${x.about}</p></button>${on ? `<div class="colors" role="group" aria-label="Цвет">${x.colors.map((v, i) => `<button type="button" data-act="look" data-design="${k}" data-color="${i}" aria-pressed="${i === c.color}"><i>${swatch(v)}</i>${v.name}</button>`).join('')}</div>` : ''}</div>`; }).join('')}
      ${changed ? '<div class="save"><button type="button" class="btn go" data-act="look-save">Сохранить дизайн</button></div>' : ''}</div>
      <div class="phone"><iframe src="index.html?preview&design=${c.design}&color=${c.color}" title="Просмотр формы"></iframe></div></div>`;
  }

  // Вид самой админки: запоминается на этом устройстве, поэтому у каждого сотрудника может быть свой
  const keep = { view: () => load('zapisPanelView', 'kabinet'), set: (v) => remember('zapisPanelView', v) };
  const VIEWS = {
    kabinet: ['Кабинет', 'Меню слева, записи списком, календарь справа.', '<rect width="120" height="76" fill="#f6f3f5"/><path d="M0 0h26v76H0z" fill="#2a1330"/><rect x="4" y="12" width="18" height="7" rx="2" fill="#ffc46b"/><rect x="32" y="12" width="52" height="56" rx="4" fill="#fff"/><path d="M36 26h44M36 40h44M36 54h44" stroke="#d9c6dc" stroke-width="3"/><rect x="89" y="12" width="26" height="22" rx="4" fill="#fff"/><rect x="89" y="38" width="26" height="18" rx="4" fill="#4a2050"/>'],
    plitki: ['Плитки', 'Крупные яркие блоки, записи карточками.', '<rect width="120" height="76" fill="#e9ebe3"/><g fill="#fff"><rect x="6" y="8" width="16" height="16" rx="4"/><rect x="25" y="8" width="16" height="16" rx="4"/><rect x="63" y="8" width="16" height="16" rx="4"/><rect x="82" y="8" width="16" height="16" rx="4"/><rect x="6" y="50" width="52" height="20" rx="6"/><rect x="62" y="50" width="52" height="20" rx="6"/></g><rect x="44" y="8" width="16" height="16" rx="4" fill="#14170f"/><rect x="6" y="28" width="108" height="18" rx="6" fill="#d6f26b"/>'],
    setka: ['Сетка недели', 'Вся неделя по часам: сразу видно, где занято и где свободно.', '<rect width="120" height="76" fill="#f6f3f5"/><path d="M0 0h26v76H0z" fill="#2a1330"/><rect x="4" y="12" width="18" height="7" rx="2" fill="#ffc46b"/><rect x="31" y="8" width="84" height="62" rx="4" fill="#fff"/><path d="M31 22h84M31 34h84M31 46h84M31 58h84M52 8v62M73 8v62M94 8v62" stroke="#e4d8e6"/><path d="M54 24h17v8H54zM96 36h17v8H96z" fill="#b9dcc6"/><path d="M75 24h17v8H75zM33 48h17v8H33z" fill="#c9a9d0"/><path d="M54 60h17v8H54z" fill="#ffd796"/>']
  };
  const panelView = () => { const v = keep.view(); return VIEWS[v] ? v : 'kabinet'; };
  const panel = () => `<p class="soft">Меняется сразу и запоминается на этом устройстве. Пациенты это не видят.</p><div class="views" role="group" aria-label="Вид админки">${Object.entries(VIEWS).map(([k, [name, about, art]]) => `<button type="button" class="look ${k === panelView() ? 'on' : ''}" data-act="panel-view" data-v="${k}" aria-pressed="${k === panelView()}"><svg viewBox="0 0 120 76" aria-hidden="true">${art}</svg><h3>${name}${k === panelView() ? '<span>Выбран</span>' : ''}</h3><p>${about}</p></button>`).join('')}</div>`;

  const store = async (catalog, text) => { await save(catalog); s.edit = ''; render(); toast(text); };
  const words = (f, name) => Object.fromEntries(CFG.languages.map((l) => [l, f.get(`${name}_${l}`) || '']));
  const code = (list, start) => { let n = list.length + 1; while (list.includes(`${start}-${n}`)) n += 1; return `${start}-${n}`; };
  const submit = {
    item(f, d) {
      const c = copy(); const { items } = c.services[d.g]; const old = items[d.i] || { id: code(c.services.flatMap((g) => g.items.map((x) => x.id)), 'usluga') };
      const next = { ...old, name: words(f, 'name'), price: digits(f.get('price')), max: digits(f.get('max')), unit: f.get('unit'), extraPerson: digits(f.get('extraPerson')), exact: f.has('exact'), priceOnly: f.has('priceOnly') };
      if (d.i === 'new') items.push(next); else items[d.i] = next;
      return store(c, 'Сохранено. В форме уже новая цена.');
    },
    group(f, d) {
      const c = copy(); const old = c.services[d.g] || { id: code(c.services.map((g) => g.id), 'razdel'), icon: 'tooth', items: [] }; const next = { ...old, title: words(f, 'title'), about: words(f, 'about') };
      if (d.g === 'new') { c.services.push(next); s.open = String(c.services.length - 1); } else c.services[d.g] = next;
      return store(c, d.g === 'new' ? 'Направление создано. Добавьте в него услуги, тогда пациенты его увидят.' : 'Сохранено.');
    },
    schedule(f) {
      const c = copy(); const breaks = f.get('b0') && f.get('b1') ? [[f.get('b0'), f.get('b1')]] : [];
      c.schedule = Object.fromEntries(WEEK.map(([d]) => [d, f.has(`on${d}`) ? { from: f.get(`from${d}`), to: f.get(`to${d}`), step: Number(f.get('step')), breaks } : null])); c.patientsPerSlot = digits(f.get('patients'));
      return store(c, 'Расписание сохранено. Прежние записи не изменились.');
    },
    dayoff(f) { const c = copy(); c.daysOff = [...c.daysOff, f.get('day')]; return store(c, 'День закрыт для записи. Если на него уже кто-то записан, позвоните им.'); },
    clinic(f) { const c = copy(); c.clinic = { phone: f.get('phone'), address: words(f, 'address'), hours: words(f, 'hours') }; c.discount = digits(f.get('discount')) ?? 0; return store(c, 'Сохранено.'); }
  };
  document.addEventListener('submit', async (e) => {
    const { form } = e.target.dataset; if (!submit[form]) return; e.preventDefault(); const button = e.target.querySelector('.btn.go, .btn'); button.disabled = true;
    try { await submit[form](new FormData(e.target), e.target.dataset); } catch (error) { toast(error.text || 'Не получилось сохранить. Проверьте связь и попробуйте ещё раз.'); }
    button.disabled = false;
  });
  document.addEventListener('toggle', (e) => { const { dir } = e.target.dataset || {}; if (dir != null && e.target.isConnected) { if (e.target.open) { s.open = dir; document.querySelectorAll('.dir[open]').forEach((x) => { if (x !== e.target) x.open = false; }); } else if (s.open === dir) s.open = ''; } }, true);

  return {
    reset() { s.edit = ''; s.look = null; },
    view: () => `<div class="top"><h1>Настройки</h1><a class="link" href="${document.getElementById('one-file') ? 'forma.html' : 'index.html'}" target="_blank">Открыть форму</a></div><div class="tabs" role="group" aria-label="Раздел настроек">${[['services', 'Услуги и цены'], ['schedule', 'Расписание'], ['clinic', 'Контакты и скидка'], ...(look && D ? [['design', 'Дизайн формы']] : []), ['panel', 'Вид админки']].map(([id, label]) => `<button type="button" data-act="part" data-part="${id}" aria-pressed="${s.part === id}">${label}</button>`).join('')}</div>${{ services, schedule, clinic, design, panel }[s.part]()}`,
    actions: {
      part(d) { s.part = d.part; s.edit = ''; s.look = null; render(); },
      look(d) { s.look = { design: d.design, color: Number(d.color) }; render(); document.querySelector(`.colors [data-color="${d.color}"]`)?.focus({ preventScroll: true }); },
      'panel-view': (d) => { if (d.v === panelView()) return; keep.set(d.v); const link = document.getElementById('view'); const done = () => { render(); document.querySelector(`[data-act=panel-view][data-v=${d.v}]`)?.focus({ preventScroll: true }); dispatchEvent(new Event('resize')); toast(`Вид: ${VIEWS[d.v][0]}`); }; link.onload = done; link.onerror = done; link.href = `view-${d.v}.css`; },
      'look-save': () => { look.set(s.look); s.look = null; render(); toast('Дизайн сохранён. Он уже в форме записи.'); }, close() { s.edit = ''; render(); },
      'edit-set': (d) => { s.edit = d.what; if (d.what.includes('.')) [s.open] = d.what.split('.'); render(); document.querySelector('.edit input')?.focus({ preventScroll: true }); document.querySelector('.edit')?.scrollIntoView({ block: 'nearest' }); },
      toggle(d) { const c = copy(); const x = c.services[d.g].items[d.i]; x.off = !x.off; return store(c, x.off ? 'Скрыто: пациенты эту услугу не видят.' : 'Услуга снова в форме.'); },
      dayon(d) { const c = copy(); c.daysOff = c.daysOff.filter((x) => x !== d.day); return store(c, 'День снова открыт для записи.'); }
    }
  };
};
