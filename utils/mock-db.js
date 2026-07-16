const STORAGE_KEY = 'tennis_web_demo_db';
const ACTION_POOL = ['准备动作', '发球动作', '正手接球', '反手接球'];
const PDF_EXPORT_MODE_DEFAULT = 'browser-downloads';
const PDF_EXPORT_MODES = new Set([PDF_EXPORT_MODE_DEFAULT, 'save-as-dialog']);
const ACTION_NAME_MAP = {
  action_1: '准备动作',
  action_2: '发球动作',
  action_3: '正手接球',
  action_4: '反手接球'
};
const ERROR_POOL = ['挥拍节奏偏慢', '击球点偏晚', '转体发力不足', '步法回位偏慢'];
const REPORT_INVALID_REASON_TYPES = new Set(['none', 'short_duration', 'aborted', 'user_feedback']);
const DEMO_ACCOUNTS = [
  {
    role: 'student',
    username: 'ace_stu',
    password: '123456',
    name: '林嘉禾'
  },
  {
    role: 'teacher',
    username: 'coach_lin',
    password: '123456',
    name: '林教练'
  }
];

function normalizeEndReason(value) {
  return String(value || '').trim() === 'aborted' ? 'aborted' : 'normal';
}

function normalizeInvalidReasonType(value) {
  const type = String(value || '').trim();
  return REPORT_INVALID_REASON_TYPES.has(type) ? type : 'none';
}

function reasonTextByType(type) {
  if (type === 'short_duration') return '时长过短，记录无效。';
  if (type === 'aborted') return '异常终止，记录无效。';
  return '';
}

function sanitizeReasonText(value) {
  return String(value || '').trim().slice(0, 50);
}

function deriveReportValidity(raw = {}) {
  const endReason = normalizeEndReason(raw.endReason);
  const durationSeconds = Number(raw.durationSeconds) || 0;
  const explicitType = normalizeInvalidReasonType(raw.invalidReasonType);
  const explicitReason = sanitizeReasonText(raw.invalidReasonText);

  if (explicitType === 'user_feedback') {
    return {
      isValid: false,
      endReason,
      invalidReasonType: 'user_feedback',
      invalidReasonText: explicitReason || '异常反馈，记录无效。'
    };
  }

  if (endReason === 'aborted') {
    return {
      isValid: false,
      endReason,
      invalidReasonType: 'aborted',
      invalidReasonText: explicitReason || reasonTextByType('aborted')
    };
  }

  if (durationSeconds < 300) {
    return {
      isValid: false,
      endReason,
      invalidReasonType: 'short_duration',
      invalidReasonText: reasonTextByType('short_duration')
    };
  }

  if (explicitType !== 'none' && explicitType !== 'short_duration' && explicitType !== 'aborted') {
    return {
      isValid: false,
      endReason,
      invalidReasonType: explicitType,
      invalidReasonText: explicitReason || reasonTextByType(explicitType)
    };
  }

  if (raw.isValid === false && explicitType !== 'none') {
    return {
      isValid: false,
      endReason,
      invalidReasonType: explicitType,
      invalidReasonText: explicitReason || reasonTextByType(explicitType)
    };
  }

  return {
    isValid: true,
    endReason,
    invalidReasonType: 'none',
    invalidReasonText: ''
  };
}

function randomBetween(min, max) {
  return Math.round(Math.random() * (max - min) + min);
}

function normalizeUsername(value) {
  return String(value || '').trim().toLowerCase();
}

function pick(list) {
  return list[randomBetween(0, list.length - 1)];
}

function normalizeActionName(name) {
  const normalized = String(name || '').trim();
  return ACTION_NAME_MAP[normalized] || normalized;
}

