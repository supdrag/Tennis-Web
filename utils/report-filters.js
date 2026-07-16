const HOUR_PATTERN = /^\d{4}-\d{2}-\d{2}-\d{2}$/;
const DATETIME_LOCAL_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function normalizeHourInput(value) {
  const input = String(value || '').trim();
  if (!input) {
    return '';
  }
  if (HOUR_PATTERN.test(input)) {
    return input;
  }
  if (DATETIME_LOCAL_PATTERN.test(input)) {
    const [datePart, timePart] = input.split('T');
    const hourPart = timePart.split(':')[0];
    return `${datePart}-${hourPart}`;
  }
  return '';
}

function parseHourToTimestamp(value, isUpperBound = false) {
  const input = normalizeHourInput(value);
  if (!input) {
    return null;
  }
  if (!HOUR_PATTERN.test(input)) {
    return null;
  }
  const [yearText, monthText, dayText, hourText] = input.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const date = new Date(year, month - 1, day, hour, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour
  ) {
    return null;
  }
  const time = date.getTime();
  if (!Number.isFinite(time)) {
    return null;
  }
  return isUpperBound ? time + 60 * 60 * 1000 - 1 : time;
}

function parseRangeInput(value, label) {
  const input = String(value || '').trim();
  if (!input) {
    return { valid: true, min: null, max: null };
  }
  const match = input.match(/^\s*(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!match) {
    return { valid: false, message: `${label}格式需为“起始值-结束值”，例如 70-90。` };
  }
  const min = Number(match[1]);
  const max = Number(match[2]);
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { valid: false, message: `${label}区间必须是数字。` };
  }
  if (min > max) {
    return { valid: false, message: `${label}起始值不能大于结束值。` };
  }
  return { valid: true, min, max };
}

export function validateReportFilters(filters) {
  const createdAtFromRaw = String(filters.createdAtFrom || '').trim();
  const createdAtToRaw = String(filters.createdAtTo || '').trim();
  const createdAtFrom = normalizeHourInput(createdAtFromRaw);
  const createdAtTo = normalizeHourInput(createdAtToRaw);

  if (createdAtFromRaw && !createdAtFrom) {
    return { valid: false, message: '开始时间无效，请通过时间选择器选择。' };
  }
  if (createdAtToRaw && !createdAtTo) {
    return { valid: false, message: '结束时间无效，请通过时间选择器选择。' };
  }

  const createdAtFromMs = parseHourToTimestamp(createdAtFrom, false);
  const createdAtToMs = parseHourToTimestamp(createdAtTo, true);
  if (createdAtFrom && createdAtFromMs == null) {
    return { valid: false, message: '开始时间无效，请检查年月日时。' };
  }
  if (createdAtTo && createdAtToMs == null) {
    return { valid: false, message: '结束时间无效，请检查年月日时。' };
  }
  if (createdAtFromMs != null && createdAtToMs != null && createdAtFromMs > createdAtToMs) {
    return { valid: false, message: '开始时间不能晚于结束时间。' };
  }

  const payload = {};
  if (createdAtFrom) {
    payload.createdAtFrom = createdAtFrom;
  }
  if (createdAtTo) {
    payload.createdAtTo = createdAtTo;
  }

  const scoreRange = parseRangeInput(filters.scoreRange, '分数区间');
  if (!scoreRange.valid) {
    return { valid: false, message: scoreRange.message };
  }
  if (scoreRange.min != null) {
    payload.scoreMin = scoreRange.min;
  }
  if (scoreRange.max != null) {
    payload.scoreMax = scoreRange.max;
  }

  const durationRange = parseRangeInput(filters.durationRange, '运动时长区间');
  if (!durationRange.valid) {
    return { valid: false, message: durationRange.message };
  }
  if (durationRange.min != null) {
    payload.durationMinMinutes = durationRange.min;
  }
  if (durationRange.max != null) {
    payload.durationMaxMinutes = durationRange.max;
  }

  const totalHitsRange = parseRangeInput(filters.totalHitsRange, '击球次数区间');
  if (!totalHitsRange.valid) {
    return { valid: false, message: totalHitsRange.message };
  }
  if (totalHitsRange.min != null) {
    payload.totalHitsMin = totalHitsRange.min;
  }
  if (totalHitsRange.max != null) {
    payload.totalHitsMax = totalHitsRange.max;
  }

  return { valid: true, message: '', payload };
}
