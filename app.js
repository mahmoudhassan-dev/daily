/* ============================================================
   يومي — تطبيق المهام اليومية
   المهام، العلامات اليومية، السلاسل، والنِسب.
   كل البيانات بتتحفظ على الموبايل نفسه في localStorage.
   ============================================================ */
'use strict';

/* ---------- مفاتيح التخزين (مستقلة عن أي تطبيق تاني) ---------- */

const TASKS_KEY = 'yawmi.tasks.v1';
const LOG_KEY = 'yawmi.log.v1';
const INSTALL_KEY = 'yawmi.install.v1';
const PRAYERS_KEY = 'yawmi.prayers.v1';

/* ---------- الأيام ---------- */

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5];
const DAY_NAME = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const DAY_SHORT = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
const PRAYER_NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const PRAYER_GROUP = 'prayer';
const DEFAULT_TASKS = ['أذكار الصباح', 'أذكار المساء', 'قراءة سورة البقرة'];

/* ---------- أيقونات ---------- */

const SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
const ICON = {
  plus: SVG_OPEN + '<path d="M12 5v14M5 12h14"/></svg>',
  check: SVG_OPEN + '<path d="M5 12.5 10 17.5 19.5 7"/></svg>',
  xmark: SVG_OPEN + '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
  alert: SVG_OPEN + '<path d="M12 8v5M12 16.5v.5"/><circle cx="12" cy="12" r="9"/></svg>',
  back: SVG_OPEN + '<path d="M9 5l7 7-7 7"/></svg>',
  chev: SVG_OPEN + '<path d="M15 5l-7 7 7 7"/></svg>',
  link: SVG_OPEN + '<path d="M10.5 13.5a3.6 3.6 0 0 0 5.1 0l2.6-2.6a3.6 3.6 0 0 0-5.1-5.1l-1.3 1.3"/><path d="M13.5 10.5a3.6 3.6 0 0 0-5.1 0l-2.6 2.6a3.6 3.6 0 0 0 5.1 5.1l1.3-1.3"/></svg>',
  install: SVG_OPEN + '<path d="M12 4v9M8.5 9.5 12 13l3.5-3.5"/><path d="M5 15.5v2.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2.5"/></svg>'
};

/* ---------- تواريخ ---------- */

const pad2 = (n) => (n < 10 ? '0' + n : String(n));

function dateStr(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

function today() {
  return dateStr(new Date());
}

function dayOf(iso) {
  const value = new Date(iso + 'T00:00:00');
  return Number.isNaN(value.getTime()) ? -1 : value.getDay();
}

function isScheduled(task, iso) {
  return task.days.indexOf(dayOf(iso)) !== -1;
}

/* ---------- أدوات نصية ---------- */

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function text(value, max) {
  const clean = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  return max && clean.length > max ? clean.slice(0, max) : clean;
}

/* ---------- التخزين على الجهاز ---------- */

let storageOk = true;

function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const parsed = JSON.parse(raw);
    return parsed == null ? fallback : parsed;
  } catch (error) {
    return fallback;
  }
}

function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    storageOk = true;
    return true;
  } catch (error) {
    storageOk = false;
    return false;
  }
}

/* ---------- المهام ---------- */

function newTask() {
  return { id: '', name: '', days: ALL_DAYS.slice(), created: today(), link: '' };
}

function cleanTask(raw, index) {
  const row = raw && typeof raw === 'object' ? raw : {};
  const days = Array.isArray(row.days)
    ? Array.from(new Set(row.days.map((day) => Number(day)).filter((day) => day >= 0 && day <= 6)))
    : [];
  return {
    id: text(row.id, 60) || 't-restored-' + Date.now().toString(36) + '-' + index,
    name: text(row.name, 80),
    days: days.length ? days.sort() : ALL_DAYS.slice(),
    created: text(row.created, 10) || today(),
    link: cleanLink(row.link),
    group: row.group === PRAYER_GROUP ? PRAYER_GROUP : ''
  };
}

/* ---------- لينك المهمة ---------- */