function toNumberOrNull(value) {
  if (value === '' || value == null) {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function parseHourStamp(value, isUpperBound = false) {
  const input = String(value || '').trim();
  if (!input) {
    return null;
  }
  const match = input.match(/^(\d{4})-(\d{2})-(\d{2})-(\d{2})$/);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const date = new Date(year, month - 1, day, hour, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour
  ) {
    return null;
  }
  const timestamp = date.getTime();
  if (!Number.isFinite(timestamp)) {
    return null;
  }
  if (!isUpperBound) {
    return timestamp;
  }
  return timestamp + 60 * 60 * 1000 - 1;
}

function containsIgnoreCase(source, query) {
  const text = String(source || '').trim().toLowerCase();
  const pattern = String(query || '').trim().toLowerCase();
  if (!pattern) {
    return true;
  }
  return text.includes(pattern);
}

function normalizeReportFilters(raw = {}) {
  return {
    createdAtFromMs: parseHourStamp(raw.createdAtFrom, false),
    createdAtToMs: parseHourStamp(raw.createdAtTo, true),
    scoreMin: toNumberOrNull(raw.scoreMin),
    scoreMax: toNumberOrNull(raw.scoreMax),
    durationMinSeconds: toNumberOrNull(raw.durationMinMinutes) == null ? null : toNumberOrNull(raw.durationMinMinutes) * 60,
    durationMaxSeconds: toNumberOrNull(raw.durationMaxMinutes) == null ? null : toNumberOrNull(raw.durationMaxMinutes) * 60,
    totalHitsMin: toNumberOrNull(raw.totalHitsMin),
    totalHitsMax: toNumberOrNull(raw.totalHitsMax)
  };
}

function filterReportsByFilters(reports, rawFilters = {}) {
  const filters = normalizeReportFilters(rawFilters);
  return reports.filter((report) => {
    const createdAtMs = new Date(report.createdAt).getTime();
    if (filters.createdAtFromMs != null && (!Number.isFinite(createdAtMs) || createdAtMs < filters.createdAtFromMs)) {
      return false;
    }
    if (filters.createdAtToMs != null && (!Number.isFinite(createdAtMs) || createdAtMs > filters.createdAtToMs)) {
      return false;
    }

    const score = Number(report.totalScore);
    if (filters.scoreMin != null && score < filters.scoreMin) {
      return false;
    }
    if (filters.scoreMax != null && score > filters.scoreMax) {
      return false;
    }

    const durationSeconds = Number(report.durationSeconds);
    if (filters.durationMinSeconds != null && durationSeconds < filters.durationMinSeconds) {
      return false;
    }
    if (filters.durationMaxSeconds != null && durationSeconds > filters.durationMaxSeconds) {
      return false;
    }

    const totalHits = Number(report.totalHits);
    if (filters.totalHitsMin != null && totalHits < filters.totalHitsMin) {
      return false;
    }
    if (filters.totalHitsMax != null && totalHits > filters.totalHitsMax) {
      return false;
    }

    return true;
  });
}

function filterStudentsByFilters(students, rawFilters = {}) {
  const className = String(rawFilters.className || '').trim();
  const studentName = String(rawFilters.studentName || '').trim();
  const phone = String(rawFilters.phone || '').trim();

  return students.filter((student) => {
    if (className && !containsIgnoreCase(student.className, className)) {
      return false;
    }
    if (studentName && !containsIgnoreCase(student.name, studentName)) {
      return false;
    }
    if (phone && !containsIgnoreCase(student.phone, phone)) {
      return false;
    }
    return true;
  });
}

function uid(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

function iso(date) {
  return new Date(date).toISOString();
}

function makeTrend(base, offset = 4, points = 6) {
  return Array.from({ length: points }, (_, index) => ({
    label: `${index + 1}`,
    value: Math.max(65, base + randomBetween(-offset, offset))
  }));
}

function deriveTrendStepMinutes(durationSeconds) {
  const durationMinutes = Math.max(0, Math.ceil((Number(durationSeconds) || 0) / 60));
  return Math.max(1, Math.ceil(durationMinutes / 60));
}

function deriveTrendPointCount(durationSeconds, stepMinutes) {
  const durationMinutes = Math.max(0, Math.ceil((Number(durationSeconds) || 0) / 60));
  const step = Math.max(1, Number(stepMinutes) || 1);
  return Math.max(1, Math.ceil(durationMinutes / step));
}

function makeFlatTrend(value, points = 8) {
  const numeric = Number.isFinite(value) ? value : 0;
  return Array.from({ length: points }, (_, index) => ({
    label: `${index + 1}`,
    value: numeric
  }));
}

const TRAINING_DURATION_UNITS = [
  { label: 'YEAR', seconds: 365 * 24 * 60 * 60 },
  { label: 'MON', seconds: 30 * 24 * 60 * 60 },
  { label: 'DAY', seconds: 24 * 60 * 60 },
  { label: 'H', seconds: 60 * 60 },
  { label: 'MIN', seconds: 60 }
];

function formatTrainingDurationLabel(seconds) {
  const totalSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
  if (totalSeconds <= 0) {
    return '0 MIN';
  }
  if (totalSeconds < 60) {
    return '1 MIN';
  }
  for (let i = 0; i < TRAINING_DURATION_UNITS.length; i += 1) {
    const major = TRAINING_DURATION_UNITS[i];
    const majorValue = Math.floor(totalSeconds / major.seconds);
    if (majorValue <= 0) {
      continue;
    }

    const minor = TRAINING_DURATION_UNITS[i + 1];
    if (!minor) {
      return `${majorValue} ${major.label}`;
    }

    const remainder = totalSeconds - majorValue * major.seconds;
    const minorValue = Math.floor(remainder / minor.seconds);
    return `${majorValue} ${major.label} ${minorValue} ${minor.label}`;
  }
  return '0 MIN';
}

function normalizeTrendArray(input, fallbackValue = 0, points = 8) {
  if (Array.isArray(input) && input.length) {
    return input.map((item, index) => {
      const label = item && typeof item === 'object' && item.label != null ? String(item.label) : `${index + 1}`;
      const valueRaw = item && typeof item === 'object' ? item.value : null;
      const value = Number.isFinite(valueRaw) ? valueRaw : (Number.isFinite(fallbackValue) ? fallbackValue : 0);
      return { label, value };
    });
  }
  return makeFlatTrend(fallbackValue, points);
}

function makeReport({
  id,
  sessionId,
  studentId,
  startedAt = createdAt,
  createdAt,
  totalScore,
  durationSeconds,
  endReason = 'normal',
  invalidReasonType = 'none',
  invalidReasonText = '',
  teacherComment = null
}) {
  const actions = ACTION_POOL.map((action, index) => {
    const count = randomBetween(8, 24);
    const avgScore = Math.min(98, totalScore + randomBetween(-8, 6) - index);
    return {
      name: action,
      count,
      avgScore,
      bestScore: Math.min(100, avgScore + randomBetween(3, 7)),
      lowScore: Math.max(60, avgScore - randomBetween(4, 10))
    };
  });

  const errors = ERROR_POOL.map((label) => ({
    label,
    count: randomBetween(1, 9),
    advice: `${label}，建议保持更稳定的重心切换与提前引拍。`
  }));

  const validity = deriveReportValidity({
    durationSeconds,
    endReason,
    invalidReasonType,
    invalidReasonText
  });
  const stepMinutes = deriveTrendStepMinutes(durationSeconds);
  const pointCount = deriveTrendPointCount(durationSeconds, stepMinutes);

  return {
    id,
    sessionId,
    studentId,
    startedAt,
    createdAt,
    durationSeconds,
    totalScore,
    totalHits: actions.reduce((sum, item) => sum + item.count, 0),
    actions,
    errors,
    environmentTrend: makeTrend(26, 2, pointCount),
    pressureTrend: makeTrend(1009, 4, pointCount),
    lightTrend: makeTrend(520, 120, pointCount),
    environment: {
      temperature: randomBetween(23, 29),
      humidity: randomBetween(51, 68),
      pressure: randomBetween(1004, 1015),
      light: randomBetween(320, 780),
      airQuality: pick(['良好', '舒适', '适宜训练'])
    },
    aiAdvice:
      '整体挥拍节奏较稳定，但高分动作集中在前半段。后续训练建议把注意力放在引拍完整度、击球前脚步调整与收拍稳定性上。',
    teacherComment,
    isValid: validity.isValid,
    endReason: validity.endReason,
    invalidReasonType: validity.invalidReasonType,
    invalidReasonText: validity.invalidReasonText
  };
}

function defaultDb() {
  const teacherId = 2001;
  const studentId = 1001;
  const studentPendingId = 1002;
  const classId = 'class_sunrise';

  return {
    users: [
      {
        id: studentId,
        username: 'ace_stu',
        password: '123456',
        name: '林嘉禾',
        role: 'student',
        phone: '13800000000',
        pdfExportMode: PDF_EXPORT_MODE_DEFAULT,
        avatarUrl: '',
        headline: '右手持拍，当前专注于基础稳定性训练',
        bio: '偏重正手与启动脚步训练，希望提高比赛中的连续得分能力。',
        classId,
        createdAt: iso('2026-04-10T09:00:00')
      },
      {
        id: studentPendingId,
        username: 'swing_girl',
        password: '123456',
        name: '周雨桐',
        role: 'student',
        phone: '13800000002',
        pdfExportMode: PDF_EXPORT_MODE_DEFAULT,
        avatarUrl: '',
        headline: '刚完成传感器绑定，等待班级审核',
        bio: '偏重发球与转体发力训练。',
        classId: null,
        createdAt: iso('2026-04-19T14:00:00')
      },
      {
        id: teacherId,
        username: 'coach_lin',
        password: '123456',
        name: '林教练',
        role: 'teacher',
        phone: '13800000001',
        pdfExportMode: PDF_EXPORT_MODE_DEFAULT,
        avatarUrl: '',
        headline: '国家二级运动员，负责竞赛项目训练演示',
        bio: '当前重点跟踪学生的动作稳定性、训练频率和节奏控制。',
        createdAt: iso('2026-04-05T11:00:00')
      }
    ],
    classes: [
      {
        id: classId,
        name: '晨光训练一班',
        teacherId,
        inviteCode: 'ACE-2026-01',
        createdAt: iso('2026-04-08T08:30:00'),
        summary: '竞赛展示班级，重点跟踪训练频次与单次动作质量。 '
      }
    ],
    applications: [
      {
        id: 'apply_demo_1',
        classId,
        studentId: studentPendingId,
        status: 'pending',
        createdAt: iso('2026-04-24T18:10:00'),
        updatedAt: iso('2026-04-24T18:10:00')
      }
    ],
    reports: [
      makeReport({
        id: 'report_1001',
        sessionId: 'session_1001',
        studentId,
        startedAt: iso('2026-04-21T18:32:14'),
        createdAt: iso('2026-04-21T19:20:00'),
        totalScore: 89,
        durationSeconds: 48 * 60,
        teacherComment: {
          teacherId,
          teacherName: '林教练',
          updatedAt: iso('2026-04-22T09:20:00'),
          text: '本次训练节奏很好，正手动作已经具备连续性。下次继续加强转体提前量，并在收拍阶段保持肩线稳定。'
        }
      }),
      makeReport({
        id: 'report_1002',
        sessionId: 'session_1002',
        studentId,
        startedAt: iso('2026-04-23T19:18:33'),
        createdAt: iso('2026-04-23T20:00:00'),
        totalScore: 84,
        durationSeconds: 42 * 60
      }),
      makeReport({
        id: 'report_1003',
        sessionId: 'session_1003',
        studentId: studentPendingId,
        startedAt: iso('2026-04-25T17:10:21'),
        createdAt: iso('2026-04-25T17:45:00'),
        totalScore: 81,
        durationSeconds: 35 * 60
      })
    ],
    sessions: [],
    reportSeed: 1004
  };
}

function normalizeDb(db) {
  if (!db || typeof db !== 'object') {
    return defaultDb();
  }

  if (!Array.isArray(db.users)) {
    db.users = [];
  }
  if (!Array.isArray(db.classes)) {
    db.classes = [];
  }
  if (!Array.isArray(db.applications)) {
    db.applications = [];
  }
  if (!Array.isArray(db.reports)) {
    db.reports = [];
  }

  for (const report of db.reports) {
    if (!report || typeof report !== 'object') {
      continue;
    }

    if (!Array.isArray(report.actions)) {
      report.actions = [];
    }
    report.actions = report.actions.map((item) => {
      if (!item || typeof item !== 'object') {
        return item;
      }
      return {
        ...item,
        name: normalizeActionName(item.name)
      };
    });
    if (!Array.isArray(report.errors)) {
      report.errors = [];
    }

    if (!report.environment || typeof report.environment !== 'object') {
      report.environment = {};
    }

    // Trends: backfill with stable, non-random sequences based on summary fields.
    report.environmentTrend = normalizeTrendArray(report.environmentTrend, report.environment.temperature, 8);
    report.pressureTrend = normalizeTrendArray(report.pressureTrend, report.environment.pressure, 8);
    report.lightTrend = normalizeTrendArray(report.lightTrend, report.environment.light, 8);

    if (report.environment.temperature == null) {
      const avg = report.environmentTrend.reduce((sum, item) => sum + (Number(item.value) || 0), 0) / (report.environmentTrend.length || 1);
      report.environment.temperature = Math.round(avg) || 0;
    }
    if (report.environment.humidity == null) {
      report.environment.humidity = 0;
    }
    if (report.environment.pressure == null) {
      const avg = report.pressureTrend.reduce((sum, item) => sum + (Number(item.value) || 0), 0) / (report.pressureTrend.length || 1);
      report.environment.pressure = Math.round(avg) || 0;
    }
    if (report.environment.light == null) {
      const avg = report.lightTrend.reduce((sum, item) => sum + (Number(item.value) || 0), 0) / (report.lightTrend.length || 1);
      report.environment.light = Math.round(avg) || 0;
    }
    if (report.environment.airQuality == null) {
      report.environment.airQuality = '';
    }

    if (typeof report.totalHits !== 'number' || Number.isNaN(report.totalHits)) {
      report.totalHits = report.actions.reduce((sum, item) => sum + (Number(item?.count) || 0), 0);
    }

    if (!report.startedAt) {
      const createdMs = new Date(report.createdAt).getTime();
      const durationMs = Math.max(0, Math.floor(Number(report.durationSeconds) || 0) * 1000);
      if (Number.isFinite(createdMs)) {
        report.startedAt = new Date(createdMs - durationMs).toISOString();
      } else {
        report.startedAt = report.createdAt || new Date().toISOString();
      }
    }

    const validity = deriveReportValidity({
      durationSeconds: report.durationSeconds,
      endReason: report.endReason,
      invalidReasonType: report.invalidReasonType,
      invalidReasonText: report.invalidReasonText,
      isValid: report.isValid
    });
    report.isValid = validity.isValid;
    report.endReason = validity.endReason;
    report.invalidReasonType = validity.invalidReasonType;
    report.invalidReasonText = validity.invalidReasonText;
  }

  for (const user of db.users) {
    if (!user || typeof user !== 'object') {
      continue;
    }
    if (user.phone == null) {
      user.phone = '';
    }
    if (!PDF_EXPORT_MODES.has(user.pdfExportMode)) {
      user.pdfExportMode = PDF_EXPORT_MODE_DEFAULT;
    }
    if (user.avatarUrl == null) {
      user.avatarUrl = '';
    }
  }

  // `sessions` holds both sport sessions and auth sessions. Older localStorage data may miss it.
  if (!Array.isArray(db.sessions)) {
    db.sessions = [];
  }
  for (const session of db.sessions) {
    if (!session || typeof session !== 'object') {
      continue;
    }
    if (!session.kind) {
      // Backward-compatible migration: sport sessions historically had studentId/startedAt.
      if ('studentId' in session || 'startedAt' in session) {
        session.kind = 'sport';
      } else if ('userId' in session || 'roleAtLogin' in session) {
        session.kind = 'auth';
      }
    }
  }

  if (typeof db.reportSeed !== 'number' || Number.isNaN(db.reportSeed)) {
    db.reportSeed = defaultDb().reportSeed;
  }

  return db;
}

function readDb() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const fresh = normalizeDb(defaultDb());
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    return fresh;
  }
  try {
    return normalizeDb(JSON.parse(raw));
  } catch (error) {
    const fresh = normalizeDb(defaultDb());
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    return fresh;
  }
}

function writeDb(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  return db;
}

function delay(value, timeout = 260) {
  return new Promise((resolve) => {
    window.setTimeout(() => resolve(value), timeout);
  });
}

function sanitizeUser(user, db) {
  if (!user) {
    return null;
  }

  const currentClass = user.classId ? db.classes.find((item) => item.id === user.classId) : null;
  const pendingApplication = db.applications
    .filter((item) => item.studentId === user.id)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))[0];

  let classStatus = 'none';
  if (currentClass) {
    classStatus = 'approved';
  } else if (pendingApplication?.status === 'pending') {
    classStatus = 'pending';
  } else if (pendingApplication?.status === 'rejected') {
    classStatus = 'rejected';
  }

  return {
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    phone: user.phone || '',
    pdfExportMode: PDF_EXPORT_MODES.has(user.pdfExportMode)
      ? user.pdfExportMode
      : PDF_EXPORT_MODE_DEFAULT,
    avatarUrl: user.avatarUrl || '',
    headline: user.headline,
    bio: user.bio,
    createdAt: user.createdAt,
    classId: user.classId || null,
    classStatus,
    className: currentClass?.name || null
  };
}

