'use strict';
// ===== Cấu hình =====
const STORES = [
  { id: 'C1-C2', file: 'vocab_C1-C2.json' },
  { id: 'B1-B2', file: 'vocab_B1-B2.json' }
];
const SIZE = 30;   // số từ tối đa mỗi gói
const ROUND = 5;   // số cặp tối đa mỗi lượt Matching
const KEY = 'vocab-progress-v1', HKEY = 'vocab-history-v1', SKEY = 'vocab-settings-v1';
const GKEY = 'vocab-game-v1';      // XP, streak, biệt danh
const SSKEY = 'vocab-session-v1';  // phiên đang học (sessionStorage: còn sau khi tải lại, riêng từng tab)
const AFFIX_KEY = 'affix-learning-v1';
const XP_NEW_WORD = 5, SCORE_VERSION = 2, TZ = 'Asia/Ho_Chi_Minh';
const REVIEW_DAYS = [1, 3, 7, 14];
const DAILY_QUOTES = [
  { en: 'Small steps still move you forward.', vi: 'Những bước nhỏ vẫn đưa bạn tiến lên.' },
  { en: 'Progress grows where patience stays.', vi: 'Tiến bộ nảy mầm từ sự kiên trì.' },
  { en: 'Every word learned opens a new door.', vi: 'Mỗi từ vựng được học mở ra một cánh cửa mới.' },
  { en: 'Keep showing up; your future self will thank you.', vi: 'Cứ tiếp tục cố gắng, phiên bản tương lai sẽ cảm ơn bạn.' },
  { en: 'You do not have to be perfect to improve.', vi: 'Bạn không cần hoàn hảo để trở nên tốt hơn.' }
];
const RECOVERY_QUOTES = [
  { en: 'Mistakes are proof that you are trying.', vi: 'Mắc lỗi là dấu hiệu bạn đang nỗ lực.' },
  { en: 'A wrong answer is one step closer to a right one.', vi: 'Một đáp án sai đưa bạn gần hơn tới đáp án đúng.' },
  { en: 'Learn from this moment, then try again.', vi: 'Học từ khoảnh khắc này, rồi thử lại nhé.' },
  { en: 'You are building skill, not chasing perfection.', vi: 'Bạn đang rèn kỹ năng, không phải chạy theo sự hoàn hảo.' },
  { en: 'Breathe, remember, and give it another go.', vi: 'Hít thở, nhớ lại và thử thêm lần nữa.' },
  { en: 'Every mistake gives your brain a chance to learn.', vi: 'Mỗi lỗi sai cho bạn thêm một cơ hội để học.' },
  { en: 'Take your time; progress is still progress.', vi: 'Cứ từ từ nhé, tiến bộ vẫn là tiến bộ.' },
  { en: 'You can try again with what you know now.', vi: 'Bạn có thể thử lại với điều mình vừa học được.' }
];
const PRAISE_QUOTES = [
  { en: 'Well done! Your effort is paying off.', vi: 'Làm tốt lắm! Nỗ lực của bạn đang mang lại kết quả.' },
  { en: 'You got it—keep that momentum going.', vi: 'Bạn làm được rồi—hãy tiếp tục đà tiến bộ này nhé.' },
  { en: 'Great work! One more step forward.', vi: 'Tuyệt vời! Thêm một bước tiến nữa rồi.' },
  { en: 'Correct! You are growing your skills every day.', vi: 'Chính xác! Bạn đang rèn kỹ năng mỗi ngày.' },
  { en: 'That answer shows how far you have come.', vi: 'Câu trả lời này cho thấy bạn đã tiến xa thế nào.' },
  { en: 'Brilliant effort—be proud of your progress.', vi: 'Nỗ lực xuất sắc—hãy tự hào về tiến bộ của mình.' }
];
let lastFeedbackQuote = { ok: -1, bad: -1 };

