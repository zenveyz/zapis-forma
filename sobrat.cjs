// Собирает форму в один файл forma.html: его можно открыть двойным щелчком или отправить клиенту.
// Запуск после изменений в config.js:  node sobrat.cjs
const fs = require('node:fs');
const read = (name) => fs.readFileSync(`${__dirname}/public/${name}`, 'utf8');
const inline = (code) => `<script>\n${code.replace(/<\/script/gi, '<\\/script')}\n</script>`;

const qr = `data:image/svg+xml,${encodeURIComponent(read('demo-qr.svg'))}`;
const booking = read('booking.js').replace('`${BASE}demo-qr.svg`', () => JSON.stringify(qr));
const page = read('index.html')
  .replace('<script src="config.js"></script>', () => inline(read('config.js')))
  .replace('<script src="booking.js"></script>', () => inline(booking));
if (/src="(config|booking)\.js"/.test(page) || booking.includes('${BASE}demo-qr')) throw new Error('Не удалось собрать: изменилась разметка index.html или booking.js');
fs.writeFileSync(`${__dirname}/forma.html`, page);
console.log('Готово: forma.html');