function teacherClassIds(db, teacherId) {
  return db.classes.filter((item) => item.teacherId === teacherId).map((item) => item.id);
}

function teacherCanAccessStudent(db, teacherId, studentId) {
  const student = db.users.find((item) => item.id === studentId && item.role === 'student');
  if (!student?.classId) {
    return false;
  }
  return teacherClassIds(db, teacherId).includes(student.classId);
}

function buildDeviceStatus() {
  return [
    { nodeId: 1, name: '右腕', battery: randomBetween(74, 96), online: false, signal: randomBetween(6, 22) },
    { nodeId: 2, name: '左腕', battery: randomBetween(70, 95), online: false, signal: randomBetween(4, 20) },
    { nodeId: 3, name: '右脚踝', battery: randomBetween(68, 92), online: false, signal: randomBetween(5, 21) },
    { nodeId: 4, name: '左脚踝', battery: randomBetween(69, 93), online: false, signal: randomBetween(3, 18) }
  ];
}

export function getDemoAccounts() {
  return DEMO_ACCOUNTS;
}

export async function login(payload) {
  const db = readDb();
  const normalizedUsername = normalizeUsername(payload?.username);
  const user = db.users.find(
    (item) =>
      normalizeUsername(item.username) === normalizedUsername &&
      item.password === payload.password &&
      item.role === payload.role
  );
  if (!user) {
    throw new Error('账号、密码或身份不匹配，请确认后再试。');
  }

  const sessionId = uid('login');
  const now = new Date().toISOString();
  db.sessions.unshift({
    id: sessionId,
    kind: 'auth',
    userId: user.id,
    roleAtLogin: payload.role,
    loginAt: now,
    lastActiveAt: now,
    logoutAt: null,
    onlineSeconds: 0
  });
  writeDb(db);

  return delay({
    token: `mock-token-${user.id}-${Date.now()}`,
    sessionId,
    user: sanitizeUser(user, db)
  });
}