// ===== Tiện ích =====
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const norm = s => s.normalize('NFC').trim().toLowerCase().replace(/’/g, "'");
// So sánh đáp án gõ: bỏ khoảng trắng thừa, không phân biệt hoa/thường, KHÔNG bỏ dấu hay ký tự.
const normAnswer = s => norm(s).replace(/\s+/g, ' ');
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rnd = n => Math.floor(Math.random() * n);
function shuffle(a) { // trả về bản sao đã xáo, không đụng vào mảng gốc
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
function randomFeedbackQuote(correct) {
  const kind = correct ? 'ok' : 'bad', quotes = correct ? PRAISE_QUOTES : RECOVERY_QUOTES;
  let index = rnd(quotes.length);
  if (quotes.length > 1 && index === lastFeedbackQuote[kind]) index = (index + 1 + rnd(quotes.length - 1)) % quotes.length;
  lastFeedbackQuote[kind] = index;
  return quotes[index];
}
function makeFeedback(type, message) {
  return { t: type, m: message, quote: randomFeedbackQuote(type === 'ok') };
}
const DUNGEON_MONSTERS = {
  slime: { title: 'Slime thân thiện', description: 'Quái cơ bản — trả lời đúng một câu để đánh bại.' },
  armored_skeleton: { title: 'Bộ xương giáp trụ', description: 'Trả lời đúng 3 câu liên tiếp để phá giáp. Sai sẽ đặt lại chuỗi.' },
  mimic: { title: 'Rương Mimic tinh nghịch', description: 'Chọn đúng từ khớp với nghĩa; đáp án nhiễu được lấy từ kho từ.' },
  dark_mage: { title: 'Pháp sư bóng đêm', description: 'Trả lời trong 12 giây — đủ thời gian suy nghĩ nhưng cần tập trung.' }
};
function dungeonArt(type) {
  const face = '<circle cx="42" cy="49" r="3.5" fill="#332947"/><circle cx="58" cy="49" r="3.5" fill="#332947"/><path d="M43 60q7 7 14 0" fill="none" stroke="#332947" stroke-width="3" stroke-linecap="round"/>';
  const art = {
    slime: `<path d="M20 70c0-22 8-39 30-39s30 17 30 39c0 11-11 17-30 17S20 81 20 70Z" fill="#91e4b7" stroke="#3b765f" stroke-width="4"/>${face}<path d="M31 39q5-9 12-10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
    armored_skeleton: `<path d="M25 42a25 25 0 0 1 50 0v9H25z" fill="#d8c8a9" stroke="#665b75" stroke-width="4"/><path d="M20 42h60l-6-12H26z" fill="#a9c5d5" stroke="#526778" stroke-width="4" stroke-linejoin="round"/><path d="M27 58q23-13 46 0v19q-23 13-46 0z" fill="#8eacc0" stroke="#526778" stroke-width="4" stroke-linejoin="round"/>${face}<path d="M39 72h22" stroke="#526778" stroke-width="3" stroke-linecap="round"/>`,
    mimic: `<path d="M20 42q0-12 12-12h36q12 0 12 12v8H20z" fill="#f3bd72" stroke="#87603f" stroke-width="4"/><path d="M20 50h60v27q0 8-8 8H28q-8 0-8-8z" fill="#d99356" stroke="#87603f" stroke-width="4"/><path d="M48 51v33" stroke="#87603f" stroke-width="4"/>${face}<path d="M44 74h8" stroke="#87603f" stroke-width="3" stroke-linecap="round"/>`,
    dark_mage: `<path d="M22 48 50 15l28 33-9 5v27q-19 12-38 0V53z" fill="#b9a2ed" stroke="#64558d" stroke-width="4" stroke-linejoin="round"/><path d="M35 41q15-9 30 0" fill="none" stroke="#eee8ff" stroke-width="4" stroke-linecap="round"/>${face}<path d="m76 22 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#f7df7e"/>`
  };
  return `<svg class="monster-art monster-art--${type}" viewBox="0 0 100 100" role="img" aria-label="${esc(DUNGEON_MONSTERS[type].title)}">${art[type]}</svg>`;
}
function buildDungeonEncounters(list, offset = 0) {
  const sequence = ['slime', 'armored_skeleton', 'mimic', 'dark_mage'], encounters = [];
  let index = 0, orderIndex = 0;
  while (index < list.length) {
    let type = sequence[orderIndex++ % sequence.length];
    let count = type === 'armored_skeleton' ? 3 : 1;
    if (type === 'armored_skeleton' && list.length - index < count) { type = 'slime'; count = 1; }
    const word = list[index];
    let choices = null;
    if (type === 'mimic') {
      let distractors = pickDistractors(word, { pack: list }, 3, x => x.pos === word.pos);
      if (distractors.length < 3) distractors = pickDistractors(word, { pack: list }, 3, () => true);
      if (distractors.length < 3) type = 'slime';
      else choices = shuffle([word, ...distractors]);
    }
    encounters.push({ type, startIdx: offset + index, endIdx: offset + index + count - 1, correctStreak: 0, choices });
    index += count;
  }
  return encounters;
}
function initDungeonSession(s) {
  s.lives = Number.isInteger(s.lives) ? s.lives : 3;
  s.kills = Number.isInteger(s.kills) ? s.kills : 0;
  s.total = s.list.length;
  if (!Array.isArray(s.encounters)) {
    s.encounters = buildDungeonEncounters(s.list.slice(s.idx || 0), s.idx || 0);
    s.encounterIndex = 0;
  }
  s.encounterIndex = Math.max(0, Math.min(Number(s.encounterIndex) || 0, s.encounters.length - 1));
  s.monstersTotal = Number.isInteger(s.monstersTotal)
    ? s.monstersTotal
    : s.kills + s.encounters.length - (s.encounterIndex || 0);
  const encounter = s.encounters[s.encounterIndex];
  if (encounter && s.idx < encounter.startIdx) s.idx = encounter.startIdx;
  if (!Number.isFinite(s.duration)) s.duration = dungeonDuration(s, encounter);
  if (!Number.isFinite(s.deadline)) s.deadline = Date.now() + s.duration;
}
function dungeonDuration(s, encounter) {
  if (encounter && encounter.type === 'dark_mage') return 12000;
  const word = s.list[s.idx];
  return Math.min(20000, Math.max(15000, 11000 + letterCount(word.word) * 450));
}
function clearDungeonTimer(s = session) {
  if (!s || !s.timerId) return;
  clearInterval(s.timerId);
  s.timers = s.timers.filter(id => id !== s.timerId);
  s.timerId = null;
}
function expireDungeonTurn(s) {
  if (session !== s || s.finished || s.locked) return;
  clearDungeonTimer(s);
  s.locked = true; s.lockedAt = Date.now(); s.lives--;
  record(s.list[s.idx], false);
  const encounter = s.encounters && s.encounters[s.encounterIndex];
  if (encounter && encounter.type === 'armored_skeleton') encounter.correctStreak = 0;
  s.fb = makeFeedback('bad', 'Hết giờ! Hãy ghi nhớ từ này.');
  playAnswerFeedback(false);
  if (s.lives <= 0) finish(); else render();
}
function startDungeonTimer() {
  const s = session;
  if (!s || s.mode !== 'dungeon' || s.finished || s.locked) return;
  clearDungeonTimer(s);
  const update = () => {
    if (session !== s || s.locked) { clearDungeonTimer(s); return; }
    const left = Math.max(0, s.deadline - Date.now());
    const seconds = Math.ceil(left / 1000);
    const label = $('dungeon-seconds'), bar = $('dungeon-timer');
    if (label) label.textContent = seconds;
    if (bar) bar.value = left / 1000;
    if (left <= 0) expireDungeonTurn(s);
  };
  s.timerId = setInterval(update, 100);
  s.timers.push(s.timerId);
  update();
}
function submitDungeonAnswer(value) {
  const s = session;
  if (!s || s.mode !== 'dungeon' || s.locked) return;
  if (Date.now() >= s.deadline) { expireDungeonTurn(s); return; }
  const submittedAt = Date.now();
  if (s.lastSubmitAt && submittedAt - s.lastSubmitAt < 300) return;
  s.lastSubmitAt = submittedAt;
  const val = value === undefined ? (($('dungeon-answer') || {}).value || '') : value;
  const w = s.list[s.idx], encounter = s.encounters[s.encounterIndex];
  if (!normAnswer(val)) {
    s.fb = makeFeedback('bad', 'Nhập hoặc chọn một từ để tấn công.');
    playAnswerFeedback(false); render(); return;
  }
  if (normAnswer(val) !== normAnswer(w.word)) {
    s.attempts++;
    record(w, false);
    if (encounter && encounter.type === 'armored_skeleton') encounter.correctStreak = 0;
    s.fb = makeFeedback('bad', encounter && encounter.type === 'armored_skeleton'
      ? 'Sai rồi! Chuỗi phá giáp đã đặt lại; hãy thử lại trước khi hết giờ.'
      : 'Chưa đúng! Hãy thử lại trước khi hết giờ.');
    playAnswerFeedback(false); render(); return;
  }
  clearDungeonTimer(s);
  s.locked = true; s.lockedAt = Date.now();
  const mastered = s.attempts === 0;
  record(w, mastered);
  if (encounter && encounter.type === 'armored_skeleton') {
    encounter.correctStreak++;
    if (encounter.correctStreak >= 3) {
      s.kills++;
      s.fb = makeFeedback('ok', 'Chuỗi 3 câu đúng đã phá vỡ giáp! Bộ xương được giải thoát.');
    } else {
      s.fb = makeFeedback('ok', `Chính xác! Giáp yếu đi (${encounter.correctStreak}/3 câu liên tiếp).`);
    }
  } else {
    s.kills++;
    s.fb = makeFeedback('ok', mastered
      ? 'Chính xác! Quái vật đã bị đánh bại.'
      : 'Đúng rồi! Quái vật bị đánh bại; từ này sẽ được ôn lại vì bạn đã thử sai.');
  }
  playAnswerFeedback(true);
  render();
}
function submitDungeonChoice(index) {
  const s = session, encounter = s && s.encounters[s.encounterIndex];
  if (!s || !encounter || encounter.type !== 'mimic' || s.locked || !encounter.choices[index]) return;
  submitDungeonAnswer(encounter.choices[index].word);
}
function nextDungeon() {
  const s = session;
  if (!s || s.mode !== 'dungeon' || !s.locked) return;
  if (Date.now() - s.lockedAt < 350) return;
  s.idx++;
  if (s.idx >= s.total) { finish(); return; }
  while (s.encounterIndex < s.encounters.length - 1 && s.idx > s.encounters[s.encounterIndex].endIdx) s.encounterIndex++;
  s.locked = false; s.fb = null; s.attempts = 0;
  const encounter = s.encounters[s.encounterIndex];
  s.duration = dungeonDuration(s, encounter);
  s.deadline = Date.now() + s.duration;
  s.top = true; render(); startDungeonTimer();
}

// ===== Trạng thái =====
let store = STORES[0], words = [], order = null, canSave = true;
let progress = {}, history = {}, settings = { sound: true, reduceMotion: false, filter: 'all' };
let session = null, resumableSession = null, lastResult = null, lastHash = location.hash, restoring = false;
let migratedXPWords = false;
let corrupted = false;
const cfg = { mode: 'flash', count: 'all', shuffle: false, dir: 'w2m', quizMode: 'combined' };
const emptyAffixProgress = () => ({ waterDates: { prefix: '', suffix: '' }, unlocked: { prefix: [], suffix: [] }, completed: [], current: null });
function normalizeAffixProgress(value) {
  const state = value && typeof value === 'object' ? value : {};
  const ids = list => Array.isArray(list) ? [...new Set(list.filter(id => typeof id === 'string'))] : [];
  const current = state.current && typeof state.current === 'object' ? state.current : null;
  const legacyWaterDate = typeof state.waterDate === 'string' ? state.waterDate : '';
  const waterDates = state.waterDates && typeof state.waterDates === 'object' ? state.waterDates : {};
  return {
    waterDates: {
      prefix: typeof waterDates.prefix === 'string' ? waterDates.prefix : legacyWaterDate,
      suffix: typeof waterDates.suffix === 'string' ? waterDates.suffix : legacyWaterDate
    },
    view: state.view === 'lesson' ? 'lesson' : 'garden',
    unlocked: {
      prefix: ids(state.unlocked?.prefix),
      suffix: ids(state.unlocked?.suffix)
    },
    completed: ids(state.completed),
    current: current && typeof current.packId === 'string' ? {
      packId: current.packId,
      step: Math.max(0, Math.min(5, Number.isInteger(current.step) ? current.step : 0)),
      selections: Array.isArray(current.selections) ? current.selections.slice(0, 5).map(x => Number.isInteger(x) && x >= 0 ? x : null) : []
    } : null
  };
}
let affixProgress = normalizeAffixProgress(loadJSON(AFFIX_KEY, emptyAffixProgress()));
let affixData = { prefix: null, suffix: null };
let affixDataStatus = 'idle';
let affixDataError = '';

function saveAffixProgress() {
  try {
    if (!canSave) {
      notice('Không lưu được tiến độ vườn tiền tố và hậu tố trên trình duyệt này.');
      return;
    }
    localStorage.setItem(AFFIX_KEY, JSON.stringify(affixProgress));
  } catch (e) {
    canSave = false;
    notice('Không lưu được tiến độ vườn tiền tố và hậu tố trên trình duyệt này.');
  }
}
function validateAffixData(data, type) {
  if (!data || data.type !== type || !Array.isArray(data.packs)) throw new Error(`Dữ liệu ${type} không đúng định dạng.`);
  const ids = new Set();
  for (const pack of data.packs) {
    if (!pack || typeof pack.id !== 'string' || ids.has(pack.id) || !Array.isArray(pack.words) || pack.words.length < 1 || pack.words.length > 5 || !Array.isArray(pack.quiz) || pack.quiz.length !== pack.words.length) {
      throw new Error(`Pack ${pack?.id || '(không có id)'} trong ${type} không hợp lệ.`);
    }
    ids.add(pack.id);
    if (!pack[ type ] || pack.quiz.some(q => !q || typeof q.question_vi !== 'string' || !Array.isArray(q.options) || !q.options.includes(q.answer))) {
      throw new Error(`Nội dung pack ${pack.id} trong ${type} không đầy đủ.`);
    }
  }
  return data.packs.slice().sort((a, b) => a.order - b.order);
}
async function loadAffixData() {
  if (affixDataStatus === 'loading' || affixDataStatus === 'loaded') return;
  affixDataStatus = 'loading';
  affixDataError = '';
  try {
    const [prefixRes, suffixRes] = await Promise.all([
      fetch('vocab_prefixes.json?v=20270102', { cache: 'no-store' }),
      fetch('vocab_suffixes.json?v=20270102', { cache: 'no-store' })
    ]);
    if (!prefixRes.ok || !suffixRes.ok) throw new Error(`HTTP ${!prefixRes.ok ? prefixRes.status : suffixRes.status}`);
    const [prefixData, suffixData] = await Promise.all([prefixRes.json(), suffixRes.json()]);
    affixData = {
      prefix: validateAffixData(prefixData, 'prefix'),
      suffix: validateAffixData(suffixData, 'suffix')
    };
    affixDataStatus = 'loaded';
  } catch (error) {
    console.error('Không tải được dữ liệu tiền tố/hậu tố:', error);
    affixDataStatus = 'error';
    affixDataError = 'Không tải được dữ liệu vườn. Hãy kiểm tra hai file vocab JSON rồi thử lại.';
  }
  if (location.hash === '#garden') render();
}
function affixPack(type, id) {
  return affixData[type]?.find(pack => pack.id === id) || null;
}
function currentAffixPack() {
  return affixProgress.current && (affixPack('prefix', affixProgress.current.packId) || affixPack('suffix', affixProgress.current.packId));
}
function startAffixPack(type, id) {
  const pack = affixPack(type, id);
  if (!pack || !affixProgress.unlocked[type].includes(id)) return;
  if (affixProgress.current?.packId !== id) {
    affixProgress.current = { packId: id, step: 0, selections: [] };
  }
  affixProgress.view = 'lesson';
  saveAffixProgress();
  render();
}
async function waterAffixTree(type) {
  if (!['prefix', 'suffix'].includes(type) || !affixData[type]) return;
  const water = () => {
    affixProgress = normalizeAffixProgress(loadJSON(AFFIX_KEY, affixProgress));
    if (affixProgress.waterDates[type] === today()) return false;
    const pack = affixData[type].find(item => !affixProgress.unlocked[type].includes(item.id));
    if (!pack) return false;
    affixProgress.unlocked[type].push(pack.id);
    affixProgress.waterDates[type] = today();
    saveAffixProgress();
    return true;
  };
  try {
    const changed = navigator.locks
      ? await navigator.locks.request('better-every-day-affix-water', water)
      : water();
    if (!changed && affixProgress.waterDates[type] !== today()) notice('Cây này đã mở hết các pack.');
    render();
  } catch (error) {
    console.error('Không thể tưới cây:', error);
    notice('Không thể lưu lần tưới cây. Hãy thử lại.');
  }
}
function answerAffixQuiz(index) {
  const current = affixProgress.current, pack = currentAffixPack();
  if (!current || !pack || current.step >= pack.quiz.length || current.selections[current.step] != null || !Number.isInteger(index)) return;
  const question = pack.quiz[current.step];
  if (!question.options[index]) return;
  current.selections[current.step] = index;
  saveAffixProgress();
  render();
}
function nextAffixQuestion() {
  const current = affixProgress.current, pack = currentAffixPack();
  if (!current || !pack || current.step >= pack.quiz.length || current.selections[current.step] == null) return;
  current.step++;
  if (current.step === pack.quiz.length && !affixProgress.completed.includes(pack.id)) affixProgress.completed.push(pack.id);
  saveAffixProgress();
  render();
}
function retryAffixQuiz() {
  const pack = currentAffixPack();
  if (!pack) return;
  affixProgress.current = { packId: pack.id, step: 0, selections: [] };
  saveAffixProgress();
  render();
}
function affixWordMarkup(word) {
  const meta = [word.part_of_speech, word.ipa].filter(Boolean);
  return `<li class="affix-word">
    <div class="affix-word-heading"><strong lang="en">${esc(word.word)}</strong>${meta.length ? `<span class="affix-word-meta">${meta.map(esc).join(' · ')}</span>` : ''}</div>
    ${word.meaning_vi ? `<p class="affix-word-meaning">${esc(word.meaning_vi)}</p>` : ''}
    ${word.example_en ? `<div class="affix-example"><p lang="en">${esc(word.example_en)}</p>${word.example_vi ? `<p>${esc(word.example_vi)}</p>` : ''}</div>` : ''}
  </li>`;
}
function affixLessonMarkup(pack) {
  const current = affixProgress.current;
  const isPrefix = !!pack.prefix;
  const label = isPrefix ? 'Tiền tố' : 'Hậu tố';
  const affix = isPrefix ? pack.prefix : pack.suffix;
  const quiz = pack.quiz;
  let quizMarkup;
  if (current.step >= quiz.length) {
    const score = quiz.reduce((total, question, i) => total + (question.options[current.selections[i]] === question.answer ? 1 : 0), 0);
    quizMarkup = `<section class="affix-quiz panel"><h3>Quiz hoàn tất</h3><p class="score">${score}/${quiz.length} câu đúng</p>
      <p>${score === quiz.length ? 'Tuyệt vời! Bạn đã hoàn thành pack.' : 'Pack đã được lưu; bạn có thể làm lại quiz để luyện thêm.'}</p>
      <div class="tools"><button class="primary" data-act="affixRetry">Làm lại quiz</button></div></section>`;
  } else {
    const question = quiz[current.step], selected = current.selections[current.step];
    const answered = Number.isInteger(selected);
    quizMarkup = `<section class="affix-quiz panel"><p class="count">Câu ${current.step + 1} / ${quiz.length}</p><h3>${esc(question.question_vi)}</h3>
      <div class="opts">${question.options.map((option, i) => {
        const correct = option === question.answer;
        const cls = answered && correct ? 'opt ok' : answered && selected === i ? 'opt bad' : 'opt';
        return `<button class="${cls}" data-act="affixAnswer" data-i="${i}" ${answered ? 'disabled' : ''}>${esc(option)}</button>`;
      }).join('')}</div>
      ${answered ? `<p class="answer-feedback ${quiz[current.step].options[selected] === question.answer ? 'is-correct' : 'is-incorrect'}" role="status">${quiz[current.step].options[selected] === question.answer ? 'Chính xác!' : `Chưa đúng. Đáp án: ${esc(question.answer)}`}</p>
        ${quoteMarkup(randomFeedbackQuote(quiz[current.step].options[selected] === question.answer), quiz[current.step].options[selected] === question.answer ? 'praise-quote' : 'recovery-quote')}
        <div class="tools"><button class="primary" data-act="affixNext">${current.step === quiz.length - 1 ? 'Hoàn thành pack' : 'Câu tiếp theo'}</button></div>` : ''}
    </section>`;
  }
  const wordCountMessage = pack.words.length === 5 ? '' : `<p class="info">Bộ này có ${pack.words.length} từ và ${quiz.length} câu luyện tập.</p>`;
  const explanation = pack.explanation_vi && !/nghĩa tiếng việt của mục này đã được bổ sung/i.test(pack.explanation_vi)
    ? `<p class="affix-explanation">${esc(pack.explanation_vi)}</p>` : '';
  return `<section class="affix-lesson">
    <div class="library-tools"><button data-act="affixBack">← Về khu vườn</button></div>
    <div class="affix-lesson-heading">
      <p class="eyebrow">${label} · Bộ ${pack.order}${pack.part_of_speech ? ` · ${esc(pack.part_of_speech)}` : ''}</p>
      <h1 lang="en">${esc(affix)}</h1>
    </div>
    <section class="panel affix-detail" aria-labelledby="affix-meaning-title">
      <h2 id="affix-meaning-title">Ý nghĩa ${isPrefix ? 'tiền tố' : 'hậu tố'}</h2>
      ${pack.meaning_en ? `<p><span class="affix-field-label">Nghĩa gốc</span>${esc(pack.meaning_en)}</p>` : ''}
      ${pack.meaning_vi ? `<p><span class="affix-field-label">Tiếng Việt</span>${esc(pack.meaning_vi)}</p>` : ''}
      ${explanation}
    </section>
    <section class="affix-vocabulary" aria-labelledby="affix-vocabulary-title">
      <div class="affix-section-heading"><div><p class="eyebrow">Từ vựng</p><h2 id="affix-vocabulary-title">Từ trong bộ này</h2></div><span class="affix-section-count">${pack.words.length} từ</span></div>
      ${wordCountMessage}<ul class="affix-words">${pack.words.map(affixWordMarkup).join('')}</ul>
    </section>
    <section class="affix-practice" aria-labelledby="affix-practice-title">
      <div class="affix-section-heading"><div><p class="eyebrow">Luyện tập</p><h2 id="affix-practice-title">Hoàn thành ${isPrefix ? 'tiền tố' : 'hậu tố'}</h2></div><span class="affix-section-count">${quiz.length} câu</span></div>
      ${quizMarkup}
    </section>
  </section>`;
}
function affixTreeMarkup(type, label, title) {
  const packs = affixData[type] || [];
  const unlocked = affixProgress.unlocked[type];
  const openCount = unlocked.length;
  const next = packs.find(pack => !unlocked.includes(pack.id));
  const stage = openCount === 0 ? 'Hạt giống · đất trống' : openCount < 3 ? 'Mầm non' : openCount < 8 ? 'Cây non' : 'Cây trưởng thành';
  const icon = openCount === 0 ? '🟫' : openCount < 3 ? '🌱' : openCount < 8 ? '🌿' : '🌳';
  const wateredToday = affixProgress.waterDates[type] === today();
  const canWater = !wateredToday && !!next;
  return `<section class="panel affix-tree" aria-labelledby="${type}-tree-title">
    <p class="eyebrow">${label}</p><h2 id="${type}-tree-title">${title}</h2>
    <div class="tree-visual" aria-label="${stage}">${icon}</div>
    <p class="tree-stage">${stage} · ${openCount}/${packs.length} nhánh đã mở</p>
    <p class="info">${wateredToday ? 'Đã tưới cây này hôm nay.' : `Một lượt tưới mỗi ngày cho cây ${type === 'prefix' ? 'tiền tố' : 'hậu tố'}.`}</p>
    ${next ? `<button class="primary" data-act="affixWater" data-type="${type}" ${canWater ? '' : 'disabled'}>${canWater ? 'Tưới cây · mở nhánh tiếp theo' : 'Đã tưới hôm nay'}</button>` : '<p class="info">Cây đã mở hết các bộ học.</p>'}
    <div class="affix-branches" aria-label="Các bộ học">
      ${packs.filter(pack => unlocked.includes(pack.id)).map(pack => {
        const isDone = affixProgress.completed.includes(pack.id);
        const name = pack.prefix || pack.suffix;
        return `<button class="affix-branch ${isDone ? 'is-complete' : ''}" data-act="affixOpen" data-type="${type}" data-id="${esc(pack.id)}">
          <strong>${esc(name)}</strong><small>${isDone ? 'Đã hoàn thành' : 'Đã mở'} · ${pack.words.length} từ${pack.part_of_speech ? ` · ${esc(pack.part_of_speech)}` : ''}</small>
        </button>`;
      }).join('')}
      ${next ? `<details class="affix-locked-list"><summary>${packs.length - openCount} bộ học đang khóa</summary><div class="affix-locked-groups">
        ${packs.map((pack, i) => unlocked.includes(pack.id) ? '' : `<div class="affix-branch is-locked"><strong>🔒 Bộ ${i + 1}</strong><small>Chưa mở khóa</small></div>`).join('')}
      </div></details>` : ''}
    </div>
  </section>`;
}
function affixGardenMarkup() {
  if (affixDataStatus === 'idle') loadAffixData();
  if (affixDataStatus === 'loading' || affixDataStatus === 'idle') return '<section class="panel"><h1>Đang chuẩn bị khu vườn…</h1></section>';
  if (affixDataStatus === 'error') return `<section class="panel"><h1>Không tải được khu vườn</h1><p class="info">${esc(affixDataError)}</p><button data-act="affixReload">Thử lại</button></section>`;
  const pack = currentAffixPack();
  if (pack && affixProgress.view === 'lesson' && affixProgress.unlocked.prefix.concat(affixProgress.unlocked.suffix).includes(pack.id)) return affixLessonMarkup(pack);
  return `<section class="dashboard-hero affix-hero"><p class="eyebrow">Khu học riêng · không ảnh hưởng kho từ thường</p>
    <h1>Vườn tiền tố & hậu tố</h1><p>Học tiền tố và hậu tố theo hai lộ trình riêng. Mỗi cây có một lượt tưới mỗi ngày để mở bộ học tiếp theo.</p></section>
    <div class="affix-garden">${affixTreeMarkup('prefix', 'Lộ trình tiền tố', 'Cây tiền tố')}${affixTreeMarkup('suffix', 'Lộ trình hậu tố', 'Cây hậu tố')}</div>`;
}

function notice(text) {
  const warn = !canSave ? 'Không lưu được tiến độ lâu dài trên trình duyệt này.'
    : corrupted ? 'Một phần tiến độ đã lưu bị hỏng; bản gốc được giữ lại dưới tên có đuôi "-corrupt".' : '';
  const all = [warn, text].filter(Boolean).join(' ');
  $('notice').textContent = all; $('notice').hidden = !all;
}
function loadJSON(key, fallback) {
  let raw;
  try { raw = localStorage.getItem(key); } catch (e) { canSave = false; return fallback; }
  if (raw === null) return fallback;
  try {
    const v = JSON.parse(raw);
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch (e) { /* xử lý bên dưới */ }
  corrupted = true;
  try { localStorage.setItem(key + '-corrupt', raw); } catch (e) { canSave = false; }
  return fallback;
}
let game;
function loadAll() {
  migratedXPWords = false;
  progress = loadJSON(KEY, {});
  history = loadJSON(HKEY, {});       // { khóa từ: { ok, bad, last, seen } }
  Object.assign(settings, loadJSON(SKEY, {}));
  game = Object.assign({ xp: 0, streak: 0, last: '', done: [], nick: '' }, loadJSON(GKEY, {}));
  if (game.scoreVersion !== SCORE_VERSION || !Array.isArray(game.xpWords)) {
    game.xpWords = [...new Set([
      ...Object.entries(history).filter(([, h]) => h && Number(h.ok) > 0).map(([k]) => migrateWordKey(k)),
      ...(game.scoreVersion === undefined
        ? Object.entries(progress).filter(([, status]) => status === 'known').map(([k]) => migrateWordKey(k))
        : [])
    ])];
    game.xp = game.xpWords.length * XP_NEW_WORD;
    game.scoreVersion = SCORE_VERSION;
    migratedXPWords = true;
  }
  game.xpWords = [...new Set(game.xpWords.filter(k => typeof k === 'string'))];
  if (!Array.isArray(game.done)) game.done = [];
}
loadAll();
store = STORES.find(x => x.id === settings.store) ||
  (settings.store === '2027' ? STORES[1] : STORES[0]);
let migratedLegacy = false;
if (settings.store === '2026' || settings.store === '2027' || !STORES.some(x => x.id === settings.store)) {
  const oldStore = settings.store;
  settings.store = oldStore === '2027' ? 'B1-B2' : 'C1-C2';
  migratedLegacy = true;
}
for (const [data, prefixes] of [
  [progress, [['2026:', 'C1-C2:'], ['2027:', 'B1-B2:']]],
  [history, [['2026:', 'C1-C2:'], ['2027:', 'B1-B2:']]]
]) {
  for (const [from, to] of prefixes) {
    for (const [k, value] of Object.entries(data)) {
      if (!k.startsWith(from)) continue;
      const migrated = to + k.slice(from.length);
      if (data[migrated] === undefined) data[migrated] = value;
      else if (data === progress) {
        if (value === 'known' || data[migrated] !== 'known') data[migrated] = value;
      } else {
        const source = value && typeof value === 'object' ? value : {};
        const target = data[migrated] && typeof data[migrated] === 'object' ? data[migrated] : {};
        data[migrated] = {
          ...source,
          ...target,
          ok: Math.max(Number(source.ok) || 0, Number(target.ok) || 0),
          bad: Math.max(Number(source.bad) || 0, Number(target.bad) || 0),
          seen: Math.max(Number(source.seen) || 0, Number(target.seen) || 0),
          last: target.last === undefined ? source.last : target.last
        };
      }
      delete data[k];
      migratedLegacy = true;
    }
  }
}
notice('');

function migrateWordKey(k) {
  return k.replace(/^2026:/, 'C1-C2:').replace(/^2027:/, 'B1-B2:');
}
const keyOf = w => store.id + ':' + norm(w.word);
const known = list => list.filter(w => progress[keyOf(w)] === 'known').length;
const packOf = no => words.slice((no - 1) * SIZE, no * SIZE);

function save() {
  try {
    if (canSave) {
      localStorage.setItem(KEY, JSON.stringify(progress));
      localStorage.setItem(HKEY, JSON.stringify(history));
      localStorage.setItem(SKEY, JSON.stringify(settings));
      localStorage.setItem(GKEY, JSON.stringify(game));
    }
  } catch (e) { canSave = false; }
  if (!canSave) notice('');
}
if (migratedLegacy) save();
if (migratedXPWords) save();

// ===== XP, cấp độ, streak, thống kê =====
// Cấp n cần tổng 50·n·(n−1) XP: cấp 1 = 0, cấp 2 = 100, cấp 3 = 300, cấp 4 = 600…
const levelNeed = n => 50 * n * (n - 1);
function levelOf(xp) { let n = 1; while (xp >= levelNeed(n + 1)) n++; return n; }
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
// Streak đang còn hiệu lực (chỉ đọc, không thay đổi dữ liệu khi mở trang)
const liveStreak = () => game.last && dayDiff(game.last, today()) <= 1 ? game.streak : 0;
function touchStreak() {
  const t = today(), d = game.last ? dayDiff(game.last, t) : null;
  if (d !== null && d <= 0) return; // đã học hôm nay, hoặc đồng hồ bị chỉnh lùi: giữ nguyên
  game.streak = d === 1 ? game.streak + 1 : 1;
  game.last = t;
}
function addDays(date, days) {
  const [year, month, day] = date.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day + days, 12));
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
function dueForReview(w) {
  const k = keyOf(w), h = history[k];
  return progress[k] === 'review' || Boolean(h && h.reviewDue && h.reviewDue <= today());
}
function reviewWords(list = words) {
  return list.filter(dueForReview).sort((a, b) => {
    const ad = history[keyOf(a)]?.reviewDue || today(), bd = history[keyOf(b)]?.reviewDue || today();
    return ad.localeCompare(bd);
  });
}
function scheduleReview(w, correct) {
  const h = history[keyOf(w)] || (history[keyOf(w)] = { ok: 0, bad: 0 });
  const stage = Math.max(0, Math.min(REVIEW_DAYS.length, Number(h.reviewStage) || 0));
  if (!correct) {
    if (progress[keyOf(w)] === 'known') progress[keyOf(w)] = 'review';
    h.reviewStage = 0;
    h.reviewDue = today();
    return;
  }
  if (progress[keyOf(w)] === 'review') delete progress[keyOf(w)];
  const nextStage = Math.min(stage + 1, REVIEW_DAYS.length);
  h.reviewStage = nextStage;
  h.reviewDue = addDays(today(), REVIEW_DAYS[nextStage - 1]);
}
function stats(list) {
  let learned = 0, mastered = 0, review = 0;
  for (const w of list) {
    const k = keyOf(w), st = progress[k], h = history[k];
    if (st || h) learned++;
    if (st === 'known') mastered++;
    // Cần ôn: được đánh dấu, hoặc lần trả lời gần nhất sai và chưa đánh dấu Đã nhớ
    if (dueForReview(w) || (st !== 'known' && h && h.last === false)) review++;
  }
  return { learned, mastered, review };
}
function renderHud() {
  let el = $('hud');
  if (!el) { el = document.createElement('div'); el.id = 'hud'; (document.querySelector('header') || document.body).appendChild(el); }
  el.innerHTML = `<span>Cấp ${levelOf(game.xp)} · ${game.xp} XP</span><span>🔥 ${liveStreak()} ngày</span>
    <button data-act="board" aria-pressed="${board.open}">Xếp hạng</button>`;
}
function quoteMarkup(quote, cls = 'quote-card') {
  return `<blockquote class="${cls}"><p lang="en">${esc(quote.en)}</p><cite lang="vi">${esc(quote.vi)}</cite></blockquote>`;
}
function dashboard() {
  const x = stats(words), n = levelOf(game.xp), lo = levelNeed(n), hi = levelNeed(n + 1);
  const due = reviewWords();
  const card = (v, t) => `<div class="stat"><b>${v}</b><small>${t}</small></div>`;
  const recent = words.filter(w => history[keyOf(w)]?.lastAt).sort((a, b) => history[keyOf(b)].lastAt - history[keyOf(a)].lastAt).slice(0, 5);
  const recentHtml = recent.length
    ? `<section class="panel"><h2>Vừa học gần đây</h2><ul class="recent-list">${recent.map(w => `<li><span lang="en">${esc(w.word)}</span><small>${esc(w.meaning)}</small></li>`).join('')}</ul></section>`
    : '';
  const resume = resumableSession && !resumableSession.finished
    ? `<button class="primary" data-act="resume">▶ Học tiếp phiên đang dở</button>` : '';
  const newWordsToLevel = Math.ceil(Math.max(0, hi - game.xp) / XP_NEW_WORD);
  return `<section class="dashboard-hero"><p class="eyebrow">Mỗi ngày một chút, tiến bộ mỗi ngày</p><h1>Chào mừng đến Better Every Day</h1>
    <div id="daily-quote" aria-live="polite">${quoteMarkup(DAILY_QUOTES[Math.floor(Date.now() / 12000) % DAILY_QUOTES.length])}</div>
    <div class="tools">${resume}<button data-act="review" ${due.length ? '' : 'disabled'}>Ôn từ đến hạn (${due.length})</button>
      <a class="pack" href="#library">Mở kho từ vựng →</a></div></section>
    <section class="panel" aria-label="Thống kê học tập"><h2>Tổng quan học tập</h2><p><b>Cấp ${n}</b> · còn ${hi - game.xp} XP để lên cấp ${n + 1}</p>
    <progress value="${game.xp - lo}" max="${hi - lo}"></progress>
    <p class="info">Mỗi từ chỉ thưởng ${XP_NEW_WORD} XP một lần khi trả lời đúng lần đầu; học lại vẫn giúp nhớ lâu nhưng không thể farm điểm. Khoảng ${newWordsToLevel} từ mới đúng để lên cấp tiếp.</p>
    <div class="stats">${card(x.learned, 'Đã học')}${card(x.mastered, 'Đã thuộc')}${card(x.review, 'Cần ôn')}${card(liveStreak(), 'Ngày liên tiếp')}</div>
    <p class="info">${game.last ? 'Ngày học gần nhất: ' + esc(game.last.split('-').reverse().join('/')) : 'Hoàn thành một phiên để bắt đầu chuỗi ngày học.'}</p>
    <p class="info">Ôn cách quãng: ${due.length} từ đến hạn trong kho ${esc(store.id)}.</p>
    <div class="settings-row"><label><input type="checkbox" data-setting="sound" ${settings.sound ? 'checked' : ''}> Âm thanh</label>
      <label><input type="checkbox" data-setting="reduceMotion" ${settings.reduceMotion ? 'checked' : ''}> Giảm chuyển động</label></div></section>
    ${recentHtml}`;
}
function filterSelect() {
  const choices = [['all', 'Tất cả từ'], ['new', 'Chưa học'], ['known', 'Đã nhớ'], ['review', 'Cần ôn'], ['due', 'Đến hạn ôn']];
  return `<label class="filter-label">Lọc từ <select data-setting="filter">${choices.map(([v, t]) => `<option value="${v}" ${settings.filter === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
}
function matchesFilter(w) {
  const h = history[keyOf(w)], status = progress[keyOf(w)];
  if (settings.filter === 'new') return !status && !h;
  if (settings.filter === 'known') return status === 'known';
  if (settings.filter === 'review') return status === 'review' || (status !== 'known' && h && h.last === false);
  if (settings.filter === 'due') return dueForReview(w);
  return true;
}
function libraryMarkup() {
  let html = `<h1>Kho từ vựng · ${esc(store.id)}</h1>${bar(words)}<div class="library-tools">${filterSelect()}<button data-act="resetFilter">Xóa bộ lọc</button></div><div class="packs">`;
  for (let i = 0; i * SIZE < words.length; i++) {
    const p = words.slice(i * SIZE, (i + 1) * SIZE), filtered = p.filter(matchesFilter);
    if (!filtered.length) continue;
    html += `<a class="pack" href="#pack-${i + 1}"><b>Gói ${i + 1}</b><small>${known(p)}/${p.length} đã nhớ · ${filtered.length} từ phù hợp</small></a>`;
  }
  return html + '</div>';
}
function resumeSavedSession() {
  if (!resumableSession) return;
  session = resumableSession; resumableSession = null;
  if (session.mode === 'dungeon') initDungeonSession(session);
  $('search').hidden = true; closeBoard(); render();
  if (session.mode === 'dungeon') startDungeonTimer();
}

// ===== Bảng xếp hạng (tùy chọn, xem leaderboard.js) =====
const board = { open: false, status: '', rows: [], me: null, onlineCount: 0, stop: null, api: null };
async function boardApi() {
  if (!board.api) board.api = await import('./leaderboard.js');
  return board.api;
}
function closeBoard() { board.open = false; if (board.stop) board.stop(); board.stop = null; }
async function syncBoard() {
  if (!game.nick) return;
  try {
    const api = await boardApi();
    if (api.configured) await api.sync({ nickname: game.nick, totalXP: game.xp, streak: liveStreak(), masteredCount: game.xpWords.length });
  } catch (e) { console.warn('Chưa đồng bộ được bảng xếp hạng', e); }
}
async function connectBoardPresence() {
  if (!game.nick) return;
  try {
    const api = await boardApi();
    if (api.configured) await api.connectPresence(e => {
      console.warn('Không cập nhật được trạng thái online.', e);
      if (board.open) { board.status = 'Không cập nhật được trạng thái online; hãy kiểm tra cấu hình Firebase.'; render(); }
    });
  } catch (e) { console.warn('Không kết nối được trạng thái online.', e); }
}
async function openBoard() {
  closeBoard();
  const token = {}; board.token = token; board.open = true; board.status = 'Đang tải bảng xếp hạng…'; board.rows = []; render();
  const alive = () => board.open && board.token === token;
  try {
    const api = await boardApi();
    if (!alive()) return;
    if (!api.configured) { board.status = 'Bảng xếp hạng trực tuyến chưa được cấu hình. XP và streak vẫn được lưu trên thiết bị này. Xem hướng dẫn thiết lập Firebase.'; render(); return; }
    await syncBoard();
    await connectBoardPresence();
    const stop = await api.watch((rows, me, onlineCount) => {
      if (!alive()) return;
      board.rows = rows; board.me = me; board.onlineCount = onlineCount;
      board.status = rows.length ? '' : 'Chưa có ai trên bảng xếp hạng.'; render();
    }, () => { if (alive()) { board.status = 'Không tải được bảng xếp hạng. Hãy kiểm tra mạng rồi mở lại.'; render(); } });
    if (alive()) board.stop = stop; else stop();
  } catch (e) {
    console.warn(e);
    if (alive()) { board.status = 'Không tải được bảng xếp hạng. Hãy kiểm tra mạng rồi mở lại.'; render(); }
  }
}
function boardHtml() {
  const rows = board.rows.map((r, i) => `<li class="${r.id === board.me ? 'me' : ''}">
    <span><b>${i + 1}. ${esc(r.nickname)}</b>${r.id === board.me ? ' (bạn)' : ''}
      <small class="online-state ${r.online ? 'online' : ''}">${r.online ? '● Đang online' : '○ Offline'}</small></span>
    <span>${Number(r.totalXP) || 0} XP · ${Number(r.masteredCount) || 0} từ · 🔥 ${Number(r.streak) || 0}</span></li>`).join('');
  return `<section class="panel" aria-label="Bảng xếp hạng"><h2>Top 20</h2>
    <form id="nickform" class="ans"><input id="nick" maxlength="20" aria-label="Biệt danh" placeholder="Biệt danh (2–20 ký tự)" value="${esc(game.nick)}"><button class="primary" type="submit">Lưu tên</button></form>
    <p class="info">${board.onlineCount || 0} người đang online · Xếp hạng theo XP từ những từ mới trả lời đúng lần đầu.</p>
    <p class="info">Nickname, XP, số từ học và streak sẽ công khai. Điểm tính ở trình duyệt nên vẫn có thể bị sửa bởi người dùng am hiểu kỹ thuật.</p>
    <p class="info"><a href="FIREBASE_SETUP.md">Hướng dẫn cấu hình Firebase</a></p>
    <p role="status">${esc(board.status)}</p><ol class="board">${rows}</ol>
    <div class="tools"><button data-act="board">Đóng</button></div></section>`;
}
function saveNick() {
  const v = $('nick').value.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!/^[\p{L}\p{N} _.-]{2,20}$/u.test(v)) { board.status = 'Biệt danh cần 2–20 ký tự: chữ, số, dấu cách, _ . -'; render(); return; }
  if (/(^|[ _.-])(địt|đụ|lồn|cặc|đĩ|fuck|shit|bitch)($|[ _.-])/iu.test(v)) { board.status = 'Biệt danh này không phù hợp.'; render(); return; }
  game.nick = v; save(); openBoard();
}

// ===== Giữ phiên đang học qua lần tải lại =====
const signature = () => store.id + '|' + words.length + '|' + [...words.map(w => w.word + w.meaning + w.example).join('')]
  .reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)) | 0, 0);
function saveSession() {
  if (!session) return;
  try {
    const idx = new Map(words.map((w, i) => [w, i]));
    sessionStorage.setItem(SSKEY, JSON.stringify({ sig: signature(), s: session }, (k, v) =>
      k === 'timers' ? [] : v instanceof Set ? { $s: [...v] } : idx.has(v) ? { $w: idx.get(v) } : v));
  } catch (e) { /* không lưu được thì chỉ mất vị trí trong phiên; XP và lịch sử đã lưu riêng */ }
}
const dropSession = () => { try { sessionStorage.removeItem(SSKEY); } catch (e) { /* bỏ qua */ } };
function restoreSession() {
  try {
    const data = JSON.parse(sessionStorage.getItem(SSKEY), (k, v) =>
      v && v.$s ? new Set(v.$s) : v && v.$w !== undefined ? words[v.$w] : v);
    if (!data || data.sig !== signature()) return;
    const saved = data.s;
    if (saved.quickMinutes) {
      dropSession();
      notice('Phiên luyện nhanh cũ đã được đóng vì chế độ này đã được gỡ; tiến độ từ vựng đã lưu vẫn được giữ.');
      return;
    }
    if (location.hash === '#pack-' + saved.no) session = saved;
    else resumableSession = saved;
    const s = session || resumableSession;
    s.phase ||= 'main'; s.reviewList ||= []; s.reviewDecisions ||= {};
    s.timers = []; s.timerId = null;
    if (s.mode === 'quiz') s.quizMode ||= 'combined';
    if (s.mode === 'dungeon') initDungeonSession(s);
    if (s.mode === 'match' && !s.finished) { // hẹn giờ đã mất khi tải lại
      const r = s.round; r.flash = null; s.locked = false;
      if (r.done.size === r.words.length && session) advanceRound();
    }
  } catch (e) { dropSession(); }
}
function advanceRound() {
  const s = session;
  s.ri++;
  if (s.ri >= s.rounds.length) finish();
  else { s.round = makeRound(s.rounds[s.ri]); s.locked = false; s.top = true; render(); }
}

// ===== Phân tích dữ liệu để tránh câu hỏi có nhiều đáp án đúng =====
// Tách nghĩa theo dấu , ; (bỏ qua dấu nằm trong ngoặc). Hai từ "va chạm" nếu có chung một phần nghĩa.
function meaningParts(m) {
  const out = []; let depth = 0, cur = '';
  for (const ch of m) {
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if ((ch === ',' || ch === ';') && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map(p => norm(p).replace(/\s+/g, ' ')).filter(Boolean);
}
let parts = new Map(), ambiguous = new Set(), homophone = new Set();
function analyze() {
  parts = new Map(); ambiguous = new Set(); homophone = new Set();
  const byPart = new Map(), byIpa = new Map();
  const add = (map, k, w) => { if (!map.has(k)) map.set(k, []); map.get(k).push(w); };
  for (const w of words) {
    const ps = new Set(meaningParts(w.meaning));
    parts.set(w, ps);
    ps.forEach(p => add(byPart, p, w));
    const ip = norm(w.ipa); if (ip) add(byIpa, ip, w);
  }
  byPart.forEach(g => { if (g.length > 1) g.forEach(w => ambiguous.add(w)); }); // nghĩa trùng/chồng từ khác
  byIpa.forEach(g => { if (g.length > 1) g.forEach(w => homophone.add(w)); });   // cùng phiên âm: nghe không phân biệt được
}
const clash = (a, b) => { // a và b có thể bị nhầm là cùng một đáp án?
  if (a === b) return true;
  const pb = parts.get(b);
  for (const p of parts.get(a)) if (pb.has(p)) return true;
  return false;
};

// ===== Phát âm (Web Speech API) =====
const hasTTS = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
let voice = null;
function pickVoice() {
  if (!hasTTS) return;
  const vs = speechSynthesis.getVoices();
  voice = vs.find(v => v.lang === 'en-US') || vs.find(v => /^en[-_]/i.test(v.lang)) || null;
}
if (hasTTS) { pickVoice(); speechSynthesis.addEventListener('voiceschanged', pickVoice); }
function speak(text, rate) {
  if (!hasTTS) return false;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice ? voice.lang : 'en-US';
    if (voice) u.voice = voice;
    u.rate = rate || 0.95;
    speechSynthesis.speak(u);
    return true;
  } catch (e) { return false; }
}
function voiceNote() {
  if (!hasTTS) return 'Trình duyệt này chưa hỗ trợ phát âm.';
  if (speechSynthesis.getVoices().length && !voice) return 'Không tìm thấy giọng tiếng Anh trên thiết bị; âm thanh có thể không chuẩn.';
  return '';
}

let feedbackAudio = null, feedbackOscillator = null;
function playAnswerFeedback(correct) {
  if (!settings.sound || !('AudioContext' in window || 'webkitAudioContext' in window)) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!feedbackAudio)     feedbackAudio = new AudioCtx();
    if (feedbackAudio.state === 'suspended') feedbackAudio.resume().catch(e => console.warn('Không thể bật âm thanh phản hồi.', e));
    if (feedbackOscillator) feedbackOscillator.stop();
    const oscillator = feedbackAudio.createOscillator(), gain = feedbackAudio.createGain();
    feedbackOscillator = oscillator;
    oscillator.type = 'sine';
    oscillator.frequency.value = correct ? 660 : 220;
    gain.gain.setValueAtTime(0.0001, feedbackAudio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.09, feedbackAudio.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, feedbackAudio.currentTime + 0.16);
    oscillator.connect(gain); gain.connect(feedbackAudio.destination);
    oscillator.addEventListener('ended', () => { if (feedbackOscillator === oscillator) feedbackOscillator = null; });
    oscillator.start(); oscillator.stop(feedbackAudio.currentTime + 0.17);
  } catch (e) { console.warn('Không phát được âm thanh phản hồi.', e); }
}
function answerFeedbackMarkup(status, message = '', quote = null) {
  if (!status) return '<div class="answer-feedback" aria-live="polite"></div>';
  const correct = status === 'ok';
  const particles = correct ? '<span class="particles" aria-hidden="true">' +
    Array.from({ length: 8 }, () => '<i></i>').join('') + '</span>' : '';
  const encouragement = quoteMarkup(quote || randomFeedbackQuote(correct), correct ? 'praise-quote' : 'recovery-quote');
  return `<div class="answer-feedback ${correct ? 'is-correct' : 'is-incorrect'}" role="status" aria-live="polite">
    <span class="feedback-icon" aria-hidden="true">${correct ? '✓' : '✗'}</span><span>${esc(message)}</span>${particles}</div>${encouragement}`;
}

// ===== Hiển thị danh sách (giữ nguyên) =====
const tag = (cls, txt, en) => txt ? `<p class="${cls}"${en ? ' lang="en"' : ''}>${esc(txt)}</p>` : '';
const markBtn = (w, v, label, disabled = false) => {
  const k = keyOf(w);
  return `<button data-key="${esc(k)}" data-status="${v}" aria-pressed="${progress[k] === v}" ${disabled ? 'disabled' : ''}>${label}</button>`;
};

function entry(w) {
  return `<article class="entry"><h3 lang="en">${esc(w.word)}</h3>
    <p class="meta">${w.ipa ? esc(w.ipa) + ' ' : ''}${w.pos ? '(' + esc(w.pos) + ')' : ''}</p>
    <p>${esc(w.meaning)}</p>${tag('ex', w.example, 1)}
    <div class="tools">${markBtn(w, 'known', 'Đã nhớ')}${markBtn(w, 'review', 'Cần ôn lại')}</div></article>`;
}

function bar(list) {
  const n = known(list);
  return `<p>Đã nhớ ${n}/${list.length} từ</p><progress value="${n}" max="${list.length || 1}"></progress>`;
}

// ===== Cấu hình phiên học =====
// ok(w): từ có dùng được cho chế độ này không. Từ không đạt bị loại khỏi chế độ đó (không bịa dữ liệu thay thế).
const MODES = {
  flash:  { label: 'Flashcard', min: 1, ok: () => true,
            desc: 'Lật thẻ, nghe phát âm, đánh dấu Đã nhớ / Cần ôn lại.' },
  spaced: { label: 'Spaced Review', min: 1, ok: dueForReview,
            desc: 'Ôn các từ đã đến hạn. Đáp án đúng sẽ giãn dần lịch ôn; từ sai sẽ quay lại lượt ôn sớm.' },
  dungeon: { label: 'Dungeon', min: 1, ok: () => true,
             desc: 'Đọc nghĩa rồi gõ từ trước khi hết giờ. Slime là quái cơ bản; Bộ xương cần 3 câu đúng liên tiếp, Mimic đưa lựa chọn từ trong kho, còn Pháp sư giới hạn lượt trong 12 giây. Bạn có 3 mạng.' },
  quiz:   { label: 'Quiz', min: 1, ok: () => true,
            desc: 'Trắc nghiệm 4 lựa chọn: từ → nghĩa, nghĩa → từ, điền từ vào câu ví dụ.' },
  typing: { label: 'Typing', min: 1, ok: w => !ambiguous.has(w),
            why: 'nghĩa trùng hoặc chồng với từ khác nên có thể có hơn một đáp án',
            desc: 'Gõ từ tiếng Anh ứng với nghĩa được hiển thị.' },
  match:  { label: 'Matching', min: 2, ok: () => true,
            desc: `Nối từ với nghĩa, mỗi lượt tối đa ${ROUND} cặp.` },
  listen: { label: 'Listening', min: 1, ok: w => hasTTS && !homophone.has(w),
            why: 'phiên âm trùng với từ khác nên nghe không phân biệt được',
            desc: 'Nghe phát âm rồi gõ từ nghe được.' }
};
const QUIZ_MODES = {
  en2vi: { label: 'Word → Meaning' },
  vi2en: { label: 'Meaning → Word' },
  cloze: { label: 'Context Completion' },
  combined: { label: 'Mixed / Combined Quiz' }
};

function setupPanel(pack) {
  const M = MODES[cfg.mode];
  const eligible = cfg.mode === 'spaced' ? reviewWords(pack).length : pack.filter(M.ok).length;
  const available = cfg.mode === 'spaced' ? eligible : pack.length;
  const counts = [10, 20].filter(n => n < available);
  if (cfg.count !== 'all' && !counts.includes(cfg.count)) cfg.count = 'all';
  const opt = (k, val, label, on) => `<button data-cfg="${k}" data-val="${val}" aria-pressed="${on}">${label}</button>`;
  let info = `<p class="info">${esc(M.desc)}</p>`;
  if (cfg.mode === 'spaced') info += '<p class="info">Lịch ôn: 1, 3, 7 rồi 14 ngày sau mỗi lần trả lời đúng; trả lời sai sẽ ôn lại hôm nay.</p>';
  if (cfg.mode === 'listen' && voiceNote()) info += `<p class="info">${esc(voiceNote())}</p>`;
  if (cfg.mode !== 'listen' || hasTTS) {
    info += `<p class="info">Dùng được ${eligible}/${pack.length} từ trong gói` +
      (eligible < pack.length && M.why ? ` (loại ${pack.length - eligible} từ vì ${M.why})` : '') + '.</p>';
  }
  if (cfg.mode === 'quiz') {
    info += cfg.quizMode === 'cloze'
      ? `<p class="info">Context Completion có thể tạo câu cho ${pack.filter(blankOf).length}/${pack.length} từ; từ không đủ ngữ cảnh sẽ bị bỏ qua.</p>`
      : `<p class="info">Dạng điền câu dùng được cho ${pack.filter(blankOf).length}/${pack.length} từ; Combined sẽ bỏ qua từ không tạo được câu hợp lệ.</p>`;
  }
  const need = eligible < M.min;
  return `<section class="setup" aria-label="Cấu hình phiên học"><h3>Học gói này</h3>
    <fieldset><legend>Chế độ</legend><div class="tools">${Object.keys(MODES).map(m => opt('mode', m, MODES[m].label, cfg.mode === m)).join('')}</div></fieldset>
    ${cfg.mode === 'quiz' ? `<fieldset><legend>Dạng Quiz</legend><div class="tools">${Object.entries(QUIZ_MODES).map(([m, x]) => opt('quizMode', m, x.label, cfg.quizMode === m)).join('')}</div></fieldset>` : ''}
    <fieldset><legend>Số từ</legend><div class="tools">${counts.map(n => opt('count', n, n + ' từ', cfg.count === n)).join('')}${opt('count', 'all', `Toàn bộ (${available})`, cfg.count === 'all')}</div></fieldset>
    <fieldset><legend>Thứ tự</legend><div class="tools">${opt('shuffle', 'false', 'Thứ tự gốc', !cfg.shuffle)}${opt('shuffle', 'true', 'Ngẫu nhiên', cfg.shuffle)}</div></fieldset>
    ${cfg.mode === 'flash' ? `<fieldset><legend>Chiều học</legend><div class="tools">${opt('dir', 'w2m', 'Nhìn từ đoán nghĩa', cfg.dir === 'w2m')}${opt('dir', 'm2w', 'Nhìn nghĩa đoán từ', cfg.dir === 'm2w')}</div></fieldset>` : ''}
    <details class="study-notes"><summary>Chi tiết chế độ & dữ liệu</summary>${info}</details>
    <div class="tools"><button class="primary" data-act="start" ${need ? 'disabled' : ''}>Bắt đầu ${esc(M.label)}</button></div></section>`;
}

// ===== Quiz: tạo câu hỏi =====
// Điền câu: chỉ dùng khi example chứa đúng MỘT lần nguyên từ mục tiêu (không đoán biến thể như pledged).
const wordRe = (word, flag) => new RegExp("(^|[^A-Za-z0-9'’-])(" + escRe(word) + ")(?![A-Za-z0-9'’-])", flag);
function blankOf(w) {
  if (!w.example) return null;
  const m = w.example.match(wordRe(w.word, 'gi'));
  if (!m || m.length !== 1) return null;
  return w.example.replace(wordRe(w.word, 'i'), '$1_____');
}

// Chọn đáp án nhiễu: không va chạm nghĩa với đáp án đúng, khác nhau, ưu tiên cùng loại từ và cùng gói.
function pickDistractors(target, ctx, need, accept) {
  const inPack = new Set(ctx.pack), seen = new Set(), out = [];
  const cand = shuffle(words.filter(x => x !== target && !clash(x, target) && accept(x)))
    .map(x => ({ x, score: (x.pos === target.pos ? 2 : 0) + (inPack.has(x) ? 1 : 0) }))
    .sort((a, b) => b.score - a.score); // sort ổn định: cùng điểm vẫn giữ thứ tự ngẫu nhiên
  for (const { x } of cand) {
    const t = norm(x.meaning);
    if (seen.has(t)) continue;
    seen.add(t); out.push(x);
    if (out.length === need) break;
  }
  return out;
}
function makeQ(type, w, ctx, textOf, accept, extra) {
  const d = pickDistractors(w, ctx, 3, accept);
  if (!d.length) return null; // không đủ đáp án nhiễu hợp lệ -> không tạo câu sai
  const opts = shuffle(d).map(x => ({ text: textOf(x), ok: false }));
  const n = opts.length + 1;
  let pos = rnd(n);
  if (pos === ctx.prevPos) pos = (pos + 1 + rnd(n - 1)) % n; // không để đáp án đúng nằm cùng vị trí liên tiếp
  opts.splice(pos, 0, { text: textOf(w), ok: true });
  ctx.prevPos = pos;
  return Object.assign({ type, w, options: opts }, extra);
}
const QB = {
  en2vi: (w, c) => makeQ('en2vi', w, c, x => x.meaning, () => true),
  vi2en: (w, c) => makeQ('vi2en', w, c, x => x.word, () => true),
  cloze: (w, c) => {
    const blank = blankOf(w);
    return blank ? makeQ('cloze', w, c, x => x.word, x => !wordRe(x.word, 'i').test(w.example), { blank }) : null;
  }
};
function buildQuiz(list, pack, mode) {
  const ctx = { pack, prevPos: -1 }, cycle = mode === 'combined'
    ? shuffle(['en2vi', 'vi2en', 'cloze']) : [mode];
  const qs = [], skipped = [];
  list.forEach((w, i) => {
    let q = null;
    for (let j = 0; j < cycle.length && !q; j++) q = QB[cycle[(i + j) % cycle.length]](w, ctx);
    if (q) qs.push(q); else skipped.push(w);
  });
  return { qs, skipped };
}

// ===== Matching: chia lượt =====
// Chia đều thành ceil(n/5) lượt; hai từ có nghĩa va chạm không nằm chung một lượt.
// Thử giữ nguyên thứ tự trước; nếu có từ không xếp được thì xếp lại ngẫu nhiên vài lần, chỉ loại từ khi không còn cách nào.
function placeRounds(list) {
  const R = Math.max(1, Math.ceil(list.length / ROUND));
  const base = Math.floor(list.length / R), extra = list.length % R;
  const cap = Array.from({ length: R }, (_, i) => base + (i < extra ? 1 : 0));
  const rounds = Array.from({ length: R }, () => []), dropped = [];
  for (const w of list) {
    const r = rounds.findIndex((g, i) => g.length < cap[i] && !g.some(x => clash(x, w)));
    if (r < 0) dropped.push(w); else rounds[r].push(w);
  }
  return { rounds: rounds.filter(g => g.length), dropped };
}
function buildRounds(list) {
  let best = placeRounds(list);
  for (let t = 0; t < 40 && best.dropped.length; t++) {
    const c = placeRounds(shuffle(list));
    if (c.dropped.length < best.dropped.length) best = c;
  }
  return best;
}
function makeRound(group) {
  const left = shuffle(group);
  let right = shuffle(group);
  for (let t = 0; t < 10 && group.length > 1 && right.every((w, i) => w === left[i]); t++) right = shuffle(group);
  return { words: group, left, right, done: new Set(), sel: { l: null, r: null }, flash: null, feedback: null };
}

// ===== Phiên học: khung chung =====
function later(ms, fn) {
  const s = session;
  const id = setTimeout(() => { if (session !== s) return; s.timers = s.timers.filter(t => t !== id); fn(); }, ms);
  s.timers.push(id);
}
function endSession() {
  if (!session) return;
  session.timers.forEach(clearTimeout); session.timers.forEach(clearInterval);
  if (hasTTS) speechSynthesis.cancel();
  session = null;
  dropSession();
  $('search').hidden = false;
}
const inProgress = () => !!session && !session.finished && (session.results.length > 0 || (session.mode === 'flash' && (session.idx > 0 || session.phase === 'review')));
function requestExit() {
  if (inProgress() && !confirm('Thoát phiên học? Câu đã trả lời và XP đã nhận vẫn được lưu, nhưng không có thưởng hoàn thành.')) return false;
  endSession();
  resumableSession = null; dropSession();
  return true;
}
function record(w, ok) { // mỗi từ chỉ ghi một lần trong một phiên
  const s = session, k = keyOf(w);
  if (s.results.some(r => r.key === k)) return;
  s.results.push({ key: k, word: w.word, meaning: w.meaning, ok });
  const h = history[k] || (history[k] = { ok: 0, bad: 0 });
  if (ok) {
    h.ok++;
    if (!game.xpWords.includes(k)) {
      game.xpWords.push(k);
      game.xp += XP_NEW_WORD;
      s.xp += XP_NEW_WORD;
    }
    progress[k] = 'known';
  } else {
    h.bad++;
    progress[k] = 'review';
  }
  h.last = ok;
  h.lastAt = Date.now();
  h.lastMode = s.mode;
  scheduleReview(w, ok);
  save(); renderHud();
  syncBoard();
}
// Thưởng hoàn thành: mỗi mã phiên chỉ nhận một lần. Flashcard phải lật hết thẻ mới hợp lệ.
function onSessionComplete(result) {
  const s = session;
  const valid = s.mode === 'flash' ? s.seen.size >= s.total : result.total > 0;
  if (!valid || game.done.includes(result.id)) return;
  game.done = game.done.concat(result.id).slice(-50);
  s.bonus = true;
  touchStreak(); save(); syncBoard();
}
function finish() {
  const s = session;
  if (s.finished) return;
  s.timers.forEach(clearTimeout); s.timers.forEach(clearInterval); s.timers = [];
  s.finished = true;
  const total = s.results.length, correct = s.results.filter(r => r.ok).length;
  s.result = {
    id: s.id,
    store: store.id, pack: s.no, mode: s.mode, total, correct, wrong: total - correct,
    accuracy: total ? Math.round(correct / total * 100) : 0, items: s.results.slice()
  };
  onSessionComplete(s.result);
  render();
}

function activeFlashList(s) {
  return s.phase === 'review' ? s.reviewList : s.list;
}

function beginFlashReview() {
  const s = session, seen = new Set();
  s.reviewList = s.list.filter(w => {
    const k = keyOf(w);
    const status = s.marks[k] || progress[k];
    if (status !== 'review' || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  if (!s.reviewList.length) { finish(); return; }
  s.phase = 'review'; s.idx = 0; s.flipped = false; s.top = true;
  render();
}

function startSession() {
  const no = Number(location.hash.slice(6)), pack = packOf(no), M = MODES[cfg.mode];
  let pool = cfg.mode === 'spaced' ? reviewWords(pack) : pack.filter(M.ok);
  if (cfg.shuffle || cfg.mode === 'dungeon') pool = shuffle(pool);
  const list = cfg.count === 'all' ? pool : pool.slice(0, cfg.count);
  const s = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), xp: 0, bonus: false, seen: new Set(), mode: cfg.mode, no, pack, dir: cfg.dir, list, idx: 0, results: [], locked: false, finished: false,
    timers: [], marks: {}, notes: [], flipped: false, phase: 'main', reviewList: [], reviewDecisions: {}, lockedAt: 0, attempts: 0, hints: 0, hintStage: 0, revealed: false, draft: '', fb: null, autoplay: true, chosen: null, quizMode: cfg.quizMode };
  if (M.why && pack.length > pool.length) s.notes.push(`${pack.length - pool.length} từ bị loại khỏi chế độ này vì ${M.why}.`);
  if (cfg.mode === 'quiz') {
    const { qs, skipped } = buildQuiz(list, pack, cfg.quizMode);
    s.qs = qs; s.total = qs.length;
    if (skipped.length) s.notes.push(`${skipped.length} từ không tạo được câu hỏi hợp lệ nên bị bỏ qua.`);
    const c = t => qs.filter(q => q.type === t).length;
    s.notes.push(`Dạng ${QUIZ_MODES[cfg.quizMode].label}: ${c('en2vi')} câu từ → nghĩa, ${c('vi2en')} câu nghĩa → từ, ${c('cloze')} câu điền từ.`);
  } else if (cfg.mode === 'match') {
    const { rounds, dropped } = buildRounds(list);
    s.rounds = rounds; s.ri = 0; s.wrong = new Set(); s.processed = 0;
    s.total = rounds.reduce((n, g) => n + g.length, 0);
    if (dropped.length) s.notes.push(`${dropped.length} từ không xếp được vào lượt nào mà không trùng nghĩa nên bị bỏ qua.`);
    if (s.total >= 2) s.round = makeRound(rounds[0]);
  } else if (cfg.mode === 'dungeon') {
    s.lives = 3; s.kills = 0; s.encounters = buildDungeonEncounters(list); s.encounterIndex = 0;
    initDungeonSession(s);
  } else s.total = list.length;
  if (s.total < M.min) { notice('Không đủ từ hợp lệ để bắt đầu chế độ này.'); return; }
  endSession();
  closeBoard(); notice('');
  session = s;
  $('search').value = ''; $('search').hidden = true;
  render();
  if (s.mode === 'dungeon') startDungeonTimer();
  scrollTo(0, 0);
}

function startReviewSession() {
  const list = reviewWords();
  if (!list.length) { notice('Hiện chưa có từ nào đến hạn ôn.'); return; }
  startSpecialSession('spaced', list, 0);
}
function startSpecialSession(mode, list, no) {
  const s = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), xp: 0, bonus: false, seen: new Set(),
    mode, no, pack: list, dir: 'w2m', list, idx: 0, total: list.length, results: [], locked: false, finished: false,
    timers: [], marks: {}, notes: [], flipped: false, phase: 'main', reviewList: [], reviewDecisions: {},
    lockedAt: 0, attempts: 0, hints: 0, hintStage: 0, revealed: false, draft: '', fb: null, autoplay: true, chosen: null };
  endSession(); resumableSession = null; dropSession(); closeBoard(); notice('');
  session = s; $('search').value = ''; $('search').hidden = true;
  render(); scrollTo(0, 0);
}
function restartSession() {
  if (session && session.mode === 'spaced') { startReviewSession(); return; }
  startSession();
}

// ===== Phiên học: hiển thị =====
const curWord = () => session.mode === 'quiz' ? session.qs[session.idx].w
  : session.mode === 'flash' ? activeFlashList(session)[session.idx] : session.list[session.idx];
function frame(inner, processed) {
  const s = session, total = s.mode === 'flash' && s.phase === 'review' ? s.reviewList.length : s.total;
  const title = s.mode === 'flash' && s.phase === 'review' ? 'Ôn tập cuối phiên'
    : `${MODES[s.mode].label}${s.no ? ` · Gói ${s.no}` : ''}`;
  return `<div class="sbar"><button data-act="exit">← Thoát</button><strong>${title}</strong>
    <label class="snd"><input type="checkbox" data-setting="sound" ${settings.sound ? 'checked' : ''}> Âm thanh</label></div>
    <p class="count">${processed}/${total}</p><progress value="${processed}" max="${total || 1}"></progress>${inner}`;
}
function revealBlock(w) {
  return `<div class="reveal"><p class="fw2" lang="en">${esc(w.word)}</p>
    <p class="meta">${w.ipa ? esc(w.ipa) + ' ' : ''}${w.pos ? '(' + esc(w.pos) + ')' : ''}</p>
    <p>${esc(w.meaning)}</p>${tag('ex', w.example, 1)}</div>`;
}
const nextBtn = () => `<div class="tools"><button class="primary" data-act="next" data-af>${session.idx + 1 >= session.total ? 'Xem kết quả' : 'Tiếp tục'}</button></div>`;

function renderFlash() {
  const s = session, list = activeFlashList(s), w = list[s.idx];
  const decided = s.phase === 'review' && Boolean(s.reviewDecisions[keyOf(w)]);
  const wordFace = tag('fw', w.word, 1) + tag('meta', w.ipa) + tag('meta', w.pos ? '(' + w.pos + ')' : '');
  const front = s.dir === 'w2m' ? wordFace : tag('fm', w.meaning) + tag('meta', w.pos ? '(' + w.pos + ')' : '');
  const back = s.dir === 'w2m' ? tag('fm', w.meaning) + tag('ex', w.example, 1) : wordFace + tag('ex', w.example, 1);
  const visible = s.flipped ? back : front;
  const plain = visible.replace(/<[^>]+>/g, ' ');
  return frame(`<div class="fc ${s.flipped ? 'flipped' : ''}" role="button" tabindex="0" data-act="flip" aria-label="Thẻ ${s.idx + 1}. Nhấn để lật">
      <div class="fc-in"><div class="face front" aria-hidden="${s.flipped}"><div class="fbody">${front}</div></div>
      <div class="face back" aria-hidden="${!s.flipped}"><div class="fbody">${back}</div></div></div></div>
    <p class="sr" aria-live="polite">${plain}</p>
    <div class="tools"><button data-act="fprev" ${s.idx === 0 ? 'disabled' : ''}>← Trước</button><button data-act="flip">Lật thẻ</button>
      <button data-act="fnext">${s.idx + 1 >= list.length ? (s.phase === 'main' ? 'Hoàn thành' : 'Kết thúc ôn tập') : decided ? 'Tiếp tục ôn' : 'Sau →'}</button></div>
    <div class="tools"><button data-act="speak" ${hasTTS ? '' : 'disabled'}>Phát âm</button>
      ${markBtn(w, 'known', 'Đã nhớ', decided)}${markBtn(w, 'review', 'Cần ôn lại', decided)}</div>
    ${answerFeedbackMarkup(s.fb && s.fb.t, s.fb && s.fb.m, s.fb && s.fb.quote)}
    ${s.phase === 'review' ? '<p class="info">Chọn “Đã nhớ” để loại từ khỏi lần ôn sau; từ còn cần ôn sẽ được lưu lại.</p>' : ''}
    ${hasTTS ? '' : '<p class="info">Trình duyệt này chưa hỗ trợ phát âm; bạn vẫn học được bằng văn bản.</p>'}`, s.idx + 1);
}

function renderQuiz() {
  const s = session, q = s.qs[s.idx], done = s.locked;
  const head = { en2vi: 'Chọn nghĩa tiếng Việt đúng của từ', vi2en: 'Chọn từ tiếng Anh có nghĩa', cloze: 'Chọn từ điền vào chỗ trống' }[q.type];
  const body = q.type === 'en2vi'
    ? `<h2 class="prompt" lang="en">${esc(q.w.word)}</h2>${q.w.ipa || q.w.pos ? `<p class="meta">${esc(q.w.ipa)} ${q.w.pos ? '(' + esc(q.w.pos) + ')' : ''}</p>` : ''}`
    : q.type === 'vi2en' ? `<h2 class="prompt">${esc(q.w.meaning)}</h2>`
    : `<p class="cloze" lang="en">${esc(q.blank)}</p><p class="meta">Nghĩa của từ cần điền: ${esc(q.w.meaning)}</p>`;
  const opts = q.options.map((o, i) => {
    let cls = 'opt', mark = '';
    if (done) { if (o.ok) { cls += ' ok'; mark = '✓ '; } else if (i === s.chosen) { cls += ' bad'; mark = '✗ '; } }
    return `<button class="${cls}" data-act="answer" data-i="${i}" ${done ? 'disabled' : ''}${q.type === 'en2vi' ? '' : ' lang="en"'}>${mark}${esc(o.text)}</button>`;
  }).join('');
  let fb = '';
  if (done) {
    const right = q.options[s.chosen].ok;
    fb = `${answerFeedbackMarkup(right ? 'ok' : 'bad', right ? 'Chính xác!' : 'Chưa đúng.', s.feedbackQuote)}${nextBtn()}${revealBlock(q.w)}`;
  }
  const note = q.options.length < 4 ? `<p class="info">Câu này chỉ có ${q.options.length} lựa chọn vì không đủ đáp án nhiễu hợp lệ.</p>` : '';
  return frame(`<section class="panel"><p class="qtype">${head}</p>${body}<div class="opts">${opts}</div>${note}<div aria-live="polite">${fb}</div></section>`, s.idx + (done ? 1 : 0));
}

const isLetter = ch => /\p{L}/u.test(ch);
const letterCount = word => [...word].filter(isLetter).length;
function pattern(word, shown) { // chỉ hiện số chữ cái và các chữ đã mở; giữ nguyên dấu cách và gạch nối
  let n = 0;
  return [...word].map(ch => !isLetter(ch) ? ch : (n++ < shown ? ch : '•')).join('');
}
function renderType(listen) {
  const s = session, w = s.list[s.idx], done = s.locked;
  const top = listen
    ? `<p class="qtype">Nghe và gõ từ bạn nghe được</p>
       <div class="tools"><button data-act="speak">Nghe lại</button><button data-act="speak" data-rate="0.65">Nghe chậm</button></div>
       ${voiceNote() ? `<p class="info">${esc(voiceNote())}</p>` : ''}`
    : `<p class="qtype">Gõ từ tiếng Anh có nghĩa</p><h2 class="prompt">${esc(w.meaning)}</h2>
       <p class="meta">${w.pos ? 'Loại từ: ' + esc(w.pos) + '. ' : ''}${letterCount(w.word)} chữ cái.</p>
       <p class="pattern" lang="en" aria-label="${letterCount(w.word)} chữ cái">${esc(pattern(w.word, s.hints))}</p>`;
  const form = `<form id="ansform" class="ans" autocomplete="off"><input id="ans" lang="en" autocomplete="off" autocapitalize="none" spellcheck="false"
      aria-label="Từ tiếng Anh" value="${esc(s.draft)}" ${done ? 'disabled' : 'data-af'}><button class="primary" type="submit" ${done ? 'disabled' : ''}>Kiểm tra</button></form>`;
  const hints = listen ? `<div class="tools"><button data-act="hint" ${done || s.hintStage >= 2 ? 'disabled' : ''}>
      ${s.hintStage === 0 ? 'Gợi ý từ loại' : 'Gợi ý phiên âm IPA'}</button></div>
      ${s.hintStage >= 1 ? `<p class="info">${w.pos ? 'Từ loại: ' + esc(w.pos) : 'Chưa có thông tin từ loại cho mục này.'}</p>` : ''}
      ${s.hintStage >= 2 ? `<p class="info">${w.ipa ? 'IPA: ' + esc(w.ipa) : 'Chưa có phiên âm IPA cho mục này.'}</p>` : ''}` : '';
  const tools = listen
    ? `${hints}<div class="tools"><button data-act="reveal" ${done ? 'disabled' : ''}>Xem đáp án</button></div>`
    : `<div class="tools"><button data-act="hint" ${done || s.hints >= letterCount(w.word) - 1 ? 'disabled' : ''}>Gợi ý chữ cái</button>
       <button data-act="reveal" ${done ? 'disabled' : ''}>Xem đáp án</button></div>`;
  const fb = answerFeedbackMarkup(s.fb && s.fb.t, s.fb && s.fb.m, s.fb && s.fb.quote);
  return frame(`<section class="panel">${top}${form}${tools}${fb}${done ? nextBtn() + revealBlock(w) : ''}</section>`, s.idx + (done ? 1 : 0));
}

function renderDungeon() {
  const s = session, w = s.list[s.idx], done = s.locked;
  const encounter = s.encounters[s.encounterIndex], monster = DUNGEON_MONSTERS[encounter.type];
  const seconds = Math.max(0, Math.ceil((s.deadline - Date.now()) / 1000));
  const armorProgress = encounter.type === 'armored_skeleton'
    ? `<p class="monster-progress">Chuỗi phá giáp: ${encounter.correctStreak}/3 câu liên tiếp</p>` : '';
  const question = `<p class="qtype">Nghĩa của từ cần tìm</p><h2 class="dungeon-meaning">${esc(w.meaning)}</h2>
    <p class="meta">${w.ipa ? esc(w.ipa) + ' · ' : ''}${w.pos ? esc(w.pos) : ''}</p>`;
  const challenge = encounter.type === 'mimic'
    ? `<p class="qtype">Mimic đánh lạc hướng: chọn từ đúng</p><div class="opts">${encounter.choices.map((choice, i) =>
        `<button class="opt" data-act="dungeonChoice" data-i="${i}" ${done ? 'disabled' : ''} lang="en">${esc(choice.word)}</button>`).join('')}</div>`
    : `<form id="dungeonform" class="ans" autocomplete="off">
         <input id="dungeon-answer" lang="en" autocomplete="off" autocapitalize="none" spellcheck="false"
           aria-label="Gõ từ tiếng Anh tương ứng với nghĩa" placeholder="Gõ từ tiếng Anh…" data-af ${done ? 'disabled' : ''}>
         <button class="primary" type="submit" ${done ? 'disabled' : ''}>Tấn công</button>
       </form>`;
  const result = done
    ? `${answerFeedbackMarkup(s.fb && s.fb.t, s.fb && s.fb.m, s.fb && s.fb.quote)}${revealBlock(w)}
       <div class="tools"><button class="primary" data-act="dungeonNext">${s.lives ? 'Quái tiếp theo →' : 'Xem kết quả'}</button></div>`
    : `${challenge}${answerFeedbackMarkup(s.fb && s.fb.t, s.fb && s.fb.m, s.fb && s.fb.quote)}`;
  const hearts = '♥'.repeat(s.lives) + '♡'.repeat(3 - s.lives);
  return frame(`<section class="dungeon panel" aria-label="Đấu trường từ vựng">
    <div class="dungeon-hud"><strong aria-label="${s.lives} mạng còn lại">${hearts}</strong>
      <span>Quái ${s.kills}/${s.monstersTotal}</span><span><b id="dungeon-seconds">${seconds}</b> giây</span></div>
    <progress id="dungeon-timer" class="dungeon-timer" value="${seconds}" max="${s.duration / 1000}"></progress>
    <div class="arena">
      ${dungeonArt(encounter.type)}
      <div class="monster-copy"><p class="monster-label">${monster.title}</p><p class="monster-description">${monster.description}</p>${armorProgress}</div>
    </div>
    ${question}
    ${result}
  </section>`, s.idx + (done ? 1 : 0));
}

function renderMatch() {
  const s = session, r = s.round;
  const btn = (w, side) => {
    const k = keyOf(w), on = r.sel[side === 'l' ? 'l' : 'r'] === k, ok = r.done.has(k);
    const bad = r.flash && r.flash[side === 'l' ? 'l' : 'r'] === k;
    const mark = ok ? '✓ ' : bad ? '✗ ' : '';
    return `<button class="mc ${ok ? 'ok' : ''} ${bad ? 'bad' : ''}" data-act="mpick" data-side="${side}" data-k="${esc(k)}" aria-pressed="${on}"
      ${ok || s.locked ? 'disabled' : ''}${side === 'l' ? ' lang="en"' : ''}>${mark}${esc(side === 'l' ? w.word : w.meaning)}</button>`;
  };
  const fb = r.feedback ? answerFeedbackMarkup(r.feedback.ok ? 'ok' : 'bad', r.feedback.message, r.feedback.quote)
    : answerFeedbackMarkup('', '');
  return frame(`<section class="panel"><p class="qtype">Nối từ tiếng Anh với nghĩa · Lượt ${s.ri + 1}/${s.rounds.length}</p>
    <div class="mt"><div class="col">${r.left.map(w => btn(w, 'l')).join('')}</div><div class="col">${r.right.map(w => btn(w, 'r')).join('')}</div></div>
    ${fb}</section>`, s.processed);
}

function renderSummary() {
  const s = session, r = s.result;
  const quizLabel = s.mode === 'quiz' ? ` · ${QUIZ_MODES[s.quizMode].label}` : '';
  const sessionTitle = `${MODES[s.mode].label}${quizLabel}`;
  let html = `<h2>Hoàn thành ${sessionTitle}</h2>`;
  if (s.mode === 'dungeon') {
    html += `<p class="score">${s.kills}/${s.monstersTotal} quái vật bị đánh bại</p>
      <p>Đúng: ${r.correct}. Hết giờ: ${r.wrong}. Mạng còn lại: ${s.lives}/3.</p>`;
    const bad = r.items.filter(i => !i.ok);
    if (bad.length) html += `<h3>Từ cần ôn lại</h3><ul class="wrongs">${bad.map(i => `<li><b lang="en">${esc(i.word)}</b>: ${esc(i.meaning)}</li>`).join('')}</ul>`;
  } else if (s.mode === 'flash') {
    const m = Object.values(s.marks);
    html += `<p>Đã xem ${s.total} thẻ. Đánh dấu Đã nhớ: ${m.filter(v => v === 'known').length}. Đánh dấu Cần ôn lại: ${m.filter(v => v === 'review').length}.</p>`;
    if (s.reviewList.length) {
      const remembered = s.reviewList.filter(w => progress[keyOf(w)] === 'known').length;
      const stillNeedReview = s.reviewList.filter(w => progress[keyOf(w)] === 'review').length;
      html += `<p>Ôn cuối phiên: ${s.reviewList.length} từ; đã nhớ ${remembered}; còn ${stillNeedReview} từ được lưu để ôn lần sau.</p>`;
    }
  } else {
    html += `<p class="score">${r.correct}/${r.total} câu đúng</p><p>Đúng: ${r.correct}. Sai: ${r.wrong}. Độ chính xác: ${r.accuracy}%.</p>`;
    const bad = r.items.filter(i => !i.ok);
    if (bad.length) html += `<h3>Từ cần ôn lại</h3><ul class="wrongs">${bad.map(i => `<li><b lang="en">${esc(i.word)}</b>: ${esc(i.meaning)}</li>`).join('')}</ul>`;
  }
  const incomplete = s.mode === 'flash' ? 'cần lật hết thẻ' : 'cần trả lời ít nhất một câu';
  html += `<p><b>+${s.xp} XP</b>${s.bonus ? ` · Hoàn thành phiên, 🔥 ${liveStreak()} ngày` : ` · Chưa đủ điều kiện thưởng hoàn thành (${incomplete}).`}</p>`;
  if (s.notes.length) html += `<ul class="info">${s.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
  return html + '<div class="tools"><button class="primary" data-act="again">Học lại</button><button data-act="leave">Về gói</button></div>';
}

function renderSession() {
  const s = session, a = document.activeElement, y = scrollY;
  const sig = a && a.dataset && a.dataset.act && $('view').contains(a)
    ? ['act', 'i', 'k', 'side', 'status', 'rate'].filter(n => a.dataset[n] !== undefined).map(n => `[data-${n}="${CSS.escape(a.dataset[n])}"]`).join('') : '';
  const fn = { flash: renderFlash, spaced: () => renderType(false), dungeon: renderDungeon, quiz: renderQuiz, typing: () => renderType(false), listen: () => renderType(true), match: renderMatch }[s.mode];
  $('view').innerHTML = s.finished ? renderSummary() : fn();
  const af = $('view').querySelector('[data-af]') || (sig && $('view').querySelector(sig));
  if (af) { af.focus({ preventScroll: true }); if (af.tagName === 'INPUT' && s.fb && s.fb.t === 'bad') af.select(); }
  scrollTo(0, s.top ? 0 : y); s.top = false;
  if (s.mode === 'listen' && !s.finished && s.autoplay) { s.autoplay = false; speak(s.list[s.idx].word); } // chỉ phát khi vào câu mới
  saveSession(); renderHud();
}

function render() {
  if (session) return renderSession();
  renderHud();
  const inGarden = location.hash === '#garden';
  $('search').hidden = inGarden;
  $('stores').hidden = inGarden;
  document.querySelectorAll('#mainnav a').forEach(a => {
    const active = location.hash ? a.hash === location.hash : a.hash === '' || a.hash === '#';
    if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (board.open) { $('view').innerHTML = boardHtml(); return; }
  if (inGarden) { $('view').innerHTML = affixGardenMarkup(); return; }
  const q = norm($('search').value);
  const no = Number(location.hash.slice(6)); // #pack-3
  const pack = packOf(no);
  if (q) {
    const found = words.filter(w => matchesFilter(w) && (norm(w.word).includes(q) || norm(w.meaning).includes(q)));
    $('view').innerHTML = `<div class="library-tools">${filterSelect()}<span>${found.length} kết quả</span></div>` + found.map(entry).join('');
  } else if (location.hash.startsWith('#pack-') && pack.length) {
    const filteredPack = (order || pack).filter(matchesFilter);
    $('view').innerHTML = `<section class="pack-learning">
      <div class="pack-learning-heading">
        <div><p class="eyebrow">${esc(store.id)} · LỘ TRÌNH TỪ VỰNG</p><h1>Gói ${no}</h1></div>
        <a class="pack back-to-library" href="#library">← Tất cả gói</a>
      </div>
      <div class="pack-progress">${bar(pack)}</div>
      <div class="library-tools pack-tools">${filterSelect()}<button data-act="shuffle">Xáo trộn từ</button><button data-act="reset">Thứ tự gốc</button></div>
      <div class="pack-learning-grid">
        <aside class="study-sidebar" aria-label="Thiết lập buổi học"><p class="eyebrow">Bước 1 · Chuẩn bị</p>${setupPanel(pack)}</aside>
        <section class="vocabulary-panel" aria-labelledby="pack-vocabulary-title">
          <div class="section-heading"><div><p class="eyebrow">Bước 2 · Khám phá</p><h2 id="pack-vocabulary-title">Từ vựng trong gói</h2></div>
            <span class="section-count">${filteredPack.length} / ${pack.length} từ</span></div>
          <div class="pack-entries">${filteredPack.length ? filteredPack.map(entry).join('') : '<p class="info">Không có từ nào khớp bộ lọc này trong gói.</p>'}</div>
        </section>
      </div>
    </section>`;
  } else if (location.hash === '#library') {
    $('view').innerHTML = libraryMarkup();
  } else {
    $('view').innerHTML = dashboard();
  }
}

// ===== Thao tác trong phiên =====
function next() { // sang câu kế tiếp (Quiz, Typing, Listening)
  const s = session;
  if (!s || !s.locked || s.finished) return;
  if (Date.now() - s.lockedAt < 350) return; // Enter lặp/nhấn đúp không được bỏ qua phản hồi
  Object.assign(s, { locked: false, chosen: null, feedbackQuote: null, attempts: 0, hints: 0, hintStage: 0, revealed: false, draft: '', fb: null, autoplay: true, top: true });
  s.idx++;
  if (s.idx >= s.total) finish(); else render();
}
function answerQuiz(i) {
  const s = session, q = s.qs[s.idx];
  if (s.locked || !q.options[i]) return; // chặn bấm liên tục
  s.locked = true; s.lockedAt = Date.now(); s.chosen = i;
  const ok = q.options[i].ok;
  s.feedbackQuote = randomFeedbackQuote(ok);
  record(q.w, ok);
  playAnswerFeedback(ok);
  if (ok && settings.sound) setTimeout(() => speak(q.w.word), 180);
  render();
}
function submitAnswer() {
  const s = session;
  if (!s || s.locked || !['typing', 'listen', 'spaced'].includes(s.mode)) return;
  const w = s.list[s.idx], val = ($('ans') || {}).value || '';
  s.draft = val;
  if (!normAnswer(val)) { s.fb = makeFeedback('bad', 'Hãy nhập một từ trước khi kiểm tra.'); render(); return; }
  if (normAnswer(val) === normAnswer(w.word)) {
    s.locked = true; s.lockedAt = Date.now();
    const mastered = s.attempts === 0 && s.hints === 0 && s.hintStage === 0 && !s.revealed;
    record(w, mastered);
    s.fb = makeFeedback('ok', mastered ? 'Chính xác!' : 'Đúng rồi! Từ này sẽ được ôn lại vì bạn đã thử sai hoặc dùng gợi ý.');
    playAnswerFeedback(true);
    if (settings.sound && ['typing', 'spaced'].includes(s.mode)) setTimeout(() => speak(w.word), 180);
  } else {
    s.attempts++; record(w, false); s.fb = makeFeedback('bad', 'Chưa đúng, hãy thử lại.');
    playAnswerFeedback(false);
  }
  render();
}
function revealAnswer() {
  const s = session;
  if (!s || s.locked) return;
  const w = s.list[s.idx];
  s.revealed = true; s.locked = true; s.lockedAt = Date.now();
  record(w, false);
  s.fb = makeFeedback('bad', 'Đáp án: ' + w.word);
  playAnswerFeedback(false);
  render();
}
function matchPick(side, k) {
  const s = session, r = s.round;
  if (!r || s.locked || r.done.has(k)) return;
  r.feedback = null;
  r.sel[side] = r.sel[side] === k ? null : k;
  const l = r.sel.l, rt = r.sel.r;
  if (!(l && rt)) { render(); return; }
  r.sel = { l: null, r: null };
  if (l === rt) {
    r.done.add(l); s.processed++;
    const w = r.words.find(x => keyOf(x) === l);
    const mastered = !s.wrong.has(l);
    r.feedback = { ok: true, quote: randomFeedbackQuote(true), message: mastered
      ? (r.done.size === r.words.length ? 'Hoàn thành lượt này.' : 'Chính xác!')
      : 'Đúng cặp này, nhưng từ sẽ được ôn lại vì đã ghép sai trước đó.' };
    record(w, mastered);
    playAnswerFeedback(true);
    if (settings.sound) setTimeout(() => speak(w.word), 180);
    if (r.done.size === r.words.length) {
      s.locked = true; render();
      later(900, advanceRound); // tự sang lượt kế tiếp
    } else render();
  } else {
    s.wrong.add(l); s.wrong.add(rt); r.flash = { l, r: rt }; r.feedback = { ok: false, quote: randomFeedbackQuote(false), message: 'Chưa khớp, hãy chọn lại.' }; s.locked = true; render();
    const wrongLeft = r.words.find(w => keyOf(w) === l), wrongRight = r.words.find(w => keyOf(w) === rt);
    if (wrongLeft) record(wrongLeft, false);
    if (wrongRight) record(wrongRight, false);
    playAnswerFeedback(false);
    later(700, () => { r.flash = null; r.feedback = null; s.locked = false; render(); });
  }
}

function flashGo(d) {
  const s = session;
  const list = activeFlashList(s);
  if (d < 0 && s.idx === 0) return;
  if (d > 0 && s.idx + 1 >= list.length) {
    if (s.phase === 'main') beginFlashReview();
    else finish();
    return;
  }
  s.idx += d; s.flipped = false; s.fb = null; s.top = true; render();
}

const ACT = {
  start: startSession,
  exit: () => { if (requestExit()) render(); },
  leave: () => { endSession(); render(); },
  again: restartSession,
  flip: () => {
    const s = session, w = curWord(), k = keyOf(w);
    s.flipped = !s.flipped; s.seen.add(k);
    if (!history[k]) history[k] = { ok: 0, bad: 0 };
    history[k].seen = 1; history[k].lastAt = Date.now(); history[k].lastMode = 'flash';
    save(); render();
  },
  fprev: () => flashGo(-1),
  fnext: () => flashGo(1),
  answer: d => answerQuiz(Number(d.i)),
  next,
  dungeonNext: nextDungeon,
  dungeonChoice: d => submitDungeonChoice(Number(d.i)),
  speak: d => { const w = curWord(); if (w) speak(w.word, Number(d.rate) || 0.95); },
  hint: () => {
    const s = session, w = s.list[s.idx];
    if (s.locked) return;
    if (s.mode === 'listen') { if (s.hintStage < 2) { s.hintStage++; render(); } }
    else if (s.hints < letterCount(w.word) - 1) { s.hints++; render(); }
  },
  reveal: revealAnswer,
  mpick: d => matchPick(d.side, d.k)
};

async function load() {
  words = []; order = null; notice('');
  $('view').textContent = 'Đang tải dữ liệu…';
  try {
    const res = await fetch(store.file);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('not an array');
    const str = v => typeof v === 'string' ? v.trim() : '';
    const seen = new Set(), dups = [];
    const valid = data.filter(w => w && str(w.word) && str(w.meaning));
    words = valid.filter(w => { const k = norm(str(w.word)); if (seen.has(k)) { dups.push(str(w.word)); return false; } seen.add(k); return true; })
      .map(w => Object.freeze({ word: str(w.word), meaning: str(w.meaning), ipa: str(w.ipa), pos: str(w.pos), example: str(w.example) }));
    if (!words.length) throw new Error('no valid words');
    const msg = [];
    if (data.length > valid.length) msg.push(`Bỏ qua ${data.length - valid.length} mục thiếu từ hoặc thiếu nghĩa.`);
    if (dups.length) msg.push(`Bỏ qua ${dups.length} mục trùng từ (giữ mục đầu): ${dups.slice(0, 5).join(', ')}${dups.length > 5 ? '…' : ''}.`);
    notice(msg.join(' '));
    analyze();
    restoreSession();
    render();
    if (session && session.mode === 'dungeon') startDungeonTimer();
  } catch (e) {
    console.error(e);
    $('view').innerHTML = `<p>Không tải được ${esc(store.file)}. Hãy mở web qua máy chủ (ví dụ Live Server) và kiểm tra file.</p><button data-act="retry">Thử lại</button>`;
  }
}

$('stores').innerHTML = STORES.map(s => `<button data-store="${s.id}" aria-pressed="${s === store}" ${s.file ? '' : 'disabled'}>${s.id}${s.file ? '' : ' (chưa có dữ liệu)'}</button>`).join('');

let swipeStart = null, suppressCardClickUntil = 0;
document.addEventListener('pointerdown', e => {
  const card = e.target.closest && e.target.closest('.fc');
  if (card && e.isPrimary) {
    swipeStart = { x: e.clientX, y: e.clientY, id: e.pointerId, card, horizontal: false };
    card.classList.add('is-dragging');
    try { card.setPointerCapture(e.pointerId); } catch (_) {}
  }
});
document.addEventListener('pointermove', e => {
  if (!swipeStart || e.pointerId !== swipeStart.id) return;
  const dx = e.clientX - swipeStart.x, dy = e.clientY - swipeStart.y;
  if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.15) {
    swipeStart.horizontal = true;
    const drag = Math.max(-110, Math.min(110, dx * .5));
    swipeStart.card.style.setProperty('--swipe-x', `${drag}px`);
  }
});
document.addEventListener('pointerup', e => {
  if (!swipeStart || e.pointerId !== swipeStart.id) return;
  const dx = e.clientX - swipeStart.x, dy = e.clientY - swipeStart.y;
  const card = swipeStart.card;
  card.classList.remove('is-dragging');
  card.style.removeProperty('--swipe-x');
  swipeStart = null;
  if (session && session.mode === 'flash' && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.15) {
    suppressCardClickUntil = Date.now() + 800;
    e.preventDefault();
    flashGo(dx < 0 ? 1 : -1);
  }
});
document.addEventListener('pointercancel', e => {
  if (!swipeStart || e.pointerId !== swipeStart.id) return;
  swipeStart.card.classList.remove('is-dragging');
  swipeStart.card.style.removeProperty('--swipe-x');
  swipeStart = null;
});
document.addEventListener('click', e => {
  const b = e.target.closest('button,[role=button]');
  if (!b) return;
  if (b.closest('.fc') && Date.now() < suppressCardClickUntil) { e.preventDefault(); return; }
  const d = b.dataset;
  if (d.store) {
    if (!requestExit()) return;
    store = STORES.find(s => s.id === d.store);
    closeBoard(); settings.store = store.id; save();
    document.querySelectorAll('[data-store]').forEach(x => x.setAttribute('aria-pressed', x === b));
    location.hash = ''; load();
  } else if (d.cfg) {
    cfg[d.cfg] = d.cfg === 'count' ? (d.val === 'all' ? 'all' : Number(d.val)) : d.cfg === 'shuffle' ? d.val === 'true' : d.val;
    const y = scrollY; render(); scrollTo(0, y);
  } else if (d.act === 'board') { // nút xếp hạng ở header
    if (board.open) { closeBoard(); render(); }
    else if (words.length && requestExit()) { endSession(); $('search').value = ''; openBoard(); }
  } else if (d.act === 'retry') load();
  else if (d.act === 'affixReload') { affixDataStatus = 'idle'; loadAffixData(); render(); }
  else if (d.act === 'affixWater') waterAffixTree(d.type);
  else if (d.act === 'affixOpen') startAffixPack(d.type, d.id);
  else if (d.act === 'affixBack') { affixProgress.view = 'garden'; saveAffixProgress(); render(); }
  else if (d.act === 'affixAnswer') answerAffixQuiz(Number(d.i));
  else if (d.act === 'affixNext') nextAffixQuestion();
  else if (d.act === 'affixRetry') retryAffixQuiz();
  else if (d.act === 'resume') resumeSavedSession();
  else if (d.act === 'review') startReviewSession();
  else if (d.act === 'resetFilter') { settings.filter = 'all'; save(); render(); }
  else if (d.act === 'shuffle') {
    const no = Number(location.hash.slice(6));
    order = packOf(no); // bản sao, không đổi dữ liệu gốc
    order = shuffle(order);
    render();
  } else if (d.act === 'reset') { order = null; render(); }
  else if (session && ACT[d.act]) ACT[d.act](d);
  else if (d.act === 'start' || d.act === 'again') ACT[d.act](d);
  else if (d.key) {
    if (session && session.mode === 'flash' && session.phase === 'review') {
      if (session.reviewDecisions[d.key]) return;
      progress[d.key] = d.status;
      const reviewedWord = words.find(w => keyOf(w) === d.key);
      if (reviewedWord) {
        scheduleReview(reviewedWord, d.status === 'known');
        history[d.key].lastAt = Date.now(); history[d.key].lastMode = 'flash';
      }
      session.reviewDecisions[d.key] = d.status;
      session.fb = makeFeedback(d.status === 'known' ? 'ok' : 'bad', d.status === 'known' ? 'Đã đánh dấu là đã nhớ.' : 'Từ này sẽ được ôn lại lần sau.');
      playAnswerFeedback(d.status === 'known');
      save(); render(); return;
    }
    if (progress[d.key] === d.status) delete progress[d.key];
    else {
      progress[d.key] = d.status;
      const markedWord = words.find(w => keyOf(w) === d.key);
      if (markedWord) {
        scheduleReview(markedWord, d.status === 'known');
        history[d.key].lastAt = Date.now(); history[d.key].lastMode = 'flash';
      }
    }
    if (session && session.mode === 'flash') {
      session.marks[d.key] = progress[d.key] || null;
      session.fb = progress[d.key]
        ? makeFeedback(d.status === 'known' ? 'ok' : 'bad', d.status === 'known' ? 'Đã đánh dấu là đã nhớ.' : 'Đã đánh dấu cần ôn lại.')
        : null;
      if (progress[d.key]) playAnswerFeedback(d.status === 'known');
    }
    save();
    const y = scrollY; render(); scrollTo(0, y);
  }
});
document.addEventListener('submit', e => {
  if (e.target.id === 'ansform') { e.preventDefault(); submitAnswer(); }
  else if (e.target.id === 'dungeonform') { e.preventDefault(); submitDungeonAnswer(); }
  else if (e.target.id === 'nickform') { e.preventDefault(); saveNick(); }
});
document.addEventListener('input', e => { if (e.target.id === 'ans' && session) { session.draft = e.target.value; saveSession(); } });
document.addEventListener('change', e => {
  if (!e.target.dataset) return;
  if (e.target.dataset.setting === 'sound') { settings.sound = e.target.checked; save(); }
  else if (e.target.dataset.setting === 'reduceMotion') {
    settings.reduceMotion = e.target.checked;
    document.body.classList.toggle('reduce-motion', settings.reduceMotion);
    save();
  } else if (e.target.dataset.setting === 'filter') {
    settings.filter = e.target.value; save(); render();
  }
});
document.addEventListener('keydown', e => {
  const c = e.target.closest && e.target.closest('.fc');
  if (c && session && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ACT.flip(); }
});
$('search').addEventListener('input', () => { if (words.length && !session) { closeBoard(); render(); } });
addEventListener('hashchange', () => {
  if (restoring) { restoring = false; return; }
  if (session && !requestExit()) { restoring = true; location.replace(lastHash || '#'); return; } // ở lại phiên đang học
  lastHash = location.hash;
  order = null; $('search').value = ''; closeBoard();
  if (words.length) { render(); scrollTo(0, 0); }
});
addEventListener('beforeunload', e => { if (inProgress() && !canSave) { e.preventDefault(); e.returnValue = ''; } });
// Tab khác vừa lưu: nạp lại để không ghi đè dữ liệu mới bằng dữ liệu cũ.
addEventListener('storage', e => {
  if (e.key && ![KEY, HKEY, SKEY, GKEY, AFFIX_KEY].includes(e.key)) return;
  loadAll();
  if (e.key === AFFIX_KEY) affixProgress = normalizeAffixProgress(loadJSON(AFFIX_KEY, emptyAffixProgress()));
  if (words.length && !session && !board.open) { const y = scrollY; render(); scrollTo(0, y); } else renderHud();
});
renderHud();
document.body.classList.toggle('reduce-motion', settings.reduceMotion);
setInterval(() => {
  const el = $('daily-quote');
  if (el) el.innerHTML = quoteMarkup(DAILY_QUOTES[Math.floor(Date.now() / 12000) % DAILY_QUOTES.length]);
}, 12000);
if (game.nick) connectBoardPresence();
load();