/* بياخد اللينك زي ما اتكتب (حتى من غير https) ويرجّع لينك مظبوط، أو فاضي لو مش لينك */
function cleanLink(value) {
  const raw = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  if (!raw) return '';
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw);
  const guess = hasScheme ? raw : (/^[\w-]+(\.[\w-]+)+/.test(raw) ? 'https://' + raw : raw);
  try {
    const url = new URL(guess);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    if (!url.hostname || url.hostname.indexOf('.') === -1) return '';
    return url.href;
  } catch (error) {
    return '';
  }
}

function linkHost(link) {
  try {
    return new URL(link).hostname.replace(/^www\./, '');
  } catch (error) {
    return '';
  }
}

function seedTask(id, name, group) {
  return { id: id, name: name, days: ALL_DAYS.slice(), created: today(), link: '', group: group || '' };
}

/* الصلوات الخمس بتتضاف مرة واحدة بس، من غير ما تلمس المهام أو العلامات اللي موجودة */
function addPrayerTasks(list) {
  if (readStore(PRAYERS_KEY, false) === true) return list;
  let next = list.slice();
  const hasGroup = next.some((task) => task.group === PRAYER_GROUP);
  if (!hasGroup) {
    PRAYER_NAMES.forEach((name, index) => {
      next = next.concat([seedTask('t-prayer-' + index, name, PRAYER_GROUP)]);
    });
  }
  if (next.length !== list.length) writeStore(TASKS_KEY, next);
  writeStore(PRAYERS_KEY, true);
  return next;
}

function loadTasks() {
  let raw = null;
  try { raw = localStorage.getItem(TASKS_KEY); } catch (error) { raw = null; }
  if (raw == null) {
    const seeded = DEFAULT_TASKS.map((name, index) => seedTask('t-seed-' + index, name));
    writeStore(TASKS_KEY, seeded);
    return addPrayerTasks(seeded);
  }
  let list = [];
  try {
    const parsed = JSON.parse(raw);
    list = Array.isArray(parsed) ? parsed.map(cleanTask).filter((task) => task.name) : [];
  } catch (error) {
    list = [];
  }
  return addPrayerTasks(list);
}

function loadLog() {
  const raw = readStore(LOG_KEY, null);
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
}

/* ---------- العلامات ---------- */

function markOf(taskId, iso) {
  const day = log[iso];
  if (!day) return '';
  return day[taskId] === 'done' ? 'done' : day[taskId] === 'missed' ? 'missed' : '';
}

function setMark(taskId, iso, value) {
  const day = Object.assign({}, log[iso] || {});
  if (value) day[taskId] = value; else delete day[taskId];
  const next = Object.assign({}, log);
  if (Object.keys(day).length) next[iso] = day; else delete next[iso];
  log = next;
  writeStore(LOG_KEY, log);
}

/* ---------- الأسبوع ---------- */

function startOfWeek() {
  const base = new Date(today() + 'T00:00:00');
  base.setDate(base.getDate() - ((base.getDay() + 1) % 7));
  return base;
}

function weekDates() {
  const base = startOfWeek();
  const list = [];
  for (let i = 0; i < 7; i += 1) {
    const day = new Date(base);
    day.setDate(base.getDate() + i);
    list.push(dateStr(day));
  }
  return list;
}

/* ---------- السلاسل ---------- */

function streakOf(task) {
  const iso = today();
  let count = 0;
  if (isScheduled(task, iso) && iso >= task.created) {
    const now = markOf(task.id, iso);
    if (now === 'missed') return 0;
    if (now === 'done') count += 1;
  }
  const cursor = new Date(iso + 'T00:00:00');
  for (let i = 1; i < 400; i += 1) {
    const day = new Date(cursor);
    day.setDate(cursor.getDate() - i);
    const past = dateStr(day);
    if (past < task.created) break;
    if (!isScheduled(task, past)) continue;
    if (markOf(task.id, past) === 'done') count += 1;
    else break;
  }
  return count;
}

function streakLabel(n) {
  if (n === 0) return 'لسه مفيش سلسلة';
  if (n === 1) return 'يوم ورا بعض';
  if (n === 2) return 'يومين ورا بعض';
  if (n <= 10) return n + ' أيام ورا بعض';
  return n + ' يوم ورا بعض';
}

