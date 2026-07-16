import request from '@/utils/request';
import {
  getUserInfo as getUserInfoMock,
  heartbeat as heartbeatMock,
  login as loginMock,
  logout as logoutMock,
  register as registerMock
} from '@/utils/mock-db';

const useMock = import.meta.env.VITE_USE_MOCK !== 'false';

export async function login(payload) {
  if (useMock) {
    return loginMock(payload);
  }
  const { data } = await request.post('/auth/login', payload);
  return data;
}

export async function register(payload) {
  if (useMock) {
    return registerMock(payload);
  }
  const { data } = await request.post('/auth/register', payload);
  return data;
}

export async function logout(payload = {}) {
  if (useMock) {
    return logoutMock(payload);
  }
  const { data } = await request.post('/auth/logout', payload);
  return data;
}

export async function heartbeat(sessionId) {
  if (useMock) {
    return heartbeatMock(sessionId);
  }
  const { data } = await request.post('/auth/heartbeat', { sessionId });
  return data;
}

export async function getUserInfo(userId) {
  if (useMock) {
    return getUserInfoMock(userId);
  }
  const { data } = await request.get('/user/info');
  return data;
}
