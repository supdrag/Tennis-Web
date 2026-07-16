import request from '@/utils/request';
import {
  applyToClass as applyToClassMock,
  createTeacherClass as createTeacherClassMock,
  getClassApplications as getClassApplicationsMock,
  getMyApplications as getMyApplicationsMock,
  getMyClass as getMyClassMock,
  getTeacherClassDetail as getTeacherClassDetailMock,
  getTeacherClasses as getTeacherClassesMock,
  reviewClassApplication as reviewClassApplicationMock
} from '@/utils/mock-db';

const useMock = import.meta.env.VITE_USE_MOCK !== 'false';

export async function applyToClass(studentId, inviteCode) {
  if (useMock) {
    return applyToClassMock(studentId, inviteCode);
  }
  const { data } = await request.post('/class/apply', { inviteCode });
  return data;
}

export async function fetchMyClass(studentId) {
  if (useMock) {
    return getMyClassMock(studentId);
  }
  const { data } = await request.get('/class/my');
  return data;
}

export async function fetchMyApplications(studentId) {
  if (useMock) {
    return getMyApplicationsMock(studentId);
  }
  const { data } = await request.get('/class/applications');
  return data;
}

export async function fetchTeacherClasses(teacherId) {
  if (useMock) {
    return getTeacherClassesMock(teacherId);
  }
  const { data } = await request.get('/teacher/classes');
  return data;
}

export async function createTeacherClass(teacherId, payload) {
  if (useMock) {
    return createTeacherClassMock(teacherId, payload);
  }
  const { data } = await request.post('/teacher/classes', payload);
  return data;
}

export async function fetchTeacherClassDetail(teacherId, classId) {
  if (useMock) {
    return getTeacherClassDetailMock(teacherId, classId);
  }
  const { data } = await request.get(`/teacher/classes/${classId}`);
  return data;
}

export async function fetchClassApplications(teacherId, classId) {
  if (useMock) {
    return getClassApplicationsMock(teacherId, classId);
  }
  const { data } = await request.get(`/teacher/classes/${classId}/applications`);
  return data;
}

export async function reviewClassApplication(teacherId, classId, applicationId, status) {
  if (useMock) {
    return reviewClassApplicationMock(teacherId, classId, applicationId, status);
  }
  const { data } = await request.post(
    `/teacher/classes/${classId}/applications/${applicationId}/${status === 'approved' ? 'approve' : 'reject'}`
  );
  return data;
}