function bestStreak() {
  return normalTasks().reduce((max, task) => Math.max(max, streakOf(task)), 0);
}

/* ---------- الصلاة كمجموعة واحدة ---------- */

function prayerTasks() {
  return tasks.filter((task) => task.group === PRAYER_GROUP);
}

function normalTasks() {
  return tasks.filter((task) => task.group !== PRAYER_GROUP);
}

function prayersDoneOn(iso) {
  return prayerTasks().filter((task) => markOf(task.id, iso) === 'done').length;
}

function prayersAllDone(iso) {
  const list = prayerTasks();
  return list.length > 0 && list.every((task) => markOf(task.id, iso) === 'done');
}

function prayerStreak() {
  const iso = today();
  let count = prayersAllDone(iso) ? 1 : 0;
  const cursor = new Date(iso + 'T00:00:00');
  for (let i = 1; i < 400; i += 1) {
    const day = new Date(cursor);
    day.setDate(cursor.getDate() - i);
    if (prayersAllDone(dateStr(day))) count += 1;
    else break;
  }
  return count;
}

/* ---------- أرقام النهاردة ---------- */

function todayTasks() {
  const iso = today();
  return normalTasks().filter((task) => isScheduled(task, iso) && iso >= task.created);
}

function tasksDoneToday() {
  const iso = today();
  return todayTasks().filter((task) => markOf(task.id, iso) === 'done').length;
}

function todayRate() {
  const iso = today();
  const due = todayTasks().length + (prayerTasks().length ? 1 : 0);
  const done = tasksDoneToday() + (prayersAllDone(iso) ? 1 : 0);
  return { due: due, done: done, pct: due ? Math.round((done / due) * 100) : 0 };
}

/* نسبة إنجاز الأسبوع: من أول الأسبوع لحد النهاردة */
function weekRate() {
  const iso = today();
  const dates = weekDates().filter((date) => date <= iso);
  const normal = normalTasks();
  let due = 0;
  let done = 0;
  dates.forEach((date) => {
    normal.forEach((task) => {
      if (date < task.created || !isScheduled(task, date)) return;
      due += 1;
      if (markOf(task.id, date) === 'done') done += 1;
    });
    if (prayerTasks().length) {
      due += 1;
      if (prayersAllDone(date)) done += 1;
    }
  });
  return { due: due, done: done, pct: due ? Math.round((done / due) * 100) : 0 };
}

/* ---------- الحالة ---------- */

let tasks = loadTasks();
let log = loadLog();
let taskDraft = null;
let taskDraftIsNew = true;
let taskError = '';
let taskConfirmDelete = false;
let toast = '';
let installEvent = null;
let installDismissed = readStore(INSTALL_KEY, false) === true;
let dayStamp = today();
let updateReady = false;
let prayerOpen = false;

const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

/* ---------- قطع الواجهة ---------- */

function headerHTML() {
  const dateLabel = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    weekday: 'long', day: 'numeric', month: 'long'
  }).format(new Date());
  return '<header class="ym-head">'
    + '<div class="ym-head-text">'
    + '<h1 class="ym-title">يومي</h1>'
    + '<p class="ym-date">' + esc(dateLabel) + '</p>'
    + '</div>'
    + '<button type="button" class="ym-add" data-action="task-add" aria-label="مهمة جديدة" title="مهمة جديدة">' + ICON.plus + '</button>'
    + '</header>';
}

function updateHTML() {
  if (!updateReady) return '';
  return '<div class="ym-banner" role="status">'
    + '<div><b>فيه تحديث جديد</b><p>افتح التطبيق تاني عشان تلاقي آخر نسخة.</p></div>'
    + '<button type="button" class="ym-banner-btn" data-action="reload">حدّث</button>'
    + '</div>';
}

function installHTML() {
  if (standalone || installDismissed || !installEvent) return '';
  return '<div class="ym-banner is-teal">'
    + '<div><b>ثبّت «يومي» على شاشتك</b><p>يفتح زي أي تطبيق، من غير شريط المتصفح، ويشتغل من غير نت.</p></div>'
    + '<button type="button" class="ym-banner-btn" data-action="install">تثبيت</button>'
    + '<button type="button" class="ym-banner-x" data-action="install-hide" aria-label="مش دلوقتي">&times;</button>'
    + '</div>';
}

