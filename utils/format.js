export function formatDateTime(value) {
  if (!value) {
    return '--';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '--';
  }

  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

export function formatDuration(seconds = 0) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatOnlineDuration(seconds) {
  if (seconds == null || seconds === '' || Number.isNaN(Number(seconds))) {
    return '--';
  }

  const totalSeconds = Math.max(0, Math.floor(Number(seconds)));
  if (totalSeconds === 0) {
    return '0 秒';
  }

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  const parts = [];
  if (hours > 0) {
    parts.push(`${hours} 小时`);
    parts.push(`${minutes} 分`);
    parts.push(`${secs} 秒`);
    return parts.join(' ');
  }

  if (minutes > 0) {
    parts.push(`${minutes} 分`);
  }
  parts.push(`${secs} 秒`);
  return parts.join(' ');
}

export function formatMinutes(seconds = 0) {
  const totalSeconds = Number(seconds);
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return '0 分钟';
  }
  return `${Math.max(1, Math.round(totalSeconds / 60))} 分钟`;
}

export function formatScore(value = 0) {
  return `${Math.round(value)} 分`;
}

export function formatPercent(value = 0) {
  return `${Math.round(value * 100)}%`;
}

export function classStatusText(status) {
  const map = {
    none: '未加入班级',
    pending: '待教师审核',
    approved: '已加入班级',
    rejected: '申请被拒绝'
  };
  return map[status] || '状态未知';
}

export function formatClockTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '--:--';
  }
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