export async function register(payload) {
  const db = readDb();
  const role = payload?.role;
  if (role !== 'student' && role !== 'teacher') {
    throw new Error('身份类型不正确，请选择学生或教师。');
  }

  const username = String(payload?.username || '').trim();
  if (!username) {
    throw new Error('用户名不能为空。');
  }
  const password = String(payload?.password || '').trim();
  if (!password) {
    throw new Error('密码不能为空。');
  }

  const normalizedUsername = normalizeUsername(payload?.username);
  const exists = db.users.some((item) => normalizeUsername(item.username) === normalizedUsername);
  if (exists) {
    throw new Error('用户名已存在，请更换后再试。');
  }

  const MAX_USER_ID_ATTEMPTS = 2000;
  let userId = null;
  for (let attempt = 0; attempt < MAX_USER_ID_ATTEMPTS; attempt += 1) {
    const candidate = randomBetween(3000, 99999);
    if (!db.users.some((item) => item.id === candidate)) {
      userId = candidate;
      break;
    }
  }
  if (userId == null) {
    throw new Error('账号创建失败，请稍后重试。');
  }

  const user = {
    id: userId,
    username: normalizedUsername,
    password,
    name: payload.name,
    role,
    phone: payload.phone || '',
    pdfExportMode: PDF_EXPORT_MODE_DEFAULT,
    avatarUrl: payload.avatarUrl || '',
    headline: role === 'teacher' ? '新建教师账号' : '新建学生账号',
    bio: role === 'teacher' ? '可创建班级并进行报告点评。' : '可独立训练并申请加入教师班级。',
    classId: null,
    createdAt: new Date().toISOString()
  };

  db.users.unshift(user);
  const sessionId = uid('login');
  const now = new Date().toISOString();
  db.sessions.unshift({
    id: sessionId,
    kind: 'auth',
    userId: user.id,
    roleAtLogin: user.role,
    loginAt: now,
    lastActiveAt: now,
    logoutAt: null,
    onlineSeconds: 0
  });
  writeDb(db);

  return delay({
    token: `mock-token-${user.id}-${Date.now()}`,
    sessionId,
    user: sanitizeUser(user, db)
  });
}