function warningHTML() {
  if (storageOk) return '';
  return '<div class="ym-warn">' + ICON.alert
    + '<div><b>البيانات مش بتتحفظ</b><p>مفيش مساحة للتخزين على الموبايل. فضّي شوية مساحة، وبعدين علّم على مهامك تاني.</p></div>'
    + '</div>';
}

function heroHTML() {
  const now = todayRate();
  const label = now.due === 0
    ? 'مفيش مهام مطلوبة منك النهاردة'
    : now.done === now.due
      ? 'خلصت كل مهام النهاردة'
      : 'خلصت <b>' + now.done + '</b> من ' + now.due + ' مهام';
  return '<section class="ym-hero">'
    + '<div class="ym-hero-top">'
    + '<div class="ym-hero-text">'
    + '<p class="ym-hero-label">إنجاز النهاردة</p>'
    + '<p class="ym-hero-count">' + label + '</p>'
    + '</div>'
    + '<span class="ym-hero-pct' + (now.due && now.done === now.due ? ' is-full' : '') + '">' + now.pct + '<i>%</i></span>'
    + '</div>'
    + '<div class="ym-bar"><i style="width:' + now.pct + '%"></i></div>'
    + '</section>';
}

function statsHTML() {
  const now = todayRate();
  const week = weekRate();
  const left = Math.max(0, now.due - now.done);
  return '<section class="ym-stats">'
    + '<div class="ym-stat' + (left ? ' is-wait' : '') + '"><span class="ym-stat-n">' + left + '</span><span class="ym-stat-l">فاضل النهاردة</span></div>'
    + '<div class="ym-stat"><span class="ym-stat-n">' + bestStreak() + '</span><span class="ym-stat-l">أطول سلسلة</span></div>'
    + '<div class="ym-stat"><span class="ym-stat-n">' + week.pct + '<i>%</i></span><span class="ym-stat-l">إنجاز الأسبوع</span></div>'
    + '</section>';
}

function weekHTML(task) {
  const iso = today();
  return '<div class="ym-week">' + weekDates().map((date) => {
    const scheduled = isScheduled(task, date) && date >= task.created;
    const mark = markOf(task.id, date);
    const now = date === iso;
    const state = mark === 'done' ? 'done'
      : mark === 'missed' ? 'missed'
        : !scheduled ? 'off'
          : now ? 'open'
            : date > iso ? 'next' : 'void';
    const glyph = state === 'done' ? ICON.check : state === 'missed' ? ICON.xmark : state === 'void' ? '·' : '';
    return '<span class="ym-day is-' + state + (now ? ' is-now' : '') + '">'
      + '<i class="ym-day-w">' + DAY_SHORT[dayOf(date)] + '</i>'
      + '<i class="ym-day-m">' + glyph + '</i></span>';
  }).join('') + '</div>';
}

function taskCard(task) {
  const iso = today();
  const mark = markOf(task.id, iso);
  const streak = streakOf(task);
  const scheduledToday = isScheduled(task, iso) && iso >= task.created;
  const accent = mark === 'done' ? ' is-done' : mark === 'missed' ? ' is-missed' : '';
  return '<article class="ym-card' + accent + '">'
    + '<div class="ym-card-head">'
    + '<button type="button" class="ym-name" data-action="task-edit" data-id="' + esc(task.id) + '" title="تعديل المهمة">' + esc(task.name) + '</button>'
    + '<span class="ym-streak' + (streak ? '' : ' is-zero') + '">' + esc(streakLabel(streak)) + '</span>'
    + '</div>'
    + weekHTML(task)
    + (scheduledToday ? '' : '<p class="ym-note">مش من ضمن مهام النهاردة</p>')
    + (task.link
      ? '<a class="ym-linkbtn" href="' + esc(task.link) + '" target="_blank" rel="noopener noreferrer" title="' + esc(task.link) + '">'
        + '<span class="ym-linkbtn-main">' + ICON.link + 'افتح اللينك</span>'
        + '<span class="ym-linkbtn-host">' + esc(linkHost(task.link)) + '</span></a>'
      : '')
    + '<div class="ym-actions">'
    + '<button type="button" class="ym-mark is-done" data-action="task-mark" data-id="' + esc(task.id) + '" data-value="done" aria-pressed="' + (mark === 'done' ? 'true' : 'false') + '">' + ICON.check + 'عملتها</button>'
    + '<button type="button" class="ym-mark is-miss" data-action="task-mark" data-id="' + esc(task.id) + '" data-value="missed" aria-pressed="' + (mark === 'missed' ? 'true' : 'false') + '">' + ICON.xmark + 'فاتت</button>'
    + '</div>'
    + '</article>';
}

