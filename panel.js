// ===== ОБЩЕЕ ДЛЯ ДВУХ ПАНЕЛЕЙ: тексты, графики, навигация с каплей =====
globalThis.PanelUI = (() => {
  const CFG = globalThis.BOOKING_CONFIG;
  const core = globalThis.BookingCore;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = { list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', chart: 'M5 20V10M12 20V4M19 20v-7', set: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4.5v5M8 14.5v5', plus: 'M12 5v14M5 12h14', find: 'M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM16 16l4.5 4.5', call: 'M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 6.2 2 2 0 0 1 6.5 4z', home: 'M4 20V9l8-5 8 5v11M9.5 20v-6h5v6', look: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2.2-.6-1.5.3-2.8 2-2.8H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10zM7.5 11h.01M10.5 7.5h.01M15 8h.01', yes: 'M5 12.5 10 17.5 19 7', no: 'M6 6l12 12M18 6 6 18', wait: 'M12 7v5l3 2M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z', left: 'm14 6-6 6 6 6', right: 'm10 6 6 6-6 6' };
  const DAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const MONTHS = 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');

  // ---------- Даты и тексты ----------
  const iso = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
  const num = core.dayNumber;
  const today = () => core.now().date;
  const weekday = (date) => DAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
  const human = (date) => `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
  const short = (date) => `${Number(date.slice(8))}.${date.slice(5, 7)}`;
  const money = (n) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')} ${core.text(CFG.currency, 'ru')}`;
  const plural = (n, one, few, many) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? few : many}`;
  const memory = {};
  const load = (key, empty) => { try { return JSON.parse(localStorage.getItem(key)) ?? empty; } catch { return memory[key] ?? empty; } };
  const store = (key, value) => { memory[key] = value; try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* браузер запретил запоминать */ } };

  let toastTimer;
  function toast(text) { const el = document.getElementById('toast'); el.textContent = text; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 4500); }

  function niceMax(n) { const steps = [2, 4, 6, 8, 10, 12, 16, 20, 30, 40, 60, 80, 100, 200, 400, 1000]; return steps.find((x) => x >= n) || Math.ceil(n / 1000) * 1000; }
  // Столбики: каждый показывает подсказку при наведении, нажатии и с клавиатуры
  function columns(data, parts, { every = 1, showMax = false } = {}) {
    const max = niceMax(Math.max(1, ...data.map((d) => parts.reduce((n, p) => n + d[p.key], 0))) * (showMax ? 1.12 : 1)); const top = Math.max(...data.map((d) => d[parts[0].key])); let marked = false;
    return `<div class="plot ${data.length < 14 ? 'wide' : ''}">${[max, max / 2, 0].map((v) => `<div class="grid" style="bottom:${v / max * 100}%"><span>${v}</span></div>`).join('')}${data.map((d, i) => {
      const best = showMax && !marked && d[parts[0].key] === top && top > 0; if (best) marked = true;
      const all = parts.reduce((n, p) => n + d[p.key], 0); const tip = JSON.stringify([d.name, ...parts.map((p) => [p.label, d[p.key], p.color])]);
      const stack = parts.slice().reverse().filter((p) => d[p.key]).map((p) => `<i style="flex-grow:${d[p.key]};background-color:${showMax && !best && d[p.key] < top ? '#9cc9be' : p.color}"></i>`).join('');
      return `<div class="col" style="--i:${i}" tabindex="0" role="img" aria-label="${esc(`${d.name}: ${parts.map((p) => `${p.label.toLowerCase()} ${d[p.key]}`).join(', ')}`)}" data-tip="${esc(tip)}">${best ? `<strong>${top}</strong>` : ''}${all ? `<div class="stack" style="height:${all / max * 100}%">${stack}</div>` : ''}${i % every === 0 ? `<em>${esc(d.label)}</em>` : ''}</div>`;
    }).join('')}</div>`;
  }
  const table = (head, rows) => `<details><summary>Показать числами</summary><div class="scroll"><table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div></details>`;

  // Каплю под вкладкой двигают три пружины: x — место, w — ширина, g — «поднята» (чуть больше). Её можно тащить пальцем
  function liquidNav(nav, choose) {
    const pill = nav.querySelector('.drop'); const tabs = [...nav.querySelectorAll('button')]; const GROW = 5; const edge = () => (nav.offsetHeight > 60 ? 6 : 5);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const force = calm ? { x: [900, 60], w: [900, 60], g: [900, 60] } : { x: [380, 24], w: [520, 26], g: [330, 21] }; // [упругость, трение]
    const S = { x: { p: 0, v: 0, t: 0 }, w: { p: 0, v: 0, t: 0 }, g: { p: 0, v: 0, t: 0 } }; const keys = Object.keys(S);
    let frameId = 0; let before = 0; let timer; let drag = null; let current = null; let skipClick = false;
    const draw = () => {
      const grow = GROW * S.g.p; const stretch = Math.min(Math.abs(S.x.v) / 4000, .2);
      pill.style.width = `${Math.max(24, S.w.p + grow * 2)}px`; pill.style.top = pill.style.bottom = `${edge() - grow * .6}px`;
      pill.style.transform = `translate3d(${S.x.p - grow}px, 0, 0) scale(${1 + stretch}, ${1 - stretch * .6})`;
    };
    const snap = () => { keys.forEach((k) => { S[k].p = S[k].t; S[k].v = 0; }); draw(); };
    const quiet = () => Math.abs(S.x.t - S.x.p) < .3 && Math.abs(S.x.v) < 4 && Math.abs(S.w.t - S.w.p) < .3 && Math.abs(S.w.v) < 4 && Math.abs(S.g.t - S.g.p) < .003 && Math.abs(S.g.v) < .02;
    const frame = (now) => {
      if (!nav.isConnected) { frameId = 0; return; }
      const time = Math.min(.05, (now - before) / 1000 || .016); before = now; const parts = Math.ceil(time / .004); // мелкие шаги, чтобы пружина не разбалтывалась
      for (let i = 0; i < parts; i++) keys.forEach((k) => { const q = S[k]; q.v += (force[k][0] * (q.t - q.p) - force[k][1] * q.v) * time / parts; q.p += q.v * time / parts; });
      if (quiet() && !drag) { snap(); frameId = 0; return; }
      draw(); frameId = requestAnimationFrame(frame);
    };
    const aim = (x, w, g) => { S.x.t = x; S.w.t = w; S.g.t = g; if (!frameId) { before = performance.now(); frameId = requestAnimationFrame(frame); } };
    const onto = (tab, g = 0) => aim(tab.offsetLeft, tab.offsetWidth, g);
    const under = (tab) => tabs.forEach((t) => t.classList.toggle('under', t === tab));
    const find = (id) => tabs.find((t) => t.dataset.tab === id);
    const settle = () => { pill.classList.remove('held'); under(null); onto(find(current)); };
    const nearest = (x) => tabs.reduce((best, t) => { const r = t.getBoundingClientRect(); const d = Math.abs(x - r.left - r.width / 2); return d < best.d ? { t, d } : best; }, { d: Infinity }).t;
    const follow = (clientX) => {
      const tab = nearest(clientX); const w = tab.offsetWidth; let x = clientX - nav.getBoundingClientRect().left - nav.clientLeft - w / 2; const low = tabs[0].offsetLeft; const high = tabs.at(-1).offsetLeft + tabs.at(-1).offsetWidth - w;
      if (x < low) x = low - Math.sqrt(low - x) * 2; if (x > high) x = high + Math.sqrt(x - high) * 2; // за краем сопротивляется, как резинка
      aim(x, w, 1); under(tab);
    };
    nav.addEventListener('pointerdown', (e) => { if (e.button > 0 || !e.target.closest('button') || getComputedStyle(nav).flexDirection === 'column') return; /* меню сбоку: каплю не тащим */ clearTimeout(timer); drag = { id: e.pointerId, from: e.clientX, moved: false }; pill.classList.add('held'); follow(e.clientX); });
    nav.addEventListener('pointermove', (e) => {
      if (e.pointerId !== drag?.id) return;
      if (!drag.moved && Math.abs(e.clientX - drag.from) > 6) { drag.moved = true; try { nav.setPointerCapture(e.pointerId); } catch { /* не поддерживается: всё равно работает */ } }
      if (drag.moved) follow(e.clientX);
    });
    const end = (e) => {
      if (e.pointerId !== drag?.id) return; const { moved } = drag; drag = null;
      if (moved && e.type === 'pointerup') { const tab = nearest(e.clientX); skipClick = true; setTimeout(() => { skipClick = false; }, 400); if (tab.dataset.tab !== current) { choose(tab.dataset.tab); return; } }
      timer = setTimeout(settle, 160);
    };
    nav.addEventListener('pointerup', end); nav.addEventListener('pointercancel', end);
    nav.addEventListener('click', (e) => { if (skipClick) { e.preventDefault(); e.stopPropagation(); } }, true); // после протягивания лишнее нажатие не считаем
    new ResizeObserver(() => { if (current && !drag) { settle(); snap(); } }).observe(nav);
    return {
      move(id) {
        const first = current === null; const travel = !first && current !== id; current = id; if (drag) return;
        if (first) { onto(find(id)); snap(); return; }
        if (travel) { clearTimeout(timer); onto(find(id), 1); timer = setTimeout(settle, 260); } // в пути капля чуть вздувается, потом успокаивается
      }
    };
  }

  // Подсказка у столбиков графика
  const tip = document.getElementById('tip');
  const showTip = (e) => { const col = e.target.closest?.('[data-tip]'); if (!col) { tip.hidden = true; return; } const [name, ...rows] = JSON.parse(col.dataset.tip); tip.innerHTML = `<b>${esc(name)}</b>${rows.map(([label, value, color]) => `<div><i style="background:${color}"></i>${label}<span>${value}</span></div>`).join('')}`; tip.hidden = false; const r = col.getBoundingClientRect(); const right = r.right + 10 + tip.offsetWidth < innerWidth - 8; tip.style.left = `${Math.max(8, right ? r.right + 10 : r.left - tip.offsetWidth - 10)}px`; tip.style.top = `${Math.max(8, r.top + 12)}px`; };
  document.addEventListener('pointerover', showTip); document.addEventListener('focusin', showTip); document.addEventListener('scroll', () => { tip.hidden = true; }, true);
  // Вход по паролю: одинаковый в обеих панелях
  const problem = (e) => ({ 401: 'Неверный пароль.', 429: 'Слишком много попыток. Подождите 15 минут.', 503: 'Панель ещё не включена: добавьте ADMIN_PASSWORD (не короче 10 знаков) и базу в Cloudflare.' }[e.status] || 'Нет связи с сервером. Попробуйте ещё раз.');
  const loginForm = (title, name, error) => `<form class="login"><h1>${title}</h1><p class="soft">${esc(name)}</p><label for="pw">Пароль</label><input id="pw" type="password" autocomplete="current-password" required aria-describedby="pe"><p class="bad" id="pe" role="alert">${esc(error)}</p><button class="btn go">Войти</button></form>`;
  async function call(url, body) {
    const response = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || 'error'), { status: response.status, text: data.text });
    return data;
  }

  return { esc, icon, I, DAYS, iso, num, today, weekday, human, short, money, plural, load, store, toast, columns, table, liquidNav, problem, loginForm, call };
})();
