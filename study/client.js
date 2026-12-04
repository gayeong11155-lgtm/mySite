const storageKey = 'kkalkkali-study-v1';
const byId = (id) => document.getElementById(id);
const goalForm = byId('goal-form');
const entryForm = byId('entry-form');
const wrongInput = byId('wrong');
const reviewDate = byId('review-date');
const status = byId('status');
let state = { goal: null, records: [] };
let activeEdit = null;

try {
  const saved = localStorage.getItem(storageKey);
  if (saved) state = JSON.parse(saved);
} catch {
  status.textContent = '저장한 학습 기록을 불러오지 못했습니다.';
}

function localDate(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

function deadline(start) {
  const date = new Date(start + 'T12:00:00');
  date.setDate(date.getDate() + 27);
  return localDate(date);
}

function save(next, message) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    status.textContent = '기록을 저장하지 못했습니다. 브라우저 저장 공간 설정을 확인해 주세요.';
    return false;
  }
  state = next;
  status.textContent = message;
  render();
  return true;
}

function element(tag, content, className) {
  const node = document.createElement(tag);
  node.textContent = content;
  if (className) node.className = className;
  return node;
}

function action(label, callback) {
  const button = element('button', label, 'secondary');
  button.type = 'button';
  button.addEventListener('click', callback);
  return button;
}

function changeReview(id, number, completed) {
  const records = state.records.map((record) => record.id === id
    ? { ...record, completed: completed
      ? [...record.completed, number]
      : record.completed.filter((item) => item !== number) }
    : record);
  save({ ...state, records }, completed ? '복습을 완료했습니다.' : '복습 완료를 취소했습니다.');
}

function render() {
  const { goal, records } = state;
  const today = localDate();
  const end = goal ? deadline(goal.start) : null;
  const eligible = records.filter((record) => record.date <= today &&
    (!goal || (record.date >= goal.start && record.date <= end)));
  const rounds = new Set(eligible.map((record) => record.round.replace(/\s+/g, '').toLowerCase()));
  byId('progress-count').textContent = rounds.size + ' / 3회';
  byId('progress-bar').value = Math.min(rounds.size, 3);
  byId('goal-summary').textContent = goal
    ? goal.name + ' · ' + goal.start + ' ~ ' + end
    : '목표를 등록하면 4주 동안의 완료 회차를 집계합니다.';

  const reviewItems = records
    .filter((record) => record.reviewDate && record.reviewDate <= today)
    .sort((a, b) => a.reviewDate.localeCompare(b.reviewDate))
    .flatMap((record) => record.wrong.filter((number) => !record.completed.includes(number))
      .map((number) => {
        const item = document.createElement('li');
        const detail = document.createElement('div');
        detail.append(element('h3', record.round + ' · ' + number + '번'),
          element('p', '예정일 ' + record.reviewDate));
        item.append(detail, action('복습 완료', () => changeReview(record.id, number, true)));
        return item;
      }));
  byId('reviews').replaceChildren(...reviewItems);
  byId('review-empty').hidden = reviewItems.length > 0;

  const recordItems = [...records].sort((a, b) => b.date.localeCompare(a.date)).map((record) => {
    const item = document.createElement('li');
    const head = element('div', '', 'record-head');
    const detail = document.createElement('div');
    detail.append(element('h3', record.round), element('p', '학습일 ' + record.date +
      (record.reviewDate ? ' · 복습 예정일 ' + record.reviewDate : ' · 오답 없음')));
    head.append(detail, action('수정', () => edit(record)));
    item.append(head);
    if (record.wrong.length) {
      const questions = element('ul', '', 'questions');
      record.wrong.forEach((number) => {
        const completed = record.completed.includes(number);
        const question = document.createElement('li');
        question.append(element('span', number + '번 · ' + (completed ? '복습 완료' : '복습 예정')),
          action(completed ? '완료 취소' : '복습 완료', () => changeReview(record.id, number, !completed)));
        questions.append(question);
      });
      item.append(questions);
    }
    return item;
  });
  byId('records').replaceChildren(...recordItems);
  byId('records-empty').hidden = records.length > 0;
}

function edit(record) {
  activeEdit = record.id;
  byId('study-date').value = record.date;
  byId('round').value = record.round;
  wrongInput.value = record.wrong.join(', ');
  reviewDate.value = record.reviewDate;
  wrongInput.setCustomValidity('');
  reviewDate.setCustomValidity('');
  byId('save-entry').textContent = '변경 저장';
  byId('cancel-edit').hidden = false;
  byId('round').focus();
}

function resetEntry() {
  activeEdit = null;
  entryForm.reset();
  byId('study-date').value = localDate();
  wrongInput.setCustomValidity('');
  reviewDate.setCustomValidity('');
  byId('save-entry').textContent = '기록 추가';
  byId('cancel-edit').hidden = true;
}

goalForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = byId('goal-name').value.trim();
  if (!name) {
    status.textContent = '목표 이름을 입력해 주세요.';
    return;
  }
  save({ ...state, goal: { name, start: byId('goal-start').value } }, '목표를 저장했습니다.');
});

wrongInput.addEventListener('input', () => {
  wrongInput.setCustomValidity('');
  reviewDate.setCustomValidity('');
});
reviewDate.addEventListener('input', () => reviewDate.setCustomValidity(''));
byId('cancel-edit').addEventListener('click', resetEntry);

entryForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const round = byId('round').value.trim();
  if (!round) {
    status.textContent = '기출 회차를 입력해 주세요.';
    return;
  }
  const tokens = wrongInput.value.trim().split(/[,\s]+/).filter(Boolean);
  if (tokens.some((token) => !/^\d+$/.test(token) || !Number.isSafeInteger(Number(token)) || Number(token) < 1)) {
    wrongInput.setCustomValidity('틀린 문제 번호는 1 이상의 정수로 입력해 주세요.');
    wrongInput.reportValidity();
    return;
  }
  const wrong = [...new Set(tokens.map(Number))].sort((a, b) => a - b);
  if (wrong.length && !reviewDate.value) {
    reviewDate.setCustomValidity('오답의 복습 예정일을 입력해 주세요.');
    reviewDate.reportValidity();
    return;
  }
  const previous = state.records.find((record) => record.id === activeEdit);
  const record = {
    id: previous?.id ?? crypto.randomUUID(),
    date: byId('study-date').value,
    round,
    wrong,
    reviewDate: wrong.length ? reviewDate.value : '',
    completed: previous?.completed.filter((number) => wrong.includes(number)) ?? [],
  };
  const records = previous
    ? state.records.map((item) => item.id === record.id ? record : item)
    : [...state.records, record];
  if (save({ ...state, records }, '풀이 기록을 저장했습니다.')) resetEntry();
});

byId('goal-name').value = state.goal?.name ?? '';
byId('goal-start').value = state.goal?.start ?? localDate();
resetEntry();
render();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) render();
});