export async function heartbeat(sessionId) {
  const db = readDb();
  const session = db.sessions.find(
    (item) => item.kind === 'auth' && item.id === sessionId && !item.logoutAt
  );
  if (session) {
    session.lastActiveAt = new Date().toISOString();
    writeDb(db);
  }
  return delay({ success: true }, 80);
}

export async function logout(payload = {}) {
  const db = readDb();
  if (payload?.sessionId) {
    let session = null;
    if (payload?.userId != null) {
      session = db.sessions.find(
        (item) => item.kind === 'auth' && item.id === payload.sessionId && item.userId === payload.userId
      );
    } else {
      // Backward compatibility: sessionId-only logout.
      session = db.sessions.find((item) => item.kind === 'auth' && item.id === payload.sessionId);
    }
    if (session && !session.logoutAt) {
      const now = new Date().toISOString();
      session.logoutAt = now;
      session.lastActiveAt = session.lastActiveAt || now;
      const endAt = session.logoutAt || session.lastActiveAt || session.loginAt;
      session.onlineSeconds = Math.max(
        0,
        Math.floor((new Date(endAt) - new Date(session.loginAt)) / 1000)
      );
      writeDb(db);
    }
  }
  return delay({ success: true }, 120);
}

export async function updateUserProfile(userId, payload = {}) {
  const db = readDb();
  const user = db.users.find((item) => item.id === userId);
  if (!user) {
    throw new Error('用户不存在。');
  }

  if ('phone' in payload) {
    user.phone = payload.phone ?? '';
  }
  if ('pdfExportMode' in payload) {
    const nextMode = String(payload.pdfExportMode || '').trim();
    if (!PDF_EXPORT_MODES.has(nextMode)) {
      throw new Error('报告导出位置配置无效。');
    }
    user.pdfExportMode = nextMode;
  }
  if ('avatarUrl' in payload) {
    user.avatarUrl = payload.avatarUrl ?? '';
  }

  writeDb(db);
  return delay(sanitizeUser(user, db), 120);
}

export async function changeUserPassword(userId, oldPassword, newPassword) {
  const db = readDb();
  const user = db.users.find((item) => item.id === userId);
  if (!user) {
    throw new Error('用户不存在。');
  }
  if (user.password !== oldPassword) {
    throw new Error('旧密码不正确。');
  }
  user.password = newPassword;
  writeDb(db);
  return delay({ success: true }, 120);
}

export async function getLatestUserSession(userId) {
  const db = readDb();
  const sessions = db.sessions
    .filter((item) => item.kind === 'auth' && item.userId === userId)
    .slice()
    .sort((a, b) => new Date(b.loginAt) - new Date(a.loginAt));
  const latest = sessions[0];
  if (!latest) {
    return delay(null, 80);
  }

  const endAt = latest.logoutAt || latest.lastActiveAt || new Date().toISOString();
  const onlineSeconds = latest.logoutAt
    ? Math.max(0, Number(latest.onlineSeconds) || 0)
    : Math.max(0, Math.floor((new Date(endAt) - new Date(latest.loginAt)) / 1000));

  return delay(
    {
      lastLoginAt: latest.loginAt,
      onlineSeconds
    },
    80
  );
}

export async function getUserInfo(userId) {
  const db = readDb();
  const user = db.users.find((item) => item.id === userId);
  return delay(sanitizeUser(user, db));
}

export async function getDeviceStatus() {
  const actualOnline = readDb().sessions.some(
    (item) => item.kind === 'sport' && item.status === 'running'
  );
  return delay({
    devices: buildDeviceStatus().map((item) => ({
      ...item,
      actualOnline,
      online: false,
      signal: actualOnline ? randomBetween(74, 92) : randomBetween(3, 22)
    }))
  }, 180);
}