function emptyHTML() {
  return '<div class="ym-empty">'
    + '<p class="ym-empty-title">لسه مفيش مهام</p>'
    + '<p class="ym-empty-line">ضيف المهام اللي عايز تعملها كل يوم، وأشّر عليها كل يوم تعملها.</p>'
    + '<button type="button" class="ym-primary" data-action="task-add">' + ICON.plus + 'أضف أول مهمة</button>'
    + '</div>';
}

function prayerDotsHTML() {
  const iso = today();
  return '<div class="ym-pdots">' + prayerTasks().map((task) => {
    const mark = markOf(task.id, iso);
    return '<span class="ym-pdot is-' + (mark || 'none') + '" title="' + esc(task.name) + '"></span>';
  }).join('') + '</div>';
}

function prayerCardHTML() {
  const list = prayerTasks();
  if (!list.length) return '';
  const iso = today();
  const done = prayersDoneOn(iso);
  const streak = prayerStreak();
  const line = done === list.length ? 'خلصت الخمسة النهاردة' : 'صليت ' + done + ' من ' + list.length;
  return '<article class="ym-card ym-prayer" data-action="prayer-open" role="button" tabindex="0">'
    + '<div class="ym-card-head">'
    + '<span class="ym-name is-static">الصلاة</span>'
    + '<span class="ym-streak' + (streak ? '' : ' is-zero') + '">' + esc(streakLabel(streak)) + '</span>'
    + '</div>'
    + prayerDotsHTML()
    + '<div class="ym-prayer-foot"><span class="ym-prayer-count">' + esc(line) + '</span>'
    + '<span class="ym-prayer-open">افتح الصلاة' + ICON.chev + '</span></div>'
    + '</article>';
}

function prayerSheetHTML() {
  if (!prayerOpen) return '';
  const iso = today();
  const list = prayerTasks();
  if (!list.length) return '';
  const rows = list.map((task) => {
    const mark = markOf(task.id, iso);
    return '<div class="ym-prow">'
      + '<span class="ym-pname">' + esc(task.name) + '</span>'
      + '<div class="ym-pactions">'
      + '<button type="button" class="ym-pmark is-done" data-action="prayer-mark" data-id="' + esc(task.id) + '" data-value="done" aria-pressed="' + (mark === 'done' ? 'true' : 'false') + '" aria-label="' + esc(task.name) + ' prayed">' + ICON.check + '</button>'
      + '<button type="button" class="ym-pmark is-miss" data-action="prayer-mark" data-id="' + esc(task.id) + '" data-value="missed" aria-pressed="' + (mark === 'missed' ? 'true' : 'false') + '" aria-label="' + esc(task.name) + ' missed">' + ICON.xmark + '</button>'
      + '</div></div>';
  }).join('');
  return '<div class="ym-sheet-wrap">'
    + '<div class="ym-sheet-back" data-action="prayer-close"></div>'
    + '<div class="ym-sheet" role="dialog" aria-modal="true" aria-label="الصلاة">'
    + '<div class="ym-sheet-head"><div>'
    + '<h2 class="ym-sheet-title">الصلاة</h2>'
    + '<p class="ym-sheet-sub">علّم على كل صلاة صليتها النهاردة · ' + prayersDoneOn(iso) + ' من ' + list.length + '</p>'
    + '</div><button type="button" class="ym-sheet-x" data-action="prayer-close" aria-label="اقفل">&times;</button></div>'
    + '<div class="ym-prows">' + rows + '</div>'
    + '</div></div>';
}

