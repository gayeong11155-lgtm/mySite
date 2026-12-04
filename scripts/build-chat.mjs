import { mkdir, readFile, writeFile } from 'node:fs/promises';

const [worker, home, brand, vision, chat, client, study, studyClient] = await Promise.all([
  readFile('worker/index.js', 'utf8'),
  readFile('index.html', 'utf8'),
  readFile('assets/finance-brand.webp'),
  readFile('assets/finance-vision-2027.webp'),
  readFile('worker/chat.html', 'utf8'),
  readFile('worker/chat-client.js', 'utf8'),
  readFile('study/index.html', 'utf8'),
  readFile('study/client.js', 'utf8'),
]);

const images = {
  '/assets/finance-brand.webp': brand.toString('base64'),
  '/assets/finance-vision-2027.webp': vision.toString('base64'),
};
const assets = { home, images, chat, client, study, studyClient };
await mkdir('dist/server', { recursive: true });
await writeFile('dist/server/index.js', 'const assets = ' + JSON.stringify(assets) + ';\n' + worker);
