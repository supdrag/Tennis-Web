import request from '@/utils/request';
import { getDeviceStatus as getDeviceStatusMock, getStudentDashboard, getTeacherDashboard } from '@/utils/mock-db';

const useMock = import.meta.env.VITE_USE_MOCK !== 'false';

export async function fetchDeviceStatus() {
  if (useMock) {
    return getDeviceStatusMock();
  }
  const { data } = await request.get('/device/status');
  return data;
}

export async function fetchStudentDashboard(userId) {
  if (useMock) {
    return getStudentDashboard(userId);
  }
  const { data } = await request.get('/dashboard/student');
  return data;
}

export async function fetchTeacherDashboard(userId) {
  if (useMock) {
    return getTeacherDashboard(userId);
  }
  const { data } = await request.get('/dashboard/teacher');
  return data;
}