function tasksViewHTML() {
  if (tasks.length === 0) return '<section class="ym-view">' + emptyHTML() + '</section>';
  const iso = today();
  const prayers = prayerTasks().length;
  const ordered = normalTasks().slice().sort((a, b) => {
    const at = isScheduled(a, iso) && iso >= a.created ? 0 : 1;
    const bt = isScheduled(b, iso) && iso >= b.created ? 0 : 1;
    return at - bt;
  });
  const due = todayTasks().length + (prayers ? 1 : 0);
  const cards = ordered.length + (prayers ? 1 : 0);
  return '<section class="ym-view">'
    + '<div class="ym-viewhead"><h2 class="ym-viewtitle">مهامك</h2><span class="ym-viewmeta">' + cards + ' مهام · ' + due + ' النهاردة</span></div>'
    + '<div class="ym-list">' + prayerCardHTML() + ordered.map(taskCard).join('') + '</div>'
    + '<button type="button" class="ym-addrow" data-action="task-add">' + ICON.plus + 'مهمة جديدة</button>'
    + '<p class="ym-hint">اضغط على اسم المهمة لو عايز تعدّلها أو تمسحها. اليوم بيبدأ من جديد بعد نص الليل، وعلامات الأيام اللي فاتت بتفضل محفوظة.</p>'
    + '</section>';
}

function fieldHTML(label, inner, id) {
  return '<label class="ym-field" for="' + id + '"><span class="ym-label">' + esc(label) + '</span>' + inner + '</label>';
}

function taskFormHTML() {
  const d = taskDraft;
  const all = d.days.length === ALL_DAYS.length;
  return '<div class="ym-form" id="ym-form">'
    + '<div class="ym-form-head">'
    + '<button type="button" class="ym-back" data-action="task-cancel" aria-label="رجوع">' + ICON.back + '</button>'
    + '<div class="ym-form-heading">'
    + '<h2 class="ym-form-title">' + (taskDraftIsNew ? 'مهمة جديدة' : 'تعديل مهمة') + '</h2>'
    + '<p class="ym-form-sub">' + esc(taskDraftIsNew ? 'اكتب اسمها، واختار الأيام اللي بتتكرر فيها' : (d.name || 'اسم المهمة')) + '</p>'
    + '</div></div>'

    + '<div class="ym-fieldset">'
    + fieldHTML('اسم المهمة', '<input id="ym-task-name" class="ym-input" data-field="task-name" value="' + esc(d.name) + '" placeholder="أذكار الصباح، رياضة، مراجعة إنجليزي" autocomplete="off">', 'ym-task-name')
    + '</div>'

    + '<div class="ym-fieldset">'
    + '<label class="ym-field" for="ym-task-link"><span class="ym-label">لينك (اختياري)</span>'
    + '<input id="ym-task-link" class="ym-input is-ltr" data-field="task-link" type="url" inputmode="url" dir="ltr" value="' + esc(d.link || '') + '" placeholder="https://youtu.be/..." autocomplete="off" spellcheck="false">'
    + '</label>'
    + '<p class="ym-fieldnote">حط لينك الفيديو أو الصفحة اللي هتشتغل عليها، وهتلاقي زرار «افتح اللينك» على المهمة.</p>'
    + (d.link ? '<button type="button" class="ym-linkclear" data-action="task-link-clear">امسح اللينك</button>' : '')
    + '</div>'

    + '<div class="ym-fieldset">'
    + '<p class="ym-fieldset-title">بتتكرر إمتى</p>'
    + '<div class="ym-chips">'
    + WEEK_ORDER.map((day) => '<button type="button" class="ym-chipbtn" data-action="task-day" data-value="' + day + '" aria-pressed="' + (d.days.indexOf(day) !== -1 ? 'true' : 'false') + '">' + DAY_NAME[day] + '</button>').join('')
    + '<button type="button" class="ym-chipbtn" data-action="task-alldays" aria-pressed="' + (all ? 'true' : 'false') + '">كل يوم</button>'
    + '</div>'
    + '</div>'

    + (taskError ? '<p class="ym-error">' + ICON.alert + esc(taskError) + '</p>' : '')

    + '<div class="ym-form-actions">'
    + '<button type="button" class="ym-primary" data-action="task-save">' + (taskDraftIsNew ? 'حفظ المهمة' : 'حفظ التعديلات') + '</button>'
    + '<button type="button" class="ym-secondary" data-action="task-cancel">إلغاء</button>'
    + '</div>'
    + (taskDraftIsNew ? '' : '<button type="button" class="ym-danger" data-action="task-delete">' + (taskConfirmDelete ? 'متأكد؟ دوس تاني للمسح' : 'امسح المهمة') + '</button>')
    + '</div>';
}