export async function getStudentDashboard(userId) {
  const db = readDb();
  const reports = db.reports
    .filter((item) => item.studentId === userId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const latestReport = reports[0] || null;
  const recentReports = reports.slice(0, 5);
  const validReports = reports.filter((item) => item.isValid !== false);
  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth();
  const todayDate = now.getDate();
  const todayReports = reports.filter((item) => {
    const created = new Date(item.createdAt);
    if (Number.isNaN(created.getTime())) return false;
    return (
      created.getFullYear() === todayYear &&
      created.getMonth() === todayMonth &&
      created.getDate() === todayDate
    );
  });
  const totalDuration = validReports.reduce((sum, item) => sum + item.durationSeconds, 0);
  const avgScore = validReports.length
    ? Math.round(validReports.reduce((sum, item) => sum + item.totalScore, 0) / validReports.length)
    : 0;

  return delay({
    latestReport,
    recentReports,
    stats: [
      { label: '累计训练', value: formatTrainingDurationLabel(totalDuration), hint: '近阶段总时长' },
      { label: '平均得分', value: `${avgScore} 分`, hint: '按有效报告计算' },
      { label: '今日记录', value: `${todayReports.length} 次`, hint: '含已生成报告的训练' },
      { label: '班级状态', value: sanitizeUser(db.users.find((item) => item.id === userId), db).classStatus === 'approved' ? '已入班' : '独立训练', hint: '不影响运动功能' }
    ]
  });
}

export async function getTeacherDashboard(userId) {
  const db = readDb();
  const classIds = teacherClassIds(db, userId);
  const students = db.users.filter((item) => item.role === 'student' && classIds.includes(item.classId));
  const reports = db.reports.filter((item) => students.some((student) => student.id === item.studentId));
  const validReports = reports.filter((item) => item.isValid !== false);
  const pendingApplications = db.applications.filter(
    (item) => classIds.includes(item.classId) && item.status === 'pending'
  );

  return delay({
    stats: [
      { label: '管理班级', value: `${classIds.length} 个`, hint: '当前有效班级数' },
      { label: '学生数量', value: `${students.length} 人`, hint: '已审核通过学生' },
      { label: '待审核申请', value: `${pendingApplications.length} 条`, hint: '邀请码申请记录' },
      { label: '近期报告', value: `${validReports.length} 份`, hint: '班内有效报告' }
    ],
    pendingApplications: pendingApplications.map((item) => {
      const student = db.users.find((user) => user.id === item.studentId);
      const classItem = db.classes.find((classInfo) => classInfo.id === item.classId);
      return {
        ...item,
        studentName: student?.name,
        className: classItem?.name
      };
    }),
    recentReports: validReports
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5)
      .map((item) => ({
        ...item,
        studentName: db.users.find((user) => user.id === item.studentId)?.name
      }))
  });
}

export async function applyToClass(studentId, inviteCode) {
  const db = readDb();
  const student = db.users.find((item) => item.id === studentId && item.role === 'student');
  const classItem = db.classes.find((item) => item.inviteCode.toUpperCase() === inviteCode.trim().toUpperCase());

  if (!student) {
    throw new Error('当前账号不是学生，不能申请加入班级。');
  }
  if (!classItem) {
    throw new Error('邀请码不存在或已失效。');
  }
  if (student.classId) {
    throw new Error('当前学生已加入有效班级，如需调整需先解除原班级关系。');
  }

  const duplicate = db.applications.find(
    (item) => item.studentId === studentId && item.classId === classItem.id && item.status === 'pending'
  );
  if (duplicate) {
    throw new Error('你已经提交过该班级的申请，请等待教师审核。');
  }

  db.applications.unshift({
    id: uid('apply'),
    classId: classItem.id,
    studentId,
    status: 'pending',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  });

  writeDb(db);
  return delay({ success: true, className: classItem.name });
}

export async function getMyClass(studentId) {
  const db = readDb();
  const student = db.users.find((item) => item.id === studentId);
  const classItem = db.classes.find((item) => item.id === student?.classId);
  return delay(classItem || null);
}

export async function getMyApplications(studentId) {
  const db = readDb();
  const applications = db.applications
    .filter((item) => item.studentId === studentId)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .map((item) => {
      const classItem = db.classes.find((classInfo) => classInfo.id === item.classId);
      const teacher = classItem ? db.users.find((user) => user.id === classItem.teacherId) : null;
      const classStudentCount = classItem
        ? db.users.filter((user) => user.role === 'student' && user.classId === classItem.id).length
        : 0;
      return {
        ...item,
        className: classItem?.name,
        inviteCode: classItem?.inviteCode,
        teacherName: teacher?.name || '',
        classStudentCount
      };
    });
  return delay(applications);
}

export async function getTeacherClasses(teacherId) {
  const db = readDb();
  return delay(
    db.classes
      .filter((item) => item.teacherId === teacherId)
      .map((item) => ({
        ...item,
        studentCount: db.users.filter((user) => user.classId === item.id).length,
        pendingCount: db.applications.filter((apply) => apply.classId === item.id && apply.status === 'pending')
          .length
      }))
  );
}

export async function createTeacherClass(teacherId, payload) {
  const db = readDb();
  const item = {
    id: uid('class'),
    name: payload.name,
    teacherId,
    inviteCode: `${payload.name.replace(/\s+/g, '').slice(0, 4).toUpperCase() || 'ACE'}-${randomBetween(1000, 9999)}`,
    summary: payload.summary || '新建训练班级',
    createdAt: new Date().toISOString()
  };
  db.classes.unshift(item);
  writeDb(db);
  return delay(item);
}

export async function getTeacherClassDetail(teacherId, classId) {
  const db = readDb();
  const classItem = db.classes.find((item) => item.id === classId && item.teacherId === teacherId);
  if (!classItem) {
    throw new Error('未找到该班级或无权限查看。');
  }

  const students = db.users
    .filter((item) => item.classId === classId)
    .map((item) => ({
      ...sanitizeUser(item, db),
      latestReport: db.reports
        .filter((report) => report.studentId === item.id)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0] || null
    }));

  return delay({
    ...classItem,
    students,
    pendingCount: db.applications.filter((item) => item.classId === classId && item.status === 'pending').length
  });
}

