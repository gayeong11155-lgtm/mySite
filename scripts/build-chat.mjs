import { mkdir, readFile, writeFile } from 'node:fs/promises';

const [worker, home, stage, chat, client, study, studyClient] = await Promise.all([
  readFile('worker/index.js', 'utf8'),
  readFile('index.html', 'utf8'),
  readFile('assets/comedy-stage.png'),
  readFile('worker/chat.html', 'utf8'),
  readFile('worker/chat-client.js', 'utf8'),
  readFile('study/index.html', 'utf8'),
  readFile('study/client.js', 'utf8'),
]);

const assets = { home, stage: stage.toString('base64'), chat, client, study, studyClient };
await mkdir('dist/server', { recursive: true });
await writeFile('dist/server/index.js', 'const assets = ' + JSON.stringify(assets) + ';\n' + worker);