function mainHTML() {
  return headerHTML()
    + updateHTML()
    + installHTML()
    + warningHTML()
    + heroHTML()
    + statsHTML()
    + tasksViewHTML()
    + '<p class="ym-foot">محفوظ على الموبايل ده بس، من غير حساب ولا نت. لو غيّرت الموبايل، ابدأ من جديد.</p>';
}

/* ---------- الرسم ---------- */

const app = document.getElementById('app');

function render() {
  app.innerHTML = '<div class="ym">'
    + (toast ? '<div class="ym-toast" role="status">' + ICON.check + esc(toast) + '</div>' : '')
    + (taskDraft ? taskFormHTML() : mainHTML())
    + prayerSheetHTML()
    + '</div>';
}

function say(message) {
  toast = message;
  render();
  window.setTimeout(() => {
    if (toast !== message) return;
    toast = '';
    const node = document.querySelector('.ym-toast');
    if (node) node.remove();
  }, 2400);
}

/* ---------- فورم المهمة ---------- */

function openTaskForm(task, isNew) {
  taskDraft = task;
  taskDraftIsNew = isNew;
  taskError = '';
  taskConfirmDelete = false;
  render();
  window.setTimeout(() => {
    const node = document.getElementById('ym-form');
    if (node) node.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const input = document.getElementById('ym-task-name');
    if (input && isNew) input.focus();
  }, 60);
}

function closeTaskForm() {
  taskDraft = null;
  taskError = '';
  taskConfirmDelete = false;
  render();
}

function saveTaskDraft() {
  if (!taskDraft) return;
  const name = taskDraft.name.trim();
  if (!name) {
    taskError = 'اكتب اسم المهمة الأول';
    render();
    return;
  }
  if (!taskDraft.days.length) {
    taskError = 'اختار يوم واحد على الأقل';
    render();
    return;
  }
  const rawLink = String(taskDraft.link || '').trim();
  const link = cleanLink(rawLink);
  if (rawLink && !link) {
    taskError = 'اللينك مش مظبوط. انسخه من المتصفح كامل، لازم يبدأ بـ https://';
    render();
    return;
  }
  const record = {
    id: taskDraft.id,
    name: name,
    days: taskDraft.days.slice().sort(),
    created: taskDraft.created || today(),
    link: link
  };
  if (taskDraftIsNew) {
    record.id = 't-' + Date.now().toString(36);
    tasks = tasks.concat([record]);
  } else {
    tasks = tasks.map((task) => (task.id === record.id ? record : task));
  }
  writeStore(TASKS_KEY, tasks);
  const message = taskDraftIsNew ? 'المهمة اتضافت' : 'التعديلات اتحفظت';
  taskDraft = null;
  taskError = '';
  taskConfirmDelete = false;
  say(message);
}

function deleteTaskDraft() {
  if (!taskDraft) return;
  if (!taskConfirmDelete) {
    taskConfirmDelete = true;
    render();
    return;
  }
  const id = taskDraft.id;
  tasks = tasks.filter((task) => task.id !== id);
  writeStore(TASKS_KEY, tasks);
  const nextLog = {};
  Object.keys(log).forEach((date) => {
    const day = Object.assign({}, log[date]);
    delete day[id];
    if (Object.keys(day).length) nextLog[date] = day;
  });
  log = nextLog;
  writeStore(LOG_KEY, log);
  taskDraft = null;
  taskConfirmDelete = false;
  say('المهمة اتمسحت');
}

