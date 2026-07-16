import request from '@/utils/request';
import {
  getReport as getReportMock,
  getReportComment as getReportCommentMock,
  getReportHistory as getReportHistoryMock,
  saveReportComment as saveReportCommentMock,
  submitReportInvalidFeedback as submitReportInvalidFeedbackMock
} from '@/utils/mock-db';

const useMock = import.meta.env.VITE_USE_MOCK !== 'false';

export async function fetchReport(reportId, currentUser) {
  if (useMock) {
    return getReportMock(reportId, currentUser);
  }
  const { data } = await request.get(`/report/${reportId}`);
  return data;
}

export async function fetchReportHistory(currentUser, filters = {}) {
  if (useMock) {
    return getReportHistoryMock(currentUser, filters);
  }
  const { data } = await request.get('/report/history', { params: filters });
  return data;
}

export async function fetchReportComment(reportId, currentUser) {
  if (useMock) {
    return getReportCommentMock(reportId, currentUser);
  }
  const { data } = await request.get(`/report/${reportId}/comment`);
  return data;
}

export async function saveTeacherComment(reportId, teacherId, text) {
  if (useMock) {
    return saveReportCommentMock(reportId, teacherId, text);
  }
  const { data } = await request.post(`/teacher/reports/${reportId}/comment`, { text });
  return data;
}

export async function submitReportInvalidFeedback(reportId, payload = {}) {
  if (useMock) {
    return submitReportInvalidFeedbackMock(reportId, payload.userId, payload.reason);
  }
  const { data } = await request.post(`/report/${reportId}/invalid-feedback`, payload);
  return data;
}