export async function getClassApplications(teacherId, classId) {
  const db = readDb();
  const classItem = db.classes.find((item) => item.id === classId && item.teacherId === teacherId);
  if (!classItem) {
    throw new Error('未找到该班级或无权限查看。');
  }

  return delay(
    db.applications
      .filter((item) => item.classId === classId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((item) => ({
        ...item,
        studentName: db.users.find((user) => user.id === item.studentId)?.name
      }))
  );
}

export async function reviewClassApplication(teacherId, classId, applicationId, status) {
  const db = readDb();
  const application = db.applications.find((item) => item.id === applicationId && item.classId === classId);
  const classItem = db.classes.find((item) => item.id === classId && item.teacherId === teacherId);
  if (!application || !classItem) {
    throw new Error('申请记录不存在或无权限操作。');
  }

  application.status = status;
  application.updatedAt = new Date().toISOString();

  if (status === 'approved') {
    const student = db.users.find((item) => item.id === application.studentId);
    if (student) {
      student.classId = classId;
    }
  }

  writeDb(db);
  return delay({ success: true });
}

export async function getTeacherStudents(teacherId, filters = {}) {
  const db = readDb();
  const students = db.users
    .filter((item) => item.role === 'student' && teacherCanAccessStudent(db, teacherId, item.id))
    .map((item) => ({
      ...sanitizeUser(item, db),
      reportCount: db.reports.filter((report) => report.studentId === item.id && report.isValid !== false).length
    }));

  return delay(filterStudentsByFilters(students, filters));
}

export async function getTeacherStudentDetail(teacherId, studentId, reportFilters = {}) {
  const db = readDb();
  if (!teacherCanAccessStudent(db, teacherId, studentId)) {
    throw new Error('该学生不在你的班级范围内。');
  }
  const student = db.users.find((item) => item.id === studentId);
  const reports = filterReportsByFilters(
    db.reports.filter((item) => item.studentId === studentId && item.isValid !== false),
    reportFilters
  );
  return delay({
    ...sanitizeUser(student, db),
    reports: reports
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(mapReportForListItem)
  });
}

export async function getReport(reportId, currentUser) {
  const db = readDb();
  const report = db.reports.find((item) => item.id === reportId);
  if (!report) {
    throw new Error('报告不存在。');
  }
  if (currentUser.role === 'student' && report.studentId !== currentUser.id) {
    throw new Error('你只能查看自己的报告。');
  }
  if (currentUser.role === 'teacher' && !teacherCanAccessStudent(db, currentUser.id, report.studentId)) {
    throw new Error('你无权查看该学生的报告。');
  }
  if (currentUser.role === 'teacher' && report.isValid === false) {
    throw new Error('报告不存在。');
  }

  const student = db.users.find((item) => item.id === report.studentId);
  return delay({
    ...mapReportForListItem(report),
    studentName: student?.name
  });
}

export async function getReportHistory(currentUser, filters = {}) {
  const db = readDb();
  if (currentUser.role === 'student') {
    return delay(
      filterReportsByFilters(
        db.reports.filter((item) => item.studentId === currentUser.id),
        filters
      )
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .map(mapReportForListItem)
    );
  }

  const allowedStudents = db.users.filter(
    (item) => item.role === 'student' && teacherCanAccessStudent(db, currentUser.id, item.id)
  );
  return delay(
    filterReportsByFilters(
      db.reports.filter((item) => allowedStudents.some((student) => student.id === item.studentId) && item.isValid !== false),
      filters
    )
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((item) => ({
        ...mapReportForListItem(item),
        studentName: allowedStudents.find((student) => student.id === item.studentId)?.name
      }))
  );
}

function mapReportForListItem(item) {
  const { health: _health, heartTrend: _heartTrend, oxygenTrend: _oxygenTrend, ...rest } = item;
  return {
    ...rest,
    startedAt: item.startedAt || item.createdAt || null,
    isValid: item.isValid !== false,
    endReason: normalizeEndReason(item.endReason),
    invalidReasonType: normalizeInvalidReasonType(item.invalidReasonType),
    invalidReasonText: sanitizeReasonText(item.invalidReasonText)
  };
}

export async function getReportComment(reportId, currentUser) {
  const report = await getReport(reportId, currentUser);
  return delay(report.teacherComment || null, 140);
}

export async function saveReportComment(reportId, teacherId, text) {
  const db = readDb();
  const report = db.reports.find((item) => item.id === reportId);
  if (!report || !teacherCanAccessStudent(db, teacherId, report.studentId)) {
    throw new Error('无权编辑该报告评语。');
  }
  if (report.isValid === false) {
    throw new Error('报告不存在。');
  }

  const teacher = db.users.find((item) => item.id === teacherId);
  report.teacherComment = {
    teacherId,
    teacherName: teacher?.name || '教师',
    updatedAt: new Date().toISOString(),
    text
  };

  writeDb(db);
  return delay(report.teacherComment);
}

export async function startSport(studentId) {
  const db = readDb();
  const active = db.sessions.find(
    (item) => item.kind === 'sport' && item.studentId === studentId && item.status === 'running'
  );
  if (active) {
    active.startedAt = new Date().toISOString();
    const elapsedSeconds = 0;
    writeDb(db);
    return delay({
      sessionId: active.id,
      startedAt: active.startedAt,
      elapsedSeconds
    });
  }

  const sessionId = uid('session');
  const startedAt = new Date().toISOString();
  db.sessions.unshift({
    id: sessionId,
    kind: 'sport',
    studentId,
    startedAt,
    status: 'running'
  });
  writeDb(db);
  return delay({ sessionId, startedAt, elapsedSeconds: 0 });
}

export async function getActiveSportSession(studentId) {
  const db = readDb();
  const active = db.sessions.find(
    (item) => item.kind === 'sport' && item.studentId === studentId && item.status === 'running'
  );
  if (!active) {
    return delay(null);
  }
  const startedAtMs = new Date(active.startedAt).getTime();
  if (!Number.isFinite(startedAtMs) || Date.now() - startedAtMs > 2 * 60 * 60 * 1000) {
    active.startedAt = new Date().toISOString();
    writeDb(db);
    return delay({
      sessionId: active.id,
      startedAt: active.startedAt,
      elapsedSeconds: 0
    });
  }
  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - new Date(active.startedAt).getTime()) / 1000));
  return delay({
    sessionId: active.id,
    startedAt: active.startedAt,
    elapsedSeconds
  });
}