function toggleTaskMark(id, value) {
  const iso = today();
  const current = markOf(id, iso);
  setMark(id, iso, current === value ? '' : value);
  render();
}

/* ---------- التثبيت ---------- */

async function installApp() {
  if (!installEvent) return;
  installEvent.prompt();
  try {
    await installEvent.userChoice;
  } catch (problem) {
    /* المستخدم قفل النافذة */
  }
  installEvent = null;
  render();
}

/* ---------- الأحداث ---------- */

document.addEventListener('click', (event) => {
  const target = event.target.closest ? event.target.closest('[data-action]') : null;
  if (!target) return;
  const action = target.dataset.action;
  const value = target.dataset.value;

  if (action === 'task-add') { openTaskForm(newTask(), true); return; }
  if (action === 'task-edit') {
    const found = tasks.filter((task) => task.id === target.dataset.id)[0];
    if (found) openTaskForm({ id: found.id, name: found.name, days: found.days.slice(), created: found.created, link: found.link }, false);
    return;
  }
  if (action === 'task-day') {
    if (!taskDraft) return;
    const day = Number(value);
    const has = taskDraft.days.indexOf(day) !== -1;
    taskDraft.days = has ? taskDraft.days.filter((item) => item !== day) : taskDraft.days.concat([day]).sort();
    taskError = '';
    render();
    return;
  }
  if (action === 'task-alldays') {
    if (!taskDraft) return;
    taskDraft.days = taskDraft.days.length === ALL_DAYS.length ? [] : ALL_DAYS.slice();
    taskError = '';
    render();
    return;
  }
  if (action === 'task-link-clear') {
    if (!taskDraft) return;
    taskDraft.link = '';
    taskError = '';
    render();
    window.setTimeout(() => {
      const input = document.getElementById('ym-task-link');
      if (input) input.focus();
    }, 40);
    return;
  }
  if (action === 'prayer-open') { prayerOpen = true; render(); return; }
  if (action === 'prayer-close') { prayerOpen = false; render(); return; }
  if (action === 'prayer-mark') { toggleTaskMark(target.dataset.id, value); return; }
  if (action === 'task-save') { saveTaskDraft(); return; }
  if (action === 'task-cancel') { closeTaskForm(); return; }
  if (action === 'task-delete') { deleteTaskDraft(); return; }
  if (action === 'task-mark') { toggleTaskMark(target.dataset.id, value); return; }
  if (action === 'install') { installApp(); return; }
  if (action === 'install-hide') {
    installDismissed = true;
    writeStore(INSTALL_KEY, true);
    render();
    return;
  }
  if (action === 'reload') { window.location.reload(); return; }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && prayerOpen) { prayerOpen = false; render(); }
});

document.addEventListener('input', (event) => {
  const field = event.target.dataset ? event.target.dataset.field : '';
  if (!taskDraft) return;
  if (field === 'task-name') { taskDraft.name = event.target.value; taskError = ''; return; }
  if (field === 'task-link') { taskDraft.link = event.target.value; taskError = ''; }
});

window.addEventListener('storage', (event) => {
  if (event.key === TASKS_KEY) { tasks = loadTasks(); render(); return; }
  if (event.key === LOG_KEY) { log = loadLog(); render(); }
});

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installEvent = event;
  render();
});

window.addEventListener('appinstalled', () => {
  installEvent = null;
  installDismissed = true;
  writeStore(INSTALL_KEY, true);
  say('التطبيق اتثبت');
});

/* ---------- البداية ---------- */

if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}

/* اليوم بيبدأ جديد بعد نص الليل */
window.setInterval(() => {
  const now = today();
  if (now === dayStamp) return;
  dayStamp = now;
  if (!taskDraft) render();
}, 30000);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const now = today();
  if (now === dayStamp) return;
  dayStamp = now;
  if (!taskDraft) render();
});

render();

if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    updateReady = true;
    render();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then((registration) => registration.update())
      .catch(() => {});
  });
}
