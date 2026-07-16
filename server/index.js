import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import mysql from 'mysql2/promise';

dotenv.config({ path: '.env.api', quiet: true });
dotenv.config({ quiet: true });

const app = express();
const PORT = Number(process.env.API_PORT || 3000);
const API_PREFIX = '/api/v1';

const DB_CONFIG = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'tennis_master',
  password: process.env.DB_PASSWORD || 'tennis666',
  database: process.env.DB_NAME || 'app_db',
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_POOL_SIZE || 10),
  queueLimit: 0,
  timezone: 'Z',
  charset: 'utf8mb4'
};

const ACTION_POOL = ['准备动作', '发球动作', '正手接球', '反手接球'];
const ERROR_POOL = ['挥拍节奏偏慢', '击球点偏晚', '转体发力不足', '步法回位偏慢'];
const INVALID_REASON_TYPES = new Set(['none', 'short_duration', 'aborted', 'user_feedback']);
const END_REASON_SET = new Set(['normal', 'aborted']);

const pool = mysql.createPool(DB_CONFIG);

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function nowDate() {
  return new Date();
}

function toIso(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function uid(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

function randomBetween(min, max) {
  return Math.round(Math.random() * (max - min) + min);
}

function pick(list) {
  return list[randomBetween(0, list.length - 1)];
}

function normalizeEndReason(value) {
  const reason = String(value || '').trim();
  return END_REASON_SET.has(reason) ? reason : 'normal';
}

function sanitizeReasonText(value) {
  return String(value || '').trim().slice(0, 50);
}

function normalizeInvalidReasonType(value) {
  const type = String(value || '').trim();
  return INVALID_REASON_TYPES.has(type) ? type : 'none';
}

function reasonTextByType(type) {
  if (type === 'short_duration') return '时长过短，记录无效。';
  if (type === 'aborted') return '异常终止，记录无效。';
  return '';
}

function deriveReportValidity({
  durationSeconds = 0,
  endReason = 'normal',
  invalidReasonType = 'none',
  invalidReasonText = '',
  isValid = true
} = {}) {
  const normalizedEndReason = normalizeEndReason(endReason);
  const normalizedType = normalizeInvalidReasonType(invalidReasonType);
  const normalizedText = sanitizeReasonText(invalidReasonText);
  const seconds = Math.max(0, Number(durationSeconds) || 0);

  if (normalizedType === 'user_feedback') {
    return {
      isValid: false,
      endReason: normalizedEndReason,
      invalidReasonType: 'user_feedback',
      invalidReasonText: normalizedText || '异常反馈，记录无效。'
    };
  }
  if (normalizedEndReason === 'aborted') {
    return {
      isValid: false,
      endReason: normalizedEndReason,
      invalidReasonType: 'aborted',
      invalidReasonText: normalizedText || reasonTextByType('aborted')
    };
  }
  if (seconds < 300) {
    return {
      isValid: false,
      endReason: normalizedEndReason,
      invalidReasonType: 'short_duration',
      invalidReasonText: reasonTextByType('short_duration')
    };
  }

  if (isValid === false && normalizedType !== 'none') {
    return {
      isValid: false,
      endReason: normalizedEndReason,
      invalidReasonType: normalizedType,
      invalidReasonText: normalizedText || reasonTextByType(normalizedType)
    };
  }

  return {
    isValid: true,
    endReason: normalizedEndReason,
    invalidReasonType: 'none',
    invalidReasonText: ''
  };
}

function getValidityFromRow(row) {
  return deriveReportValidity({
    durationSeconds: Number(row?.duration_seconds ?? row?.durationSeconds ?? 0),
    endReason: row?.end_reason ?? row?.endReason,
    invalidReasonType: row?.invalid_reason_type ?? row?.invalidReasonType,
    invalidReasonText: row?.invalid_reason_text ?? row?.invalidReasonText,
    isValid: Number(row?.is_valid ?? row?.isValid ?? 1) !== 0
  });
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

function makeTrend(base, offset = 4, points = 8) {
  return Array.from({ length: points }, (_, index) => ({
    label: `${index + 1}`,
    value: Math.max(0, base + randomBetween(-offset, offset))
  }));
}

function makeLightTrendFallback(points, base = 520) {
  const count = Math.max(1, Number(points) || 1);
  const center = Math.max(80, Number(base) || 520);
  return Array.from({ length: count }, (_, index) => {
    const wave = Math.sin((index / Math.max(1, count - 1)) * Math.PI * 1.6) * 65;
    const saw = ((index % 5) - 2) * 11;
    return {
      label: `${index + 1}`,
      value: Math.max(40, Math.round(center + wave + saw))
    };
  });
}

function deriveTrendStepMinutes(durationSeconds) {
  const durationMinutes = Math.max(0, Math.ceil((Number(durationSeconds) || 0) / 60));
  return Math.max(1, Math.ceil(durationMinutes / 60));
}

function deriveTrendPointCount(durationSeconds, stepMinutes) {
  const durationMinutes = Math.max(0, Math.ceil((Number(durationSeconds) || 0) / 60));
  const step = Math.max(1, Number(stepMinutes) || 1);
  const count = Math.ceil(durationMinutes / step);
  return Math.max(1, count);
}

function parseBearerToken(header) {
  const value = String(header || '').trim();
  if (!value) return '';
  const match = value.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

function extractUserIdFromToken(token) {
  const match = String(token || '').match(/^mock-token-(\d+)-/);
  return match ? Number(match[1]) : null;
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
  if (!isUpperBound) {
    return date;
  }
  return new Date(date.getTime() + 60 * 60 * 1000 - 1);
}

function toNumberOrNull(value) {
  if (value === '' || value == null) {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function normalizeReportFilters(raw = {}) {
  return {
    createdAtFrom: parseHourStamp(raw.createdAtFrom, false),
    createdAtTo: parseHourStamp(raw.createdAtTo, true),
    scoreMin: toNumberOrNull(raw.scoreMin),
    scoreMax: toNumberOrNull(raw.scoreMax),
    durationMinSeconds:
      toNumberOrNull(raw.durationMinMinutes) == null ? null : toNumberOrNull(raw.durationMinMinutes) * 60,
    durationMaxSeconds:
      toNumberOrNull(raw.durationMaxMinutes) == null ? null : toNumberOrNull(raw.durationMaxMinutes) * 60,
    totalHitsMin: toNumberOrNull(raw.totalHitsMin),
    totalHitsMax: toNumberOrNull(raw.totalHitsMax)
  };
}

function buildReportFilterSql(filtersRaw = {}, tableAlias = 'r') {
  const filters = normalizeReportFilters(filtersRaw);
  const clauses = [];
  const params = [];

  if (filters.createdAtFrom) {
    clauses.push(`${tableAlias}.created_at >= ?`);
    params.push(filters.createdAtFrom);
  }
  if (filters.createdAtTo) {
    clauses.push(`${tableAlias}.created_at <= ?`);
    params.push(filters.createdAtTo);
  }
  if (filters.scoreMin != null) {
    clauses.push(`${tableAlias}.total_score >= ?`);
    params.push(filters.scoreMin);
  }
  if (filters.scoreMax != null) {
    clauses.push(`${tableAlias}.total_score <= ?`);
    params.push(filters.scoreMax);
  }
  if (filters.durationMinSeconds != null) {
    clauses.push(`${tableAlias}.duration_seconds >= ?`);
    params.push(filters.durationMinSeconds);
  }
  if (filters.durationMaxSeconds != null) {
    clauses.push(`${tableAlias}.duration_seconds <= ?`);
    params.push(filters.durationMaxSeconds);
  }
  if (filters.totalHitsMin != null) {
    clauses.push(`${tableAlias}.total_hits >= ?`);
    params.push(filters.totalHitsMin);
  }
  if (filters.totalHitsMax != null) {
    clauses.push(`${tableAlias}.total_hits <= ?`);
    params.push(filters.totalHitsMax);
  }

  return {
    whereSql: clauses.length ? ` AND ${clauses.join(' AND ')}` : '',
    params
  };
}

async function queryOne(conn, sql, params = []) {
  const [rows] = await conn.query(sql, params);
  return rows[0] || null;
}

async function hasColumn(conn, tableName, columnName) {
  const row = await queryOne(
    conn,
    `
      SELECT COUNT(*) AS count
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
        AND COLUMN_NAME = ?
    `,
    [tableName, columnName]
  );
  return Number(row?.count || 0) > 0;
}

async function ensureReportSchema(conn) {
  const operations = [
    {
      table: 'reports',
      column: 'started_at',
      ddl: 'ALTER TABLE reports ADD COLUMN started_at DATETIME(3) NULL AFTER session_id'
    },
    {
      table: 'reports',
      column: 'end_reason',
      ddl: "ALTER TABLE reports ADD COLUMN end_reason ENUM('normal','aborted') NOT NULL DEFAULT 'normal' AFTER total_hits"
    },
    {
      table: 'reports',
      column: 'is_valid',
      ddl: 'ALTER TABLE reports ADD COLUMN is_valid TINYINT(1) NOT NULL DEFAULT 1 AFTER end_reason'
    },
    {
      table: 'reports',
      column: 'invalid_reason_type',
      ddl: "ALTER TABLE reports ADD COLUMN invalid_reason_type ENUM('none','short_duration','aborted','user_feedback') NOT NULL DEFAULT 'none' AFTER is_valid"
    },
    {
      table: 'reports',
      column: 'invalid_reason_text',
      ddl: 'ALTER TABLE reports ADD COLUMN invalid_reason_text VARCHAR(255) NOT NULL DEFAULT \'\' AFTER invalid_reason_type'
    },
    {
      table: 'reports',
      column: 'light',
      ddl: 'ALTER TABLE reports ADD COLUMN light DECIMAL(10,2) NULL AFTER pressure'
    }
  ];

  for (const item of operations) {
    const exists = await hasColumn(conn, item.table, item.column);
    if (!exists) {
      await conn.query(item.ddl);
    }
  }

  // Backfill historical rows.
  await conn.query('UPDATE reports SET started_at = DATE_SUB(created_at, INTERVAL duration_seconds SECOND) WHERE started_at IS NULL');
  await conn.query(
    `
      UPDATE reports
      SET is_valid = 0,
          invalid_reason_type = 'short_duration',
          invalid_reason_text = '时长过短，记录无效。'
      WHERE duration_seconds < 300
        AND end_reason <> 'aborted'
        AND invalid_reason_type = 'none'
    `
  );
  await conn.query(
    `
      UPDATE reports
      SET is_valid = 1,
          invalid_reason_type = 'none',
          invalid_reason_text = ''
      WHERE duration_seconds >= 300
        AND end_reason = 'normal'
        AND invalid_reason_type = 'none'
    `
  );

  const metricTypeColumn = await queryOne(
    conn,
    `
      SELECT COLUMN_TYPE AS column_type
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'report_trends'
        AND COLUMN_NAME = 'metric_type'
      LIMIT 1
    `
  );
  const columnType = String(metricTypeColumn?.column_type || '');
  if (columnType && !columnType.includes("'light'")) {
    await conn.query(
      "ALTER TABLE report_trends MODIFY COLUMN metric_type ENUM('heart', 'oxygen', 'temperature', 'pressure', 'light') NOT NULL"
    );
  }
}

async function teacherCanAccessStudent(conn, teacherId, studentId) {
  const row = await queryOne(
    conn,
    `
      SELECT 1
      FROM users s
      JOIN classes c ON c.id = s.class_id
      WHERE s.id = ? AND s.role = 'student' AND c.teacher_id = ?
      LIMIT 1
    `,
    [studentId, teacherId]
  );
  return Boolean(row);
}

async function loadUserRow(conn, userId) {
  return queryOne(
    conn,
    `
      SELECT id, username, password_plain, name, role, phone, pdf_export_mode, avatar_url, headline, bio, class_id, created_at
      FROM users
      WHERE id = ?
      LIMIT 1
    `,
    [userId]
  );
}

async function sanitizeUser(conn, userRow) {
  if (!userRow) return null;

  let className = null;
  if (userRow.class_id) {
    const classRow = await queryOne(conn, 'SELECT name FROM classes WHERE id = ? LIMIT 1', [userRow.class_id]);
    className = classRow?.name || null;
  }

  let classStatus = 'none';
  if (userRow.class_id) {
    classStatus = 'approved';
  } else if (userRow.role === 'student') {
    const latestApplication = await queryOne(
      conn,
      `
        SELECT status
        FROM class_applications
        WHERE student_id = ?
        ORDER BY updated_at DESC
        LIMIT 1
      `,
      [userRow.id]
    );
    if (latestApplication?.status === 'pending') classStatus = 'pending';
    if (latestApplication?.status === 'rejected') classStatus = 'rejected';
  }

  return {
    id: userRow.id,
    username: userRow.username,
    name: userRow.name,
    role: userRow.role,
    phone: userRow.phone || '',
    pdfExportMode: userRow.pdf_export_mode || 'browser-downloads',
    avatarUrl: userRow.avatar_url || '',
    headline: userRow.headline || '',
    bio: userRow.bio || '',
    createdAt: toIso(userRow.created_at),
    classId: userRow.class_id || null,
    classStatus,
    className
  };
}

function buildSportDeviceStatus() {
  return [
    {
      nodeId: 1,
      name: '右腕',
      battery: randomBetween(74, 96),
      online: false,
      signal: randomBetween(6, 22)
    },
    {
      nodeId: 2,
      name: '左腕',
      battery: randomBetween(70, 95),
      online: false,
      signal: randomBetween(5, 20)
    },
    {
      nodeId: 3,
      name: '右脚踝',
      battery: randomBetween(68, 92),
      online: false,
      signal: randomBetween(4, 21)
    },
    {
      nodeId: 4,
      name: '左脚踝',
      battery: randomBetween(69, 93),
      online: false,
      signal: randomBetween(3, 18)
    }
  ];
}

function generateReportDraft(sessionId, studentId, createdAt) {
  const totalScore = randomBetween(80, 94);
  const durationSeconds = randomBetween(26, 56) * 60;
  const stepMinutes = deriveTrendStepMinutes(durationSeconds);
  const pointCount = deriveTrendPointCount(durationSeconds, stepMinutes);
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

  return {
    sessionId,
    studentId,
    startedAt: createdAt,
    createdAt,
    totalScore,
    durationSeconds,
    totalHits: actions.reduce((sum, item) => sum + item.count, 0),
    environment: {
      temperature: randomBetween(23, 29),
      humidity: randomBetween(51, 68),
      pressure: randomBetween(1004, 1015),
      light: randomBetween(320, 780),
      airQuality: pick(['良好', '舒适', '适宜训练'])
    },
    environmentTrend: makeTrend(26, 2, pointCount),
    pressureTrend: makeTrend(1009, 4, pointCount),
    lightTrend: makeTrend(520, 120, pointCount),
    aiAdvice:
      '整体挥拍节奏较稳定，但高分动作集中在前半段。后续训练建议把注意力放在引拍完整度、击球前脚步调整与收拍稳定性上。',
    actions,
    errors
  };
}

async function hydrateReport(conn, reportId) {
  const reportRow = await queryOne(
    conn,
    `
      SELECT
        r.id, r.session_id, r.student_id, r.created_at, r.duration_seconds, r.total_score, r.total_hits,
        r.started_at, r.end_reason, r.is_valid, r.invalid_reason_type, r.invalid_reason_text,
        r.avg_heart_rate, r.max_heart_rate, r.avg_spo2, r.intensity,
        r.temperature, r.humidity, r.pressure, r.light, r.air_quality, r.ai_advice,
        u.name AS student_name
      FROM reports r
      JOIN users u ON u.id = r.student_id
      WHERE r.id = ?
      LIMIT 1
    `,
    [reportId]
  );
  if (!reportRow) return null;

  const [actions] = await conn.query(
    `
      SELECT action_name, action_count, avg_score, best_score, low_score
      FROM report_actions
      WHERE report_id = ?
      ORDER BY display_order ASC
    `,
    [reportId]
  );

  const [errors] = await conn.query(
    `
      SELECT error_label, error_count, advice
      FROM report_errors
      WHERE report_id = ?
      ORDER BY display_order ASC
    `,
    [reportId]
  );

  const [trends] = await conn.query(
    `
      SELECT metric_type, point_order, point_label, point_value
      FROM report_trends
      WHERE report_id = ?
      ORDER BY metric_type ASC, point_order ASC
    `,
    [reportId]
  );

  const comment = await queryOne(
    conn,
    `
      SELECT teacher_id, teacher_name, comment_text, updated_at
      FROM report_comments
      WHERE report_id = ?
      LIMIT 1
    `,
    [reportId]
  );

  const trendMap = {
    temperature: [],
    pressure: [],
    light: []
  };
  for (const item of trends) {
    if (!trendMap[item.metric_type]) continue;
    trendMap[item.metric_type].push({
      label: String(item.point_label),
      value: Number(item.point_value)
    });
  }

  const inferredTrendCount = Math.max(
    trendMap.temperature.length,
    trendMap.pressure.length,
    deriveTrendPointCount(reportRow.duration_seconds, deriveTrendStepMinutes(reportRow.duration_seconds))
  );
  if (!trendMap.light.length) {
    trendMap.light = makeLightTrendFallback(inferredTrendCount, reportRow.light == null ? 520 : Number(reportRow.light));
  }
  const hydratedLight = reportRow.light == null
    ? Math.round(
        trendMap.light.reduce((sum, point) => sum + (Number(point?.value) || 0), 0) / Math.max(1, trendMap.light.length)
      )
    : Number(reportRow.light);

  return {
    id: reportRow.id,
    sessionId: reportRow.session_id,
    studentId: reportRow.student_id,
    studentName: reportRow.student_name,
    startedAt: toIso(reportRow.started_at),
    createdAt: toIso(reportRow.created_at),
    durationSeconds: Number(reportRow.duration_seconds),
    totalScore: Number(reportRow.total_score),
    totalHits: Number(reportRow.total_hits),
    ...getValidityFromRow(reportRow),
    actions: actions.map((item) => ({
      name: item.action_name,
      count: Number(item.action_count),
      avgScore: Number(item.avg_score),
      bestScore: Number(item.best_score),
      lowScore: Number(item.low_score)
    })),
    errors: errors.map((item) => ({
      label: item.error_label,
      count: Number(item.error_count),
      advice: item.advice || ''
    })),
    environmentTrend: trendMap.temperature,
    pressureTrend: trendMap.pressure,
    lightTrend: trendMap.light,
    environment: {
      temperature: reportRow.temperature == null ? null : Number(reportRow.temperature),
      humidity: reportRow.humidity == null ? null : Number(reportRow.humidity),
      pressure: reportRow.pressure == null ? null : Number(reportRow.pressure),
      light: Number.isFinite(hydratedLight) ? hydratedLight : 520,
      airQuality: reportRow.air_quality || ''
    },
    aiAdvice: reportRow.ai_advice || '',
    teacherComment: comment
      ? {
          teacherId: comment.teacher_id,
          teacherName: comment.teacher_name,
          updatedAt: toIso(comment.updated_at),
          text: comment.comment_text
        }
      : null
  };
}

async function ensureAuthenticated(req, _res, next) {
  try {
    const token = parseBearerToken(req.headers.authorization);
    const userId = extractUserIdFromToken(token);
    if (!userId) {
      throw new ApiError(401, '未登录或登录状态已失效，请重新登录。');
    }
    const userRow = await loadUserRow(pool, userId);
    if (!userRow) {
      throw new ApiError(401, '登录态已失效，请重新登录。');
    }
    req.auth = { token, userId, userRow };
    next();
  } catch (error) {
    next(error);
  }
}

function requireRole(role) {
  return async (req, _res, next) => {
    try {
      const userRow = req.auth?.userRow;
      if (!userRow || userRow.role !== role) {
        throw new ApiError(403, '无权限访问该资源。');
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

app.use(cors());
app.use(express.json({ limit: '4mb' }));

app.get(`${API_PREFIX}/health`, async (_req, res, next) => {
  try {
    const row = await queryOne(pool, 'SELECT NOW() AS now_time');
    res.json({ status: 'ok', now: toIso(row?.now_time) });
  } catch (error) {
    next(error);
  }
});

app.post(`${API_PREFIX}/auth/login`, async (req, res, next) => {
  try {
    const role = String(req.body?.role || '').trim();
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '').trim();
    if (!role || !username || !password) {
      throw new ApiError(400, '请输入用户名和密码');
    }

    const userRow = await queryOne(
      pool,
      `
        SELECT id, username, password_plain, name, role, phone, pdf_export_mode, avatar_url, headline, bio, class_id, created_at
        FROM users
        WHERE LOWER(username) = LOWER(?) AND role = ?
        LIMIT 1
      `,
      [username, role]
    );
    if (!userRow || userRow.password_plain !== password) {
      throw new ApiError(400, '账号、密码或身份不匹配，请确认后再试。');
    }

    const sessionId = uid('login');
    const now = nowDate();
    await pool.query(
      `
        INSERT INTO auth_sessions (id, user_id, role_at_login, login_at, last_active_at, logout_at, online_seconds)
        VALUES (?, ?, ?, ?, ?, NULL, 0)
      `,
      [sessionId, userRow.id, userRow.role, now, now]
    );

    const token = `mock-token-${userRow.id}-${Date.now()}`;
    const user = await sanitizeUser(pool, userRow);
    res.json({ token, sessionId, user });
  } catch (error) {
    next(error);
  }
});

app.post(`${API_PREFIX}/auth/register`, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const role = String(req.body?.role || '').trim();
    if (role !== 'student' && role !== 'teacher') {
      throw new ApiError(400, '身份类型不正确，请选择学生或教师。');
    }
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '').trim();
    const name = String(req.body?.name || '').trim();
    if (!username) throw new ApiError(400, '用户名不能为空。');
    if (!password) throw new ApiError(400, '密码不能为空。');
    if (!name) throw new ApiError(400, '姓名不能为空。');

    const exists = await queryOne(conn, 'SELECT id FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1', [username]);
    if (exists) throw new ApiError(400, '用户名已存在，请更换后再试。');

    let userId = null;
    for (let i = 0; i < 2000; i += 1) {
      const candidate = randomBetween(3000, 99999);
      const hit = await queryOne(conn, 'SELECT id FROM users WHERE id = ? LIMIT 1', [candidate]);
      if (!hit) {
        userId = candidate;
        break;
      }
    }
    if (userId == null) throw new ApiError(500, '账号创建失败，请稍后重试。');

    const now = nowDate();
    await conn.query(
      `
        INSERT INTO users
          (id, username, password_plain, name, role, phone, pdf_export_mode, avatar_url, headline, bio, class_id, created_at)
        VALUES
          (?, ?, ?, ?, ?, ?, 'browser-downloads', ?, ?, ?, NULL, ?)
      `,
      [
        userId,
        username.toLowerCase(),
        password,
        name,
        role,
        String(req.body?.phone || ''),
        String(req.body?.avatarUrl || ''),
        role === 'teacher' ? '新建教师账号' : '新建学生账号',
        role === 'teacher' ? '可创建班级并进行报告点评。' : '可独立训练并申请加入教师班级。',
        now
      ]
    );

    const sessionId = uid('login');
    await conn.query(
      `
        INSERT INTO auth_sessions (id, user_id, role_at_login, login_at, last_active_at, logout_at, online_seconds)
        VALUES (?, ?, ?, ?, ?, NULL, 0)
      `,
      [sessionId, userId, role, now, now]
    );

    const userRow = await loadUserRow(conn, userId);
    const user = await sanitizeUser(conn, userRow);
    const token = `mock-token-${userId}-${Date.now()}`;
    res.json({ token, sessionId, user });
  } catch (error) {
    next(error);
  } finally {
    conn.release();
  }
});

app.post(`${API_PREFIX}/auth/heartbeat`, ensureAuthenticated, async (req, res, next) => {
  try {
    const sessionId = String(req.body?.sessionId || '').trim();
    if (!sessionId) {
      res.json({ success: true });
      return;
    }
    await pool.query(
      `
        UPDATE auth_sessions
        SET last_active_at = ?
        WHERE id = ? AND user_id = ? AND logout_at IS NULL
      `,
      [nowDate(), sessionId, req.auth.userId]
    );
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

app.post(`${API_PREFIX}/auth/logout`, ensureAuthenticated, async (req, res, next) => {
  try {
    const sessionId = String(req.body?.sessionId || '').trim();
    if (!sessionId) {
      res.json({ success: true });
      return;
    }

    const row = await queryOne(
      pool,
      'SELECT id, login_at, COALESCE(last_active_at, login_at) AS last_active_at, logout_at FROM auth_sessions WHERE id = ? AND user_id = ? LIMIT 1',
      [sessionId, req.auth.userId]
    );
    if (row && !row.logout_at) {
      const now = nowDate();
      const onlineSeconds = Math.max(0, Math.floor((now - new Date(row.login_at)) / 1000));
      await pool.query(
        `
          UPDATE auth_sessions
          SET logout_at = ?, last_active_at = ?, online_seconds = ?
          WHERE id = ?
        `,
        [now, now, onlineSeconds, sessionId]
      );
    }
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

app.get(`${API_PREFIX}/user/info`, ensureAuthenticated, async (req, res, next) => {
  try {
    const user = await sanitizeUser(pool, req.auth.userRow);
    res.json(user);
  } catch (error) {
    next(error);
  }
});

app.patch(`${API_PREFIX}/user/profile`, ensureAuthenticated, async (req, res, next) => {
  try {
    const payload = req.body || {};
    if ('pdfExportMode' in payload) {
      const value = String(payload.pdfExportMode || '').trim();
      if (value !== 'browser-downloads' && value !== 'save-as-dialog') {
        throw new ApiError(400, '报告导出位置配置无效。');
      }
    }

    await pool.query(
      `
        UPDATE users
        SET
          phone = COALESCE(?, phone),
          pdf_export_mode = COALESCE(?, pdf_export_mode),
          avatar_url = COALESCE(?, avatar_url)
        WHERE id = ?
      `,
      [
        Object.prototype.hasOwnProperty.call(payload, 'phone') ? String(payload.phone ?? '') : null,
        Object.prototype.hasOwnProperty.call(payload, 'pdfExportMode')
          ? String(payload.pdfExportMode ?? '')
          : null,
        Object.prototype.hasOwnProperty.call(payload, 'avatarUrl') ? String(payload.avatarUrl ?? '') : null,
        req.auth.userId
      ]
    );

    const fresh = await loadUserRow(pool, req.auth.userId);
    const user = await sanitizeUser(pool, fresh);
    res.json(user);
  } catch (error) {
    next(error);
  }
});

app.post(`${API_PREFIX}/user/password/change`, ensureAuthenticated, async (req, res, next) => {
  try {
    const oldPassword = String(req.body?.oldPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    const row = await queryOne(pool, 'SELECT password_plain FROM users WHERE id = ? LIMIT 1', [req.auth.userId]);
    if (!row) throw new ApiError(404, '用户不存在。');
    if (row.password_plain !== oldPassword) {
      throw new ApiError(400, '旧密码不正确。');
    }
    await pool.query('UPDATE users SET password_plain = ? WHERE id = ?', [newPassword, req.auth.userId]);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

app.get(`${API_PREFIX}/user/sessions/latest`, ensureAuthenticated, async (req, res, next) => {
  try {
    const latest = await queryOne(
      pool,
      `
        SELECT login_at, last_active_at, logout_at, online_seconds
        FROM auth_sessions
        WHERE user_id = ?
        ORDER BY login_at DESC
        LIMIT 1
      `,
      [req.auth.userId]
    );
    if (!latest) {
      res.json(null);
      return;
    }

    const onlineSeconds = latest.logout_at
      ? Math.max(0, Number(latest.online_seconds || 0))
      : Math.max(0, Math.floor((nowDate() - new Date(latest.login_at)) / 1000));
    res.json({
      lastLoginAt: toIso(latest.login_at),
      onlineSeconds
    });
  } catch (error) {
    next(error);
  }
});

app.get(`${API_PREFIX}/device/status`, ensureAuthenticated, async (_req, res, next) => {
  try {
    const now = nowDate();
    const [rows] = await pool.query(
      `
        SELECT id, student_id, started_at
        FROM sport_sessions
        WHERE status = 'running'
        ORDER BY started_at DESC
      `
    );
    const hasRecentActive = rows.some((item) => {
      const startedAt = new Date(item.started_at);
      if (Number.isNaN(startedAt.getTime())) return false;
      return now.getTime() - startedAt.getTime() <= 2 * 60 * 60 * 1000;
    });

    const devices = buildSportDeviceStatus().map((device) => {
      const actualOnline = hasRecentActive;
      return {
        ...device,
        actualOnline,
        online: false,
        signal: actualOnline ? randomBetween(74, 92) : randomBetween(3, 22)
      };
    });
    res.json({ devices });
  } catch (error) {
    next(error);
  }
});

app.get(`${API_PREFIX}/dashboard/student`, ensureAuthenticated, requireRole('student'), async (req, res, next) => {
  try {
    await ensureReportSchema(pool);
    const [reports] = await pool.query(
      `
        SELECT id, created_at, duration_seconds, total_score, total_hits, is_valid, end_reason, invalid_reason_type, invalid_reason_text
        FROM reports
        WHERE student_id = ?
        ORDER BY created_at DESC
      `,
      [req.auth.userId]
    );

    const now = nowDate();
    const todayYear = now.getFullYear();
    const todayMonth = now.getMonth();
    const todayDate = now.getDate();

    const mapped = reports.map((item) => ({
      id: item.id,
      createdAt: toIso(item.created_at),
      durationSeconds: Number(item.duration_seconds),
      totalScore: Number(item.total_score),
      totalHits: Number(item.total_hits),
      isValid: Number(item.is_valid) !== 0,
      endReason: normalizeEndReason(item.end_reason),
      invalidReasonType: normalizeInvalidReasonType(item.invalid_reason_type),
      invalidReasonText: sanitizeReasonText(item.invalid_reason_text)
    }));
    const validReports = mapped.filter((item) => item.isValid);

    const latestReport = mapped[0] || null;
    const recentReports = mapped.slice(0, 5);
    const todayReports = mapped.filter((item) => {
      const created = new Date(item.createdAt);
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
    const me = await sanitizeUser(pool, req.auth.userRow);

    res.json({
      latestReport,
      recentReports,
      stats: [
        { label: '累计训练', value: formatTrainingDurationLabel(totalDuration), hint: '近阶段总时长' },
        { label: '平均得分', value: `${avgScore} 分`, hint: '按有效报告计算' },
        { label: '今日记录', value: `${todayReports.length} 次`, hint: '含已生成报告的训练' },
        { label: '班级状态', value: me.classStatus === 'approved' ? '已入班' : '独立训练', hint: '不影响运动功能' }
      ]
    });
  } catch (error) {
    next(error);
  }
});

app.get(`${API_PREFIX}/dashboard/teacher`, ensureAuthenticated, requireRole('teacher'), async (req, res, next) => {
  try {
    await ensureReportSchema(pool);
    const teacherId = req.auth.userId;
    const [classes] = await pool.query('SELECT id, name FROM classes WHERE teacher_id = ?', [teacherId]);
    const classIds = classes.map((item) => item.id);

    const [studentsCountRows] = await pool.query(
      `
        SELECT COUNT(*) AS count
        FROM users
        WHERE role = 'student' AND class_id IN (SELECT id FROM classes WHERE teacher_id = ?)
      `,
      [teacherId]
    );

    const [reportsCountRows] = await pool.query(
      `
        SELECT COUNT(*) AS count
        FROM reports r
        JOIN users s ON s.id = r.student_id
        JOIN classes c ON c.id = s.class_id
        WHERE c.teacher_id = ? AND r.is_valid = 1
      `,
      [teacherId]
    );

    const [pendingCountRows] = await pool.query(
      `
        SELECT COUNT(*) AS count
        FROM class_applications a
        JOIN classes c ON c.id = a.class_id
        WHERE c.teacher_id = ? AND a.status = 'pending'
      `,
      [teacherId]
    );

    const [pendingApplications] = await pool.query(
      `
        SELECT a.id, a.class_id, a.student_id, a.status, a.created_at, a.updated_at, u.name AS student_name, c.name AS class_name
        FROM class_applications a
        JOIN users u ON u.id = a.student_id
        JOIN classes c ON c.id = a.class_id
        WHERE c.teacher_id = ? AND a.status = 'pending'
        ORDER BY a.created_at DESC
      `,
      [teacherId]
    );

    const [recentReports] = await pool.query(
      `
        SELECT r.id, r.created_at, r.total_score, s.name AS student_name
        FROM reports r
        JOIN users s ON s.id = r.student_id
        JOIN classes c ON c.id = s.class_id
        WHERE c.teacher_id = ? AND r.is_valid = 1
        ORDER BY r.created_at DESC
        LIMIT 5
      `,
      [teacherId]
    );

    res.json({
      stats: [
        { label: '管理班级', value: `${classIds.length} 个`, hint: '当前有效班级数' },
        { label: '学生数量', value: `${Number(studentsCountRows[0]?.count || 0)} 人`, hint: '已审核通过学生' },
        {
          label: '待审核申请',
          value: `${Number(pendingCountRows[0]?.count || 0)} 条`,
          hint: '邀请码申请记录'
        },
        { label: '近期报告', value: `${Number(reportsCountRows[0]?.count || 0)} 份`, hint: '班内全部历史报告' }
      ],
      pendingApplications: pendingApplications.map((item) => ({
        id: item.id,
        classId: item.class_id,
        studentId: item.student_id,
        status: item.status,
        createdAt: toIso(item.created_at),
        updatedAt: toIso(item.updated_at),
        studentName: item.student_name,
        className: item.class_name
      })),
      recentReports: recentReports.map((item) => ({
        id: item.id,
        createdAt: toIso(item.created_at),
        totalScore: Number(item.total_score),
        studentName: item.student_name
      }))
    });
  } catch (error) {
    next(error);
  }
});

app.post(`${API_PREFIX}/class/apply`, ensureAuthenticated, requireRole('student'), async (req, res, next) => {
  try {
    const inviteCode = String(req.body?.inviteCode || '').trim();
    if (!inviteCode) throw new ApiError(400, '邀请码不能为空。');

    const student = await loadUserRow(pool, req.auth.userId);
    const classItem = await queryOne(pool, 'SELECT id, name FROM classes WHERE UPPER(invite_code) = UPPER(?) LIMIT 1', [
      inviteCode
    ]);

    if (!classItem) throw new ApiError(400, '邀请码不存在或已失效。');
    if (student?.class_id) throw new ApiError(400, '当前学生已加入有效班级，如需调整需先解除原班级关系。');

    const duplicate = await queryOne(
      pool,
      `
        SELECT id
        FROM class_applications
        WHERE student_id = ? AND class_id = ? AND status = 'pending'
        LIMIT 1
      `,
      [req.auth.userId, classItem.id]
    );
    if (duplicate) throw new ApiError(400, '你已经提交过该班级的申请，请等待教师审核。');

    await pool.query(
      `
        INSERT INTO class_applications (id, class_id, student_id, status, created_at, updated_at)
        VALUES (?, ?, ?, 'pending', ?, ?)
      `,
      [uid('apply'), classItem.id, req.auth.userId, nowDate(), nowDate()]
    );

    res.json({ success: true, className: classItem.name });
  } catch (error) {
    next(error);
  }
});

app.get(`${API_PREFIX}/class/my`, ensureAuthenticated, requireRole('student'), async (req, res, next) => {
  try {
    const me = await loadUserRow(pool, req.auth.userId);
    if (!me?.class_id) {
      res.json(null);
      return;
    }
    const row = await queryOne(
      pool,
      'SELECT id, name, teacher_id, invite_code, summary, created_at FROM classes WHERE id = ? LIMIT 1',
      [me.class_id]
    );
    res.json(
      row
        ? {
            id: row.id,
            name: row.name,
            teacherId: row.teacher_id,
            inviteCode: row.invite_code,
            summary: row.summary || '',
            createdAt: toIso(row.created_at)
          }
        : null
    );
  } catch (error) {
    next(error);
  }
});

app.get(`${API_PREFIX}/class/applications`, ensureAuthenticated, requireRole('student'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `
        SELECT
          a.id, a.class_id, a.student_id, a.status, a.created_at, a.updated_at,
          c.name AS class_name, c.invite_code,
          t.name AS teacher_name,
          (SELECT COUNT(*) FROM users u WHERE u.class_id = c.id AND u.role = 'student') AS class_student_count
        FROM class_applications a
        LEFT JOIN classes c ON c.id = a.class_id
        LEFT JOIN users t ON t.id = c.teacher_id
        WHERE a.student_id = ?
        ORDER BY a.updated_at DESC
      `,
      [req.auth.userId]
    );
    res.json(
      rows.map((item) => ({
        id: item.id,
        classId: item.class_id,
        studentId: item.student_id,
        status: item.status,
        createdAt: toIso(item.created_at),
        updatedAt: toIso(item.updated_at),
        className: item.class_name || '',
        inviteCode: item.invite_code || '',
        teacherName: item.teacher_name || '',
        classStudentCount: Number(item.class_student_count || 0)
      }))
    );
  } catch (error) {
    next(error);
  }
});

app.get(`${API_PREFIX}/teacher/classes`, ensureAuthenticated, requireRole('teacher'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `
        SELECT
          c.id, c.name, c.teacher_id, c.invite_code, c.summary, c.created_at,
          (SELECT COUNT(*) FROM users u WHERE u.class_id = c.id AND u.role = 'student') AS student_count,
          (SELECT COUNT(*) FROM class_applications a WHERE a.class_id = c.id AND a.status = 'pending') AS pending_count
        FROM classes c
        WHERE c.teacher_id = ?
        ORDER BY c.created_at DESC
      `,
      [req.auth.userId]
    );
    res.json(
      rows.map((item) => ({
        id: item.id,
        name: item.name,
        teacherId: item.teacher_id,
        inviteCode: item.invite_code,
        summary: item.summary || '',
        createdAt: toIso(item.created_at),
        studentCount: Number(item.student_count || 0),
        pendingCount: Number(item.pending_count || 0)
      }))
    );
  } catch (error) {
    next(error);
  }
});

app.post(`${API_PREFIX}/teacher/classes`, ensureAuthenticated, requireRole('teacher'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const summary = String(req.body?.summary || '').trim();
    if (!name) throw new ApiError(400, '班级名称不能为空。');
    const id = uid('class');
    const inviteCode = `${name.replace(/\s+/g, '').slice(0, 4).toUpperCase() || 'ACE'}-${randomBetween(1000, 9999)}`;
    const createdAt = nowDate();
    await pool.query(
      `
        INSERT INTO classes (id, name, teacher_id, invite_code, summary, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      [id, name, req.auth.userId, inviteCode, summary || '新建训练班级', createdAt]
    );
    res.json({
      id,
      name,
      teacherId: req.auth.userId,
      inviteCode,
      summary: summary || '新建训练班级',
      createdAt: toIso(createdAt)
    });
  } catch (error) {
    next(error);
  }
});

app.get(`${API_PREFIX}/teacher/classes/:classId`, ensureAuthenticated, requireRole('teacher'), async (req, res, next) => {
  try {
    const classId = String(req.params.classId);
    const classRow = await queryOne(
      pool,
      'SELECT id, name, teacher_id, invite_code, summary, created_at FROM classes WHERE id = ? AND teacher_id = ? LIMIT 1',
      [classId, req.auth.userId]
    );
    if (!classRow) throw new ApiError(404, '未找到该班级或无权限查看。');

    const [students] = await pool.query(
      `
        SELECT u.id, u.username, u.name, u.role, u.phone, u.pdf_export_mode, u.avatar_url, u.headline, u.bio, u.class_id, u.created_at
        FROM users u
        WHERE u.class_id = ? AND u.role = 'student'
        ORDER BY u.created_at DESC
      `,
      [classId]
    );

      const mappedStudents = [];
      for (const row of students) {
        const safe = await sanitizeUser(pool, row);
        const latestReport = await queryOne(
          pool,
          `
            SELECT id, created_at, total_score, duration_seconds, total_hits
            FROM reports
            WHERE student_id = ? AND is_valid = 1
            ORDER BY created_at DESC
            LIMIT 1
          `,
          [row.id]
        );
      mappedStudents.push({
        ...safe,
        latestReport: latestReport
          ? {
              id: latestReport.id,
              createdAt: toIso(latestReport.created_at),
              totalScore: Number(latestReport.total_score),
              durationSeconds: Number(latestReport.duration_seconds),
              totalHits: Number(latestReport.total_hits)
            }
          : null
      });
    }

    const pendingCount = await queryOne(
      pool,
      'SELECT COUNT(*) AS count FROM class_applications WHERE class_id = ? AND status = ?',
      [classId, 'pending']
    );

    res.json({
      id: classRow.id,
      name: classRow.name,
      teacherId: classRow.teacher_id,
      inviteCode: classRow.invite_code,
      summary: classRow.summary || '',
      createdAt: toIso(classRow.created_at),
      students: mappedStudents,
      pendingCount: Number(pendingCount?.count || 0)
    });
  } catch (error) {
    next(error);
  }
});

app.get(
  `${API_PREFIX}/teacher/classes/:classId/applications`,
  ensureAuthenticated,
  requireRole('teacher'),
  async (req, res, next) => {
    try {
      const classId = String(req.params.classId);
      const classRow = await queryOne(
        pool,
        'SELECT id FROM classes WHERE id = ? AND teacher_id = ? LIMIT 1',
        [classId, req.auth.userId]
      );
      if (!classRow) throw new ApiError(404, '未找到该班级或无权限查看。');

      const [rows] = await pool.query(
        `
          SELECT a.id, a.class_id, a.student_id, a.status, a.created_at, a.updated_at, u.name AS student_name
          FROM class_applications a
          JOIN users u ON u.id = a.student_id
          WHERE a.class_id = ?
          ORDER BY a.created_at DESC
        `,
        [classId]
      );

      res.json(
        rows.map((item) => ({
          id: item.id,
          classId: item.class_id,
          studentId: item.student_id,
          status: item.status,
          createdAt: toIso(item.created_at),
          updatedAt: toIso(item.updated_at),
          studentName: item.student_name
        }))
      );
    } catch (error) {
      next(error);
    }
  }
);

app.post(
  `${API_PREFIX}/teacher/classes/:classId/applications/:applicationId/:action`,
  ensureAuthenticated,
  requireRole('teacher'),
  async (req, res, next) => {
    const conn = await pool.getConnection();
    try {
      const classId = String(req.params.classId);
      const applicationId = String(req.params.applicationId);
      const action = String(req.params.action || '').trim();
      if (action !== 'approve' && action !== 'reject') {
        throw new ApiError(400, '审核动作无效。');
      }
      const status = action === 'approve' ? 'approved' : 'rejected';

      const classRow = await queryOne(
        conn,
        'SELECT id FROM classes WHERE id = ? AND teacher_id = ? LIMIT 1',
        [classId, req.auth.userId]
      );
      if (!classRow) throw new ApiError(404, '申请记录不存在或无权限操作。');

      const application = await queryOne(
        conn,
        'SELECT id, student_id FROM class_applications WHERE id = ? AND class_id = ? LIMIT 1',
        [applicationId, classId]
      );
      if (!application) throw new ApiError(404, '申请记录不存在或无权限操作。');

      await conn.beginTransaction();
      await conn.query('UPDATE class_applications SET status = ?, updated_at = ? WHERE id = ?', [
        status,
        nowDate(),
        applicationId
      ]);
      if (status === 'approved') {
        await conn.query('UPDATE users SET class_id = ? WHERE id = ?', [classId, application.student_id]);
      }
      await conn.commit();
      res.json({ success: true });
    } catch (error) {
      try {
        await conn.rollback();
      } catch (_e) {}
      next(error);
    } finally {
      conn.release();
    }
  }
);

app.get(`${API_PREFIX}/teacher/students`, ensureAuthenticated, requireRole('teacher'), async (req, res, next) => {
  try {
    await ensureReportSchema(pool);
    const className = String(req.query?.className || '').trim();
    const studentName = String(req.query?.studentName || '').trim();
    const phone = String(req.query?.phone || '').trim();

    const conditions = ['u.role = \'student\'', 'c.teacher_id = ?'];
    const params = [req.auth.userId];
    if (className) {
      conditions.push('c.name LIKE ?');
      params.push(`%${className}%`);
    }
    if (studentName) {
      conditions.push('u.name LIKE ?');
      params.push(`%${studentName}%`);
    }
    if (phone) {
      conditions.push('u.phone LIKE ?');
      params.push(`%${phone}%`);
    }

    const [rows] = await pool.query(
      `
        SELECT
          u.id, u.username, u.name, u.role, u.phone, u.pdf_export_mode, u.avatar_url, u.headline, u.bio, u.class_id, u.created_at,
          c.name AS class_name,
          (SELECT COUNT(*) FROM reports r WHERE r.student_id = u.id AND r.is_valid = 1) AS report_count
        FROM users u
        JOIN classes c ON c.id = u.class_id
        WHERE ${conditions.join(' AND ')}
        ORDER BY u.created_at DESC
      `,
      params
    );

    res.json(
      rows.map((item) => ({
        id: item.id,
        username: item.username,
        name: item.name,
        role: item.role,
        phone: item.phone || '',
        pdfExportMode: item.pdf_export_mode || 'browser-downloads',
        avatarUrl: item.avatar_url || '',
        headline: item.headline || '',
        bio: item.bio || '',
        createdAt: toIso(item.created_at),
        classId: item.class_id,
        classStatus: item.class_id ? 'approved' : 'none',
        className: item.class_name,
        reportCount: Number(item.report_count || 0)
      }))
    );
  } catch (error) {
    next(error);
  }
});

app.get(
  `${API_PREFIX}/teacher/students/:studentId`,
  ensureAuthenticated,
  requireRole('teacher'),
  async (req, res, next) => {
    try {
      await ensureReportSchema(pool);
      const studentId = Number(req.params.studentId);
      const canAccess = await teacherCanAccessStudent(pool, req.auth.userId, studentId);
      if (!canAccess) throw new ApiError(403, '该学生不在你的班级范围内。');

      const studentRow = await loadUserRow(pool, studentId);
      const student = await sanitizeUser(pool, studentRow);
      const filterSql = buildReportFilterSql(req.query, 'r');
      const [reports] = await pool.query(
        `
          SELECT r.id, r.created_at, r.duration_seconds, r.total_score, r.total_hits, r.started_at, r.end_reason, r.is_valid, r.invalid_reason_type, r.invalid_reason_text
          FROM reports r
          WHERE r.student_id = ? AND r.is_valid = 1 ${filterSql.whereSql}
          ORDER BY r.created_at DESC
        `,
        [studentId, ...filterSql.params]
      );

      res.json({
        ...student,
        reports: reports.map((item) => ({
          ...(getValidityFromRow(item)),
          id: item.id,
          startedAt: toIso(item.started_at),
          createdAt: toIso(item.created_at),
          durationSeconds: Number(item.duration_seconds),
          totalScore: Number(item.total_score),
          totalHits: Number(item.total_hits)
        }))
      });
    } catch (error) {
      next(error);
    }
  }
);

app.get(`${API_PREFIX}/report/history`, ensureAuthenticated, async (req, res, next) => {
  try {
    await ensureReportSchema(pool);
    const filterSql = buildReportFilterSql(req.query, 'r');

    if (req.auth.userRow.role === 'student') {
      const [rows] = await pool.query(
        `
          SELECT r.id, r.started_at, r.created_at, r.duration_seconds, r.total_score, r.total_hits, r.end_reason, r.is_valid, r.invalid_reason_type, r.invalid_reason_text
          FROM reports r
          WHERE r.student_id = ? ${filterSql.whereSql}
          ORDER BY r.created_at DESC
        `,
        [req.auth.userId, ...filterSql.params]
      );
      res.json(
        rows.map((item) => ({
          ...(getValidityFromRow(item)),
          id: item.id,
          startedAt: toIso(item.started_at),
          createdAt: toIso(item.created_at),
          durationSeconds: Number(item.duration_seconds),
          totalScore: Number(item.total_score),
          totalHits: Number(item.total_hits)
        }))
      );
      return;
    }

    const [rows] = await pool.query(
      `
        SELECT r.id, r.started_at, r.created_at, r.duration_seconds, r.total_score, r.total_hits, r.end_reason, r.is_valid, r.invalid_reason_type, r.invalid_reason_text, s.name AS student_name
        FROM reports r
        JOIN users s ON s.id = r.student_id
        JOIN classes c ON c.id = s.class_id
        WHERE c.teacher_id = ? AND r.is_valid = 1 ${filterSql.whereSql}
        ORDER BY r.created_at DESC
      `,
      [req.auth.userId, ...filterSql.params]
    );
    res.json(
      rows.map((item) => ({
        ...(getValidityFromRow(item)),
        id: item.id,
        startedAt: toIso(item.started_at),
        createdAt: toIso(item.created_at),
        durationSeconds: Number(item.duration_seconds),
        totalScore: Number(item.total_score),
        totalHits: Number(item.total_hits),
        studentName: item.student_name
      }))
    );
  } catch (error) {
    next(error);
  }
});

app.get(`${API_PREFIX}/report/:reportId`, ensureAuthenticated, async (req, res, next) => {
  try {
    await ensureReportSchema(pool);
    const reportId = String(req.params.reportId);
    const report = await hydrateReport(pool, reportId);
    if (!report) throw new ApiError(404, '报告不存在。');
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

    if (req.auth.userRow.role === 'student' && report.studentId !== req.auth.userId) {
      throw new ApiError(403, '你只能查看自己的报告。');
    }
    if (req.auth.userRow.role === 'teacher') {
      const canAccess = await teacherCanAccessStudent(pool, req.auth.userId, report.studentId);
      if (!canAccess) throw new ApiError(403, '你无权查看该学生的报告。');
      if (!report.isValid) throw new ApiError(404, '报告不存在。');
    }
    res.json(report);
  } catch (error) {
    next(error);
  }
});

app.get(`${API_PREFIX}/report/:reportId/comment`, ensureAuthenticated, async (req, res, next) => {
  try {
    const reportId = String(req.params.reportId);
    const report = await hydrateReport(pool, reportId);
    if (!report) throw new ApiError(404, '报告不存在。');
    if (req.auth.userRow.role === 'student' && report.studentId !== req.auth.userId) {
      throw new ApiError(403, '你只能查看自己的报告。');
    }
    if (req.auth.userRow.role === 'teacher') {
      const canAccess = await teacherCanAccessStudent(pool, req.auth.userId, report.studentId);
      if (!canAccess) throw new ApiError(403, '你无权查看该学生的报告。');
      if (!report.isValid) throw new ApiError(404, '报告不存在。');
    }
    res.json(report.teacherComment || null);
  } catch (error) {
    next(error);
  }
});

app.post(
  `${API_PREFIX}/teacher/reports/:reportId/comment`,
  ensureAuthenticated,
  requireRole('teacher'),
  async (req, res, next) => {
    try {
      const reportId = String(req.params.reportId);
      const text = String(req.body?.text || '').trim();
      const report = await hydrateReport(pool, reportId);
      if (!report) throw new ApiError(404, '报告不存在。');
      const canAccess = await teacherCanAccessStudent(pool, req.auth.userId, report.studentId);
      if (!canAccess) throw new ApiError(403, '无权编辑该报告评语。');
      if (!report.isValid) throw new ApiError(404, '报告不存在。');

      const teacher = await loadUserRow(pool, req.auth.userId);
      const teacherName = teacher?.name || '教师';
      await pool.query(
        `
          INSERT INTO report_comments (report_id, teacher_id, teacher_name, comment_text, updated_at)
          VALUES (?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            teacher_id = VALUES(teacher_id),
            teacher_name = VALUES(teacher_name),
            comment_text = VALUES(comment_text),
            updated_at = VALUES(updated_at)
        `,
        [reportId, req.auth.userId, teacherName, text, nowDate()]
      );

      const saved = await queryOne(
        pool,
        `
          SELECT teacher_id, teacher_name, comment_text, updated_at
          FROM report_comments
          WHERE report_id = ?
          LIMIT 1
        `,
        [reportId]
      );
      res.json({
        teacherId: saved.teacher_id,
        teacherName: saved.teacher_name,
        updatedAt: toIso(saved.updated_at),
        text: saved.comment_text
      });
    } catch (error) {
      next(error);
    }
  }
);

app.post(`${API_PREFIX}/report/:reportId/invalid-feedback`, ensureAuthenticated, async (req, res, next) => {
  try {
    await ensureReportSchema(pool);
    const reportId = String(req.params.reportId || '').trim();
    const reason = sanitizeReasonText(req.body?.reason);
    if (!reason) {
      throw new ApiError(400, '请填写异常原因。');
    }
    const rawReason = String(req.body?.reason || '').trim();
    if (rawReason.length > 50) {
      throw new ApiError(400, '异常原因不能超过50字。');
    }
    const report = await hydrateReport(pool, reportId);
    if (!report) {
      throw new ApiError(404, '报告不存在。');
    }

    if (req.auth.userRow.role === 'student' && report.studentId !== req.auth.userId) {
      throw new ApiError(403, '你只能反馈自己的报告。');
    }
    if (req.auth.userRow.role === 'teacher') {
      const canAccess = await teacherCanAccessStudent(pool, req.auth.userId, report.studentId);
      if (!canAccess) throw new ApiError(403, '你无权反馈该学生报告。');
    }

    await pool.query(
      `
        UPDATE reports
        SET is_valid = 0,
            invalid_reason_type = 'user_feedback',
            invalid_reason_text = ?
        WHERE id = ?
      `,
      [reason, reportId]
    );

    res.json({
      success: true,
      reportId,
      isValid: false,
      invalidReasonType: 'user_feedback',
      invalidReasonText: reason
    });
  } catch (error) {
    next(error);
  }
});

app.post(`${API_PREFIX}/sport/start`, ensureAuthenticated, requireRole('student'), async (req, res, next) => {
  try {
    const activeSession = await queryOne(
      pool,
      `
        SELECT id, started_at
        FROM sport_sessions
        WHERE student_id = ? AND status = 'running'
        ORDER BY started_at DESC
        LIMIT 1
      `,
      [req.auth.userId]
    );
    if (activeSession) {
      const resetStartedAt = nowDate();
      await pool.query(
        `
          UPDATE sport_sessions
          SET started_at = ?, ended_at = NULL, status = 'running'
          WHERE id = ?
        `,
        [resetStartedAt, activeSession.id]
      );
      res.json({
        sessionId: activeSession.id,
        startedAt: toIso(resetStartedAt),
        elapsedSeconds: 0
      });
      return;
    }

    const sessionId = uid('session');
    const startedAt = nowDate();
    await pool.query(
      `
        INSERT INTO sport_sessions (id, student_id, status, started_at, ended_at)
        VALUES (?, ?, 'running', ?, NULL)
      `,
      [sessionId, req.auth.userId, startedAt]
    );
    res.json({
      sessionId,
      startedAt: toIso(startedAt),
      elapsedSeconds: 0
    });
  } catch (error) {
    next(error);
  }
});

app.get(`${API_PREFIX}/sport/active`, ensureAuthenticated, requireRole('student'), async (req, res, next) => {
  try {
    const activeSession = await queryOne(
      pool,
      `
        SELECT id, started_at
        FROM sport_sessions
        WHERE student_id = ? AND status = 'running'
        ORDER BY started_at DESC
        LIMIT 1
      `,
      [req.auth.userId]
    );
    if (!activeSession) {
      res.json(null);
      return;
    }

    const startedAtDate = new Date(activeSession.started_at);
    if (Number.isNaN(startedAtDate.getTime()) || nowDate().getTime() - startedAtDate.getTime() > 2 * 60 * 60 * 1000) {
      const resetStartedAt = nowDate();
      await pool.query(
        `
          UPDATE sport_sessions
          SET started_at = ?, ended_at = NULL, status = 'running'
          WHERE id = ?
        `,
        [resetStartedAt, activeSession.id]
      );
      res.json({
        sessionId: activeSession.id,
        startedAt: toIso(resetStartedAt),
        elapsedSeconds: 0
      });
      return;
    }

    const elapsedSeconds = Math.max(0, Math.floor((nowDate() - startedAtDate) / 1000));
    res.json({
      sessionId: activeSession.id,
      startedAt: toIso(startedAtDate),
      elapsedSeconds
    });
  } catch (error) {
    next(error);
  }
});

app.get(`${API_PREFIX}/sport/realtime/:sessionId`, ensureAuthenticated, async (_req, res, next) => {
  try {
    res.json({
      environment: {
        temperature: randomBetween(24, 28),
        humidity: randomBetween(52, 65),
        pressure: randomBetween(1006, 1013),
        light: randomBetween(300, 860)
      },
      devices: buildSportDeviceStatus().map((item) => ({
        ...item,
        actualOnline: item.online,
        online: false,
        accel: [randomBetween(2, 10), randomBetween(1, 9), randomBetween(3, 11)],
        gyro: [randomBetween(25, 88), randomBetween(20, 78), randomBetween(22, 82)],
        euler: [randomBetween(-20, 35), randomBetween(-15, 20), randomBetween(-18, 28)]
      }))
    });
  } catch (error) {
    next(error);
  }
});

app.get(`${API_PREFIX}/sport/action/:sessionId`, ensureAuthenticated, async (_req, res, next) => {
  try {
    res.json({
      action: pick(ACTION_POOL),
      score: randomBetween(76, 95),
      warning: pick(['节奏稳定', '提前引拍', '注意转髋', '脚步回位偏慢']),
      vibrationTag: pick(['轻提醒', '动作正常', '纠错提示'])
    });
  } catch (error) {
    next(error);
  }
});

app.post(`${API_PREFIX}/sport/end`, ensureAuthenticated, requireRole('student'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await ensureReportSchema(conn);
    const sessionId = String(req.body?.sessionId || '').trim();
    if (!sessionId) throw new ApiError(400, '当前训练会话不存在，请重新开始运动。');
    const endReason = normalizeEndReason(req.body?.endReason);
    const abortReasonRaw = String(req.body?.abortReason || '').trim();
    const abortReason = sanitizeReasonText(req.body?.abortReason);
    if (abortReasonRaw.length > 50) {
      throw new ApiError(400, '终止原因不能超过50字。');
    }
    if (endReason === 'aborted' && !abortReason) {
      throw new ApiError(400, '请填写异常终止原因。');
    }

    const session = await queryOne(
      conn,
      `
        SELECT id, student_id, status, started_at
        FROM sport_sessions
        WHERE id = ? AND student_id = ?
        LIMIT 1
      `,
      [sessionId, req.auth.userId]
    );
    if (!session) throw new ApiError(400, '当前训练会话不存在，请重新开始运动。');

    const endedAt = nowDate();
    const startedAt = session.started_at ? new Date(session.started_at) : endedAt;
    const measuredDurationSeconds = Math.max(
      0,
      Math.round((endedAt.getTime() - startedAt.getTime()) / 1000)
    );
    const draft = generateReportDraft(sessionId, req.auth.userId, endedAt);
    draft.startedAt = startedAt;
    draft.durationSeconds = measuredDurationSeconds > 0 ? measuredDurationSeconds : draft.durationSeconds;
    const adjustedStepMinutes = deriveTrendStepMinutes(draft.durationSeconds);
    const adjustedPointCount = deriveTrendPointCount(draft.durationSeconds, adjustedStepMinutes);
    draft.environmentTrend = makeTrend(draft.environment.temperature ?? 26, 2, adjustedPointCount);
    draft.pressureTrend = makeTrend(draft.environment.pressure ?? 1009, 4, adjustedPointCount);
    draft.lightTrend = makeTrend(draft.environment.light ?? 520, 120, adjustedPointCount);
    draft.endReason = endReason;
    draft.invalidReasonType = endReason === 'aborted' ? 'aborted' : 'none';
    draft.invalidReasonText = endReason === 'aborted' ? abortReason : '';
    const validity = deriveReportValidity({
      durationSeconds: draft.durationSeconds,
      endReason: draft.endReason,
      invalidReasonType: draft.invalidReasonType,
      invalidReasonText: draft.invalidReasonText
    });

    await conn.beginTransaction();

    await conn.query('UPDATE sport_sessions SET status = ?, ended_at = ? WHERE id = ?', ['completed', endedAt, sessionId]);

    await conn.query(
      `
        INSERT INTO system_counters (counter_key, counter_value, updated_at)
        VALUES ('report_seed', 1004, ?)
        ON DUPLICATE KEY UPDATE updated_at = VALUES(updated_at)
      `,
      [endedAt]
    );
    const counterRow = await queryOne(
      conn,
      'SELECT counter_value FROM system_counters WHERE counter_key = ? FOR UPDATE',
      ['report_seed']
    );
    const nextId = Number(counterRow?.counter_value || 1004);
    const reportId = `report_${nextId}`;
    await conn.query('UPDATE system_counters SET counter_value = ?, updated_at = ? WHERE counter_key = ?', [
      nextId + 1,
      endedAt,
      'report_seed'
    ]);

    await conn.query(
      `
        INSERT INTO reports (
          id, session_id, student_id, started_at, created_at, duration_seconds, total_score, total_hits,
          end_reason, is_valid, invalid_reason_type, invalid_reason_text,
          avg_heart_rate, max_heart_rate, avg_spo2, intensity,
          temperature, humidity, pressure, light, air_quality, ai_advice
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        reportId,
        sessionId,
        req.auth.userId,
        draft.startedAt,
        draft.createdAt,
        draft.durationSeconds,
        draft.totalScore,
        draft.totalHits,
        validity.endReason,
        validity.isValid ? 1 : 0,
        validity.invalidReasonType,
        validity.invalidReasonText,
        null,
        null,
        null,
        '',
        draft.environment.temperature,
        draft.environment.humidity,
        draft.environment.pressure,
        draft.environment.light,
        draft.environment.airQuality,
        draft.aiAdvice
      ]
    );

    for (let i = 0; i < draft.actions.length; i += 1) {
      const item = draft.actions[i];
      await conn.query(
        `
          INSERT INTO report_actions
            (report_id, display_order, action_name, action_count, avg_score, best_score, low_score)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        [reportId, i + 1, item.name, item.count, item.avgScore, item.bestScore, item.lowScore]
      );
    }

    for (let i = 0; i < draft.errors.length; i += 1) {
      const item = draft.errors[i];
      await conn.query(
        `
          INSERT INTO report_errors
            (report_id, display_order, error_label, error_count, advice)
          VALUES (?, ?, ?, ?, ?)
        `,
        [reportId, i + 1, item.label, item.count, item.advice]
      );
    }

    const trendGroups = [
      { type: 'temperature', points: draft.environmentTrend },
      { type: 'pressure', points: draft.pressureTrend },
      { type: 'light', points: draft.lightTrend }
    ];
    for (const group of trendGroups) {
      for (let i = 0; i < group.points.length; i += 1) {
        const item = group.points[i];
        await conn.query(
          `
            INSERT INTO report_trends (report_id, metric_type, point_order, point_label, point_value)
            VALUES (?, ?, ?, ?, ?)
          `,
          [reportId, group.type, i + 1, String(item.label), Number(item.value)]
        );
      }
    }

    await conn.commit();
    res.json({ msg: '分析中', reportId });
  } catch (error) {
    try {
      await conn.rollback();
    } catch (_e) {}
    next(error);
  } finally {
    conn.release();
  }
});

app.use((_req, _res, next) => {
  next(new ApiError(404, '接口不存在。'));
});

app.use((error, _req, res, _next) => {
  const status = Number(error?.status || 500);
  const message = String(error?.message || '服务器错误');
  if (status >= 500) {
    console.error('[api-error]', error);
  }
  res.status(status).json({ message });
});

async function bootstrap() {
  await queryOne(pool, 'SELECT 1 AS ok');
  app.listen(PORT, () => {
    console.log(`[api] listening on http://localhost:${PORT}${API_PREFIX}`);
    console.log(`[api] db => ${DB_CONFIG.user}@${DB_CONFIG.host}:${DB_CONFIG.port}/${DB_CONFIG.database}`);
  });
}

bootstrap().catch((error) => {
  console.error('[bootstrap] failed to start api server', error);
  process.exit(1);
});
