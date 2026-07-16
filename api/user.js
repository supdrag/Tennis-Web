import request from '@/utils/request';
import {
  changeUserPassword as changeUserPasswordMock,
  getLatestUserSession as getLatestUserSessionMock,
  updateUserProfile as updateUserProfileMock
} from '@/utils/mock-db';
import { SESSION_STORAGE_KEY } from '@/store/session';

const useMock = import.meta.env.VITE_USE_MOCK !== 'false';

function resolveMockUserIdOrThrow() {
  if (typeof window === 'undefined') {
    throw new Error('未登录或登录状态已失效，请重新登录。');
  }
  const raw = window.localStorage?.getItem?.(SESSION_STORAGE_KEY);
  if (!raw) {
    throw new Error('未登录或登录状态已失效，请重新登录。');
  }

  let data = null;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    throw new Error('未登录或登录状态已失效，请重新登录。');
  }

  const userId = data?.user?.id || '';
  if (!userId) {
    throw new Error('未登录或登录状态已失效，请重新登录。');
  }
  return userId;
}

export async function updateUserProfile(payload) {
  if (useMock) {
    const userId = resolveMockUserIdOrThrow();
    return updateUserProfileMock(userId, payload);
  }
  const { data } = await request.patch('/user/profile', payload || {});
  return data;
}

export async function changeUserPassword(oldPassword, newPassword) {
  if (useMock) {
    const userId = resolveMockUserIdOrThrow();
    return changeUserPasswordMock(userId, oldPassword, newPassword);
  }
  const { data } = await request.post('/user/password/change', { oldPassword, newPassword });
  return data;
}

export async function getLatestUserSession() {
  if (useMock) {
    const userId = resolveMockUserIdOrThrow();
    return getLatestUserSessionMock(userId);
  }
  const { data } = await request.get('/user/sessions/latest');
  return data;
}
