// ===== НАСТРОЙКИ КЛИНИКИ =====
// Для новой клиники меняй только этот файл. booking.js и worker.js трогать не нужно.
// Не пиши сюда токен бота: этот файл видят все посетители сайта.
//
// Любой текст можно написать двумя способами:
//   'Чистка зубов'                                  — одинаково на всех языках
//   { ru: 'Чистка', uz: 'Tozalash', en: 'Cleaning' } — для каждого языка свой

globalThis.BOOKING_CONFIG = {

  // ----- Клиника -----
  clinic: {
    name: 'Стоматология «Пример»',
    phone: '+998 00 000-00-00',
    address: { ru: 'Ташкент, ул. Примерная, 1', uz: 'Toshkent, Namuna ko‘chasi, 1', en: '1 Example St, Tashkent' },
    hours: { ru: 'Пн–Пт 9:00–18:00, Сб 9:00–13:00, Вс — выходной', uz: 'Du–Ju 9:00–18:00, Sh 9:00–13:00, Yakshanba — dam olish kuni', en: 'Mon–Fri 9:00–18:00, Sat 9:00–13:00, Sunday closed' },
    location: null,                 // точка на карте для бота: { lat: 41.31, lng: 69.35 }; null — без карты
    site: '',                       // адрес сайта для кнопки «Записаться» в боте: 'https://klinika.uz'
    privacyUrl: ''                  // страница с политикой конфиденциальности, например 'privacy.html'
  },

  // ----- Куда уходят заявки -----
  // 'demo' — ничего не отправляется, только показ клиенту.
  // ''     — сайт и worker.js на одном адресе (обычный вариант).
  // 'https://zapis.klinika.uz' — worker.js живёт отдельно, а сайт на Tilda, WordPress и т. п.
  apiUrl: 'demo',
  allowedSites: [],                 // только для отдельного адреса: ['https://klinika.uz']

  // ----- Telegram-бот клиники -----
  // Имя бота без @. После записи пациент увидит ссылку, QR-код и код заявки, а бот пришлёт ему статус.
  // '' — без бота для пациента, клиника подтверждает запись звонком.
  telegramBot: 'primer_stom_bot',
  codePrefix: 'ST',                 // начало кода заявки, 2 латинские буквы: ST-4K7P2Q

  // ----- Языки: первый — основной. Один язык — переключатель исчезнет -----
  languages: ['ru', 'uz', 'en'],

  // При первом входе на сайт спросить язык и показать направления. Во второй раз не спрашивает. false — выключить
  welcome: true,

  // ----- Дизайн формы -----
  // 'chat' — переписка, 'screens' — цветные экраны, 'ticket' — талон, 'wheel' — колесо, 'classic' — прежний вид.
  // Это только начальный выбор: потом владелец меняет дизайн и цвет сам в панели admin.html.
  design: 'chat',
  designColor: 0,                   // номер цвета у дизайна: 0, 1, 2 или 3

  // ----- Внешний вид для design: 'classic' -----
  theme: {
    button: '#0f3a3d',              // главные кнопки
    dark: '#0f3a3d',                // текст, выбранный день и время
    accent: '#3f7a75',              // цены, скидка, галочка; из него получаются светлые подложки
    background: '#f7faf9',          // фон окна
    radius: 20,                     // скругление карточек: 0 — строгие углы, 24 — очень мягкие
    roundButtons: true,             // true — кнопки-«пилюли», false — скругление как у карточек
    fontTitle: 'Georgia, serif',    // шрифт заголовков; 'inherit' — как текст
    fontText: 'Onest, Arial, sans-serif', // шрифт текста; 'inherit' — как на сайте клиники
    fontUrl: 'https://fonts.googleapis.com/css2?family=Onest:wght@400;600;700&display=swap' // откуда взять шрифт; '' — не загружать
  },

  // ----- Цены -----
  currency: { ru: 'сум', uz: 'so‘m', en: 'UZS' },
  discount: 5,                      // скидка за онлайн-запись в процентах; 0 — без скидки
  roundTo: 500,                     // до скольких округлять цену со скидкой

  // ----- Расписание -----
  timezone: 'Asia/Tashkent',
  // Часы приёма: from — первый приём, to — когда клиника закрывается, step — минут на приём, breaks — перерывы.
  // Можно и точным списком: 1: ['09:00', '10:30', '12:00']. null — выходной.
  schedule: {
    1: { from: '09:00', to: '18:00', step: 60, breaks: [['13:00', '14:00']] }, // понедельник
    2: { from: '09:00', to: '18:00', step: 60, breaks: [['13:00', '14:00']] },
    3: { from: '09:00', to: '18:00', step: 60, breaks: [['13:00', '14:00']] },
    4: { from: '09:00', to: '18:00', step: 60, breaks: [['13:00', '14:00']] },
    5: { from: '09:00', to: '18:00', step: 60, breaks: [['13:00', '14:00']] },
    6: ['09:00', '10:00', '11:00', '12:00'],                                   // суббота
    0: null                                                                    // воскресенье
  },
  daysOff: ['2027-01-01'],          // праздники, когда клиника закрыта
  minHoursAhead: 2,                 // за сколько часов до приёма ещё можно записаться
  maxDaysAhead: 60,                 // на сколько дней вперёд открыта запись
  patientsPerSlot: 1,               // сколько пациентов на одно время (например, 2 врача — 2)

  // ----- Какие поля спрашивать: true — обязательно, 'optional' — по желанию, false — не показывать -----
  // Имя и телефон спрашиваются всегда.
  fields: { lastName: true, email: false, notes: 'optional' },

  // ----- Услуги -----
  // ВНИМАНИЕ: цены и список услуг здесь — ПРИМЕР. Перед запуском поставь настоящие из прайса клиники.
  // У направления:
  //   id    — код латиницей: <button data-booking-group="kids"> откроет его описание
  //   icon  — 'chat', 'sparkle', 'tooth', 'root', 'smile', 'crown', 'braces', 'cross', 'implant'
  //   about — описание: пациент видит его рядом с ценами до записи
  // У услуги:
  //   id    — код латиницей, у каждой свой
  //   price — цена; null — «по договорённости»
  //   max   — верхняя граница: price 150000 и max 850000 покажет «150 000 – 850 000»
  //   unit  — 'tooth' за зуб, 'canal' за канал, 'cavity' за полость
  //   exact: true — точная цена. У остальных в итоге и в боте будет «от …», потому что сумма известна после осмотра
  //   extraPerson — цена за каждого следующего человека (появится экран «Сколько человек?»)
  //   priceOnly: true — только в списке цен, записаться отдельно нельзя
  services: [
    {
      id: 'consultation', icon: 'chat',
      title: { ru: 'Консультация и диагностика', uz: 'Konsultatsiya va diagnostika', en: 'Consultation and diagnostics' },
      about: {
        ru: 'С этого стоит начать. Врач осмотрит зубы и дёсны, объяснит варианты лечения и назовёт точную стоимость.',
        uz: 'Shundan boshlagan ma’qul. Shifokor tish va milklarni ko‘radi, davolash usullarini tushuntiradi va aniq narxni aytadi.',
        en: 'The best place to start. The dentist examines your teeth and gums, explains the options and gives you the exact cost.'
      },
      items: [
        { id: 'consultation', price: 50000, exact: true, extraPerson: 20000, name: { ru: 'Осмотр и консультация', uz: 'Ko‘rik va maslahat', en: 'Exam and consultation' } },
        { id: 'xray', price: 50000, name: { ru: 'Снимок одного зуба', uz: 'Bitta tish rentgeni', en: 'Single tooth X-ray' } },
        { id: 'panorama', price: 120000, name: { ru: 'Панорамный снимок', uz: 'Panoramali rentgen', en: 'Panoramic X-ray' } },
        { id: 'treatment-plan', price: 100000, name: { ru: 'План лечения', uz: 'Davolash rejasi', en: 'Treatment plan' } }
      ]
    },
    {
      id: 'hygiene', icon: 'sparkle',
      title: { ru: 'Гигиена и отбеливание', uz: 'Gigiyena va oqartirish', en: 'Hygiene and whitening' },
      about: {
        ru: 'Чистка от камня и налёта, укрепление эмали и отбеливание.',
        uz: 'Tosh va karashdan tozalash, emalni mustahkamlash va oqartirish.',
        en: 'Tartar and plaque removal, enamel strengthening and whitening.'
      },
      items: [
        { id: 'cleaning', price: 250000, max: 400000, name: { ru: 'Профессиональная чистка', uz: 'Professional tozalash', en: 'Professional cleaning' } },
        { id: 'fluoride', price: 150000, name: { ru: 'Укрепление эмали фтором', uz: 'Emalni ftor bilan mustahkamlash', en: 'Fluoride treatment' } },
        { id: 'whitening', price: 1500000, max: 2500000, name: { ru: 'Отбеливание в клинике', uz: 'Klinikada oqartirish', en: 'In-office whitening' } },
        { id: 'gums', price: 200000, name: { ru: 'Лечение дёсен', uz: 'Milklarni davolash', en: 'Gum treatment' } }
      ]
    },
    {
      id: 'treatment', icon: 'tooth',
      title: { ru: 'Лечение зубов', uz: 'Tishlarni davolash', en: 'Dental treatment' },
      about: {
        ru: 'Лечим кариес и воспаление нерва, восстанавливаем зуб пломбой. Цена зависит от размера полости и числа каналов.',
        uz: 'Karies va nerv yallig‘lanishini davolaymiz, tishni plomba bilan tiklaymiz. Narx kovak hajmi va kanallar soniga bog‘liq.',
        en: 'We treat cavities and nerve inflammation and restore the tooth. The price depends on the size of the cavity and the number of canals.'
      },
      items: [
        { id: 'filling', price: 200000, max: 600000, unit: 'cavity', name: { ru: 'Лечение кариеса, пломба', uz: 'Kariesni davolash, plomba', en: 'Cavity treatment and filling' } },
        { id: 'restoration', price: 500000, max: 900000, unit: 'tooth', name: { ru: 'Художественная реставрация', uz: 'Badiiy restavratsiya', en: 'Aesthetic restoration' } },
        { id: 'root-canal', price: 300000, max: 500000, unit: 'canal', name: { ru: 'Лечение каналов', uz: 'Kanallarni davolash', en: 'Root canal treatment' } },
        { id: 'temporary-filling', price: 50000, name: { ru: 'Временная пломба', uz: 'Vaqtincha plomba', en: 'Temporary filling' } },
        { id: 'anesthesia', price: 50000, priceOnly: true, name: { ru: 'Анестезия', uz: 'Anesteziya', en: 'Anesthesia' } }
      ]
    },
    {
      id: 'kids', icon: 'smile',
      title: { ru: 'Детская стоматология', uz: 'Bolalar stomatologiyasi', en: 'Children’s dentistry' },
      about: {
        ru: 'Осмотр, лечение и защита молочных и первых постоянных зубов.',
        uz: 'Sut tishlari va birinchi doimiy tishlarni ko‘rish, davolash va himoyalash.',
        en: 'Check-ups, treatment and protection for baby teeth and first permanent teeth.'
      },
      items: [
        { id: 'kids-exam', price: 50000, exact: true, name: { ru: 'Осмотр ребёнка', uz: 'Bolani ko‘rikdan o‘tkazish', en: 'Child check-up' } },
        { id: 'kids-filling', price: 150000, max: 400000, unit: 'tooth', name: { ru: 'Лечение молочного зуба', uz: 'Sut tishini davolash', en: 'Baby tooth treatment' } },
        { id: 'sealant', price: 150000, unit: 'tooth', name: { ru: 'Герметизация фиссур', uz: 'Fissuralarni germetiklash', en: 'Fissure sealant' } },
        { id: 'kids-extraction', price: 80000, max: 150000, unit: 'tooth', name: { ru: 'Удаление молочного зуба', uz: 'Sut tishini olish', en: 'Baby tooth extraction' } }
      ]
    },
    {
      id: 'prosthetics', icon: 'crown',
      title: { ru: 'Коронки и протезы', uz: 'Qoplama va protezlar', en: 'Crowns and dentures' },
      about: {
        ru: 'Восстанавливаем разрушенные и потерянные зубы. Материал и вид протеза подбирают после осмотра.',
        uz: 'Yemirilgan va yo‘qotilgan tishlarni tiklaymiz. Material va protez turi ko‘rikdan so‘ng tanlanadi.',
        en: 'We restore damaged and missing teeth. The material and type are chosen after an exam.'
      },
      items: [
        { id: 'metal-ceramic', price: 700000, max: 1200000, unit: 'tooth', name: { ru: 'Металлокерамическая коронка', uz: 'Metallokeramik qoplama', en: 'Metal-ceramic crown' } },
        { id: 'zirconia', price: 1500000, max: 2500000, unit: 'tooth', name: { ru: 'Циркониевая коронка', uz: 'Sirkoniy qoplama', en: 'Zirconia crown' } },
        { id: 'veneer', price: 2000000, max: 3500000, unit: 'tooth', name: { ru: 'Керамический винир', uz: 'Keramik vinir', en: 'Ceramic veneer' } },
        { id: 'denture', price: 1500000, max: 4000000, name: { ru: 'Съёмный протез', uz: 'Olinadigan protez', en: 'Removable denture' } }
      ]
    },
    {
      id: 'orthodontics', icon: 'braces',
      title: { ru: 'Исправление прикуса', uz: 'Tishlovni to‘g‘rilash', en: 'Orthodontics' },
      about: {
        ru: 'Брекеты и элайнеры для выравнивания зубов. Срок и цену врач назовёт после диагностики.',
        uz: 'Tishlarni tekislash uchun breketlar va elaynerlar. Muddat va narxni shifokor diagnostikadan so‘ng aytadi.',
        en: 'Braces and aligners to straighten teeth. The dentist gives you the timing and cost after diagnostics.'
      },
      items: [
        { id: 'ortho-consultation', price: 100000, exact: true, name: { ru: 'Консультация ортодонта', uz: 'Ortodont konsultatsiyasi', en: 'Orthodontist consultation' } },
        { id: 'braces', price: 5000000, max: 10000000, name: { ru: 'Металлические брекеты', uz: 'Metall breketlar', en: 'Metal braces' } },
        { id: 'aligners', price: null, name: { ru: 'Элайнеры', uz: 'Elaynerlar', en: 'Clear aligners' } },
        { id: 'retainer', price: 500000, max: 900000, name: { ru: 'Ретейнер после лечения', uz: 'Davolashdan keyingi reteyner', en: 'Retainer after treatment' } }
      ]
    },
    {
      id: 'surgery', icon: 'cross',
      title: { ru: 'Удаление и хирургия', uz: 'Tish olish va jarrohlik', en: 'Extractions and surgery' },
      about: {
        ru: 'Удаление зубов, в том числе зубов мудрости, и небольшие операции.',
        uz: 'Tishlarni, jumladan aql tishlarini olish va kichik operatsiyalar.',
        en: 'Tooth extractions, including wisdom teeth, and minor surgery.'
      },
      items: [
        { id: 'extraction', price: 200000, max: 350000, unit: 'tooth', name: { ru: 'Удаление зуба', uz: 'Tishni olish', en: 'Tooth extraction' } },
        { id: 'wisdom', price: 500000, max: 1000000, unit: 'tooth', name: { ru: 'Удаление зуба мудрости', uz: 'Aql tishini olish', en: 'Wisdom tooth extraction' } },
        { id: 'abscess', price: 300000, max: 500000, name: { ru: 'Вскрытие абсцесса', uz: 'Abssessni ochish', en: 'Abscess drainage' } }
      ]
    },
    {
      id: 'implants', icon: 'implant',
      title: { ru: 'Имплантация', uz: 'Implantatsiya', en: 'Dental implants' },
      about: {
        ru: 'Имплант заменяет корень потерянного зуба, на него ставят коронку. Начните с консультации.',
        uz: 'Implant yo‘qotilgan tish ildizining o‘rnini bosadi, ustiga qoplama o‘rnatiladi. Konsultatsiyadan boshlang.',
        en: 'An implant replaces the root of a missing tooth and holds a crown. Start with a consultation.'
      },
      items: [
        { id: 'implant', price: 2500000, max: 5000000, unit: 'tooth', name: { ru: 'Установка импланта', uz: 'Implant o‘rnatish', en: 'Implant placement' } },
        { id: 'implant-crown', price: 1500000, max: 2500000, unit: 'tooth', name: { ru: 'Коронка на имплант', uz: 'Implantga qoplama', en: 'Crown on an implant' } },
        { id: 'bone-graft', price: 2000000, max: 4000000, name: { ru: 'Наращивание кости', uz: 'Suyakni ko‘paytirish', en: 'Bone grafting' } }
      ]
    }
  ],

  // ----- Свои надписи (необязательно) -----
  // Любую надпись из списка TEXTS в booking.js можно заменить:
  // texts: { ru: { category: 'Что вас беспокоит?', submit: 'Записаться' } }
  texts: {}
};