export async function getRealtimeFrame() {
  const hasActiveSession = readDb().sessions.some(
    (item) => item.kind === 'sport' && item.status === 'running'
  );
  return delay(
    {
      environment: {
        temperature: randomBetween(24, 28),
        humidity: randomBetween(52, 65),
        pressure: randomBetween(1006, 1013),
        light: randomBetween(300, 860)
      },
      devices: buildDeviceStatus().map((item) => ({
        ...item,
        actualOnline: hasActiveSession,
        online: false,
        signal: hasActiveSession ? randomBetween(74, 92) : randomBetween(3, 22),
        accel: [randomBetween(2, 10), randomBetween(1, 9), randomBetween(3, 11)],
        gyro: [randomBetween(25, 88), randomBetween(20, 78), randomBetween(22, 82)],
        euler: [randomBetween(-20, 35), randomBetween(-15, 20), randomBetween(-18, 28)]
      }))
    },
    120
  );
}

export async function getRealtimeAction() {
  return delay(
    {
      action: pick(ACTION_POOL),
      score: randomBetween(76, 95),
      warning: pick(['节奏稳定', '提前引拍', '注意转髋', '脚步回位偏慢']),
      vibrationTag: pick(['轻提醒', '动作正常', '纠错提示'])
    },
    100
  );
}

export async function endSport(studentId, sessionId, payload = {}) {
  const db = readDb();
  const session = db.sessions.find(
    (item) => item.kind === 'sport' && item.id === sessionId && item.studentId === studentId
  );
  if (!session) {
    throw new Error('当前训练会话不存在，请重新开始运动。');
  }

  session.status = 'completed';
  session.endedAt = new Date().toISOString();
  const endReason = normalizeEndReason(payload.endReason);
  const abortReasonRaw = String(payload.abortReason || '').trim();
  const abortReason = sanitizeReasonText(payload.abortReason);
  if (abortReasonRaw.length > 50) {
    throw new Error('终止原因不能超过50字。');
  }
  if (endReason === 'aborted' && !abortReason) {
    throw new Error('请填写异常终止原因。');
  }

  const nextId = db.reportSeed;
  db.reportSeed += 1;
  const startedAtMs = Number.isFinite(new Date(session.startedAt).getTime()) ? new Date(session.startedAt).getTime() : Date.now();
  const endedAtMs = Number.isFinite(new Date(session.endedAt).getTime()) ? new Date(session.endedAt).getTime() : Date.now();
  const measuredDurationSeconds = Math.max(0, Math.round((endedAtMs - startedAtMs) / 1000));
  const fallbackDurationSeconds = randomBetween(26, 56) * 60;
  const durationSeconds = measuredDurationSeconds > 0 ? measuredDurationSeconds : fallbackDurationSeconds;

  const report = makeReport({
    id: `report_${nextId}`,
    sessionId,
    studentId,
    startedAt: session.startedAt,
    createdAt: session.endedAt,
    totalScore: randomBetween(80, 94),
    durationSeconds,
    endReason,
    invalidReasonType: endReason === 'aborted' ? 'aborted' : 'none',
    invalidReasonText: endReason === 'aborted' ? abortReason : ''
  });
  const stepMinutes = deriveTrendStepMinutes(report.durationSeconds);
  const pointCount = deriveTrendPointCount(report.durationSeconds, stepMinutes);
  report.environmentTrend = makeTrend(report.environment?.temperature ?? 26, 2, pointCount);
  report.pressureTrend = makeTrend(report.environment?.pressure ?? 1009, 4, pointCount);
  report.lightTrend = makeTrend(report.environment?.light ?? 520, 120, pointCount);
  db.reports.unshift(report);
  writeDb(db);

  return delay({
    msg: '分析中',
    reportId: report.id
  }, 500);
}

export async function submitReportInvalidFeedback(reportId, userId, reason) {
  const db = readDb();
  const report = db.reports.find((item) => item.id === reportId);
  if (!report) {
    throw new Error('报告不存在。');
  }
  const user = db.users.find((item) => item.id === userId);
  if (!user) {
    throw new Error('用户不存在。');
  }
  if (user.role === 'student' && report.studentId !== userId) {
    throw new Error('你只能反馈自己的报告。');
  }
  if (user.role === 'teacher' && !teacherCanAccessStudent(db, userId, report.studentId)) {
    throw new Error('你无权反馈该报告。');
  }

  const reasonRaw = String(reason || '').trim();
  const normalizedReason = sanitizeReasonText(reason);
  if (!normalizedReason) {
    throw new Error('请填写异常原因。');
  }
  if (reasonRaw.length > 50) {
    throw new Error('异常原因不能超过50字。');
  }
  report.isValid = false;
  report.invalidReasonType = 'user_feedback';
  report.invalidReasonText = normalizedReason;
  writeDb(db);
  return delay({
    success: true,
    reportId,
    isValid: false,
    invalidReasonType: 'user_feedback',
    invalidReasonText: normalizedReason
  }, 160);
}

export async function resetDemoData() {
  localStorage.removeItem(STORAGE_KEY);
  return delay({ success: true }, 80);
}
