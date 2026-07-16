import request from '@/utils/request';
import { getTeacherStudentDetail, getTeacherStudents } from '@/utils/mock-db';

const useMock = import.meta.env.VITE_USE_MOCK !== 'false';

export async function fetchTeacherStudents(teacherId, filters = {}) {
  if (useMock) {
    return getTeacherStudents(teacherId, filters);
  }
  const { data } = await request.get('/teacher/students', { params: filters });
  return data;
}

export async function fetchTeacherStudentDetail(teacherId, studentId, reportFilters = {}) {
  if (useMock) {
    return getTeacherStudentDetail(teacherId, studentId, reportFilters);
  }
  const { data } = await request.get(`/teacher/students/${studentId}`, { params: reportFilters });
  return data;
}
