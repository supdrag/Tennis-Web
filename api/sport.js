import request from '@/utils/request';
import {
  endSport as endSportMock,
  getActiveSportSession as getActiveSportSessionMock,
  getRealtimeAction as getRealtimeActionMock,
  getRealtimeFrame as getRealtimeFrameMock,
  startSport as startSportMock
} from '@/utils/mock-db';

const useMock = import.meta.env.VITE_USE_MOCK !== 'false';

export async function startSport(studentId) {
  if (useMock) {
    return startSportMock(studentId);
  }
  const { data } = await request.post('/sport/start', { userId: studentId });
  return data;
}

export async function fetchActiveSportSession(studentId) {
  if (useMock) {
    return getActiveSportSessionMock(studentId);
  }
  const { data } = await request.get('/sport/active');
  return data;
}

export async function endSport(studentId, sessionId, options = {}) {
  const payload = {
    sessionId,
    endReason: options.endReason || 'normal',
    abortReason: options.abortReason || ''
  };
  if (useMock) {
    return endSportMock(studentId, sessionId, payload);
  }
  const { data } = await request.post('/sport/end', payload);
  return data;
}

export async function fetchRealtimeFrame(sessionId) {
  if (useMock) {
    return getRealtimeFrameMock(sessionId);
  }
  const { data } = await request.get(`/sport/realtime/${sessionId}`);
  return data;
}

export async function fetchRealtimeAction(sessionId) {
  if (useMock) {
    return getRealtimeActionMock(sessionId);
  }
  const { data } = await request.get(`/sport/action/${sessionId}`);
  return data;
}
