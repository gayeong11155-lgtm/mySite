const isCeo = location.pathname === '/ceo';
const select = document.querySelector('#visitor');
const list = document.querySelector('#messages');
const form = document.querySelector('#composer');
const field = document.querySelector('#body');
const send = document.querySelector('#send');
const status = document.querySelector('#status');
let lastMessage = null;
let refreshing = false;
let sending = false;

if (isCeo) {
  document.title = 'CEO 채팅 관리 | (주)깔깔이';
  document.querySelector('#title').textContent = 'CEO 채팅 관리';
  document.querySelector('#intro').textContent = '방문자 대화를 선택해 답장을 보내세요.';
  document.querySelector('#threads').hidden = false;
  send.disabled = true;
}

function endpoint(visitor) {
  return isCeo ? '/api/ceo?visitor=' + encodeURIComponent(visitor) : '/api/chat';
}

async function api(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '요청을 처리하지 못했습니다.');
  return data;
}

async function refresh() {
  if (refreshing || document.hidden) return;
  refreshing = true;
  try {
    if (isCeo) {
      const threads = await api('/api/ceo/threads');
      const selection = select.value;
      const options = threads.map((thread) => new Option(
        (thread.email || '방문자 ' + thread.id.slice(-6)) +
          (thread.sender === 'visitor' ? ' · 방문자 메시지' : ''),
        thread.id
      ));
      select.replaceChildren(new Option('대화를 선택해 주세요', ''), ...options);
      select.value = selection;
      if (!select.value) return;
    }

    const visitor = select.value;
    const messages = await api(endpoint(visitor));
    if (isCeo && select.value !== visitor) return;
    const latest = messages.at(-1)?.id ?? null;
    if (latest === lastMessage) return;

    const items = messages.map((message) => {
      const item = document.createElement('li');
      const author = document.createElement('strong');
      const body = document.createElement('div');
      author.textContent = message.sender === 'ceo' ? 'CEO' : isCeo ? '방문자' : '나';
      body.textContent = message.body;
      item.classList.toggle('mine', message.sender === (isCeo ? 'ceo' : 'visitor'));
      item.append(author, body);
      return item;
    });
    list.replaceChildren(...items);
    list.scrollTop = list.scrollHeight;
    lastMessage = latest;
  } catch (error) {
    status.textContent = error.message;
  } finally {
    refreshing = false;
  }
}

select.addEventListener('change', () => {
  lastMessage = null;
  list.replaceChildren();
  field.value = '';
  status.textContent = '';
  send.disabled = sending || !select.value;
  void refresh();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const visitor = select.value;
  const body = field.value.trim();
  if (sending || (isCeo && !visitor)) return;
  if (!body) {
    status.textContent = '메시지를 입력해 주세요.';
    return;
  }
  sending = true;
  send.disabled = true;
  status.textContent = '';
  try {
    await api(endpoint(visitor), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body }),
    });
    if (select.value === visitor && field.value.trim() === body) field.value = '';
    status.textContent = '메시지를 보냈습니다.';
    await refresh();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    sending = false;
    send.disabled = isCeo && !select.value;
  }
});

void refresh();
setInterval(refresh, 4000);
document.addEventListener('visibilitychange', refresh);
