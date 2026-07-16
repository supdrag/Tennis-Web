<template>
  <div class="page">
    <div v-if="report" ref="reportOverviewRef">
      <ReportOverview :report="report">
        <template #actions>
          <button class="btn btn-secondary" :disabled="exporting" @click="exportReport">
            {{ exporting ? '导出中...' : '导出报告' }}
          </button>
          <button
            class="btn btn-danger feedback-trigger-btn"
            type="button"
            :disabled="feedbackDialog.submitting || report?.isValid === false"
            @click="openFeedbackDialog"
          >
            报告异常反馈
          </button>
          <button class="btn btn-primary" @click="drawerOpen = true">教师评语信箱</button>
        </template>
      </ReportOverview>
    </div>

    <div v-if="exportError" class="status-pill danger">{{ exportError }}</div>
    <ReportCommentDrawer v-model="drawerOpen" :comment="comment" />

    <ReasonConfirmDialog
      v-model="feedbackDialog.open"
      title="报告异常反馈"
      description="提交后该报告会立即标记为无效，且不可恢复。请填写原因（必填，最多50字）。"
      reason-label="异常原因"
      placeholder="例如：传感器脱落导致数据明显失真"
      confirm-text="确认反馈"
      submitting-text="提交中..."
      :countdown-seconds="3"
      :submitting="feedbackDialog.submitting"
      :remote-error="feedbackDialog.error"
      @cancel="closeFeedbackDialog"
      @confirm="submitInvalidFeedback"
    />
  </div>
</template>

<script setup>
import { onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { fetchReport, fetchReportComment, submitReportInvalidFeedback } from '@/api/report';
import ReportCommentDrawer from '@/components/ReportCommentDrawer.vue';
import ReportOverview from '@/components/ReportOverview.vue';
import ReasonConfirmDialog from '@/components/ReasonConfirmDialog.vue';
import { useSessionStore } from '@/store/session';
import { exportReportPdf } from '@/utils/report-pdf';

const route = useRoute();
const session = useSessionStore();
const report = ref(null);
const comment = ref(null);
const drawerOpen = ref(false);
const exporting = ref(false);
const exportError = ref('');
const reportOverviewRef = ref(null);
const feedbackDialog = reactive({
  open: false,
  error: '',
  submitting: false
});

async function loadData() {
  report.value = await fetchReport(route.params.id, session.user);
  comment.value = await fetchReportComment(route.params.id, session.user);
}

function openFeedbackDialog() {
  if (report.value?.isValid === false) return;
  feedbackDialog.open = true;
  feedbackDialog.error = '';
  feedbackDialog.submitting = false;
}

function closeFeedbackDialog() {
  feedbackDialog.open = false;
  feedbackDialog.error = '';
  feedbackDialog.submitting = false;
}

async function submitInvalidFeedback(reason) {
  feedbackDialog.error = '';
  feedbackDialog.submitting = true;
  try {
    await submitReportInvalidFeedback(route.params.id, { reason, userId: session.user?.id });
    await loadData();
    closeFeedbackDialog();
  } catch (error) {
    feedbackDialog.error = error?.message || '提交失败，请稍后重试。';
  } finally {
    feedbackDialog.submitting = false;
  }
}

async function exportReport() {
  if (!report.value) {
    return;
  }
  exporting.value = true;
  exportError.value = '';
  try {
    const chartCanvas = reportOverviewRef.value?.querySelector?.('.chart-box canvas');
    const chartDataUrl =
      chartCanvas && typeof chartCanvas.toDataURL === 'function' ? chartCanvas.toDataURL('image/png') : '';

    await exportReportPdf({
      report: report.value,
      commentText: comment.value?.text || '',
      studentName: session.user?.name || report.value?.studentName || '',
      chartDataUrl,
      saveMode: session.user?.pdfExportMode || 'browser-downloads'
    });
  } catch (error) {
    exportError.value = error?.message || '导出失败，请稍后重试。';
  } finally {
    exporting.value = false;
  }
}

watch(
  () => route.params.id,
  () => {
    loadData();
  }
);

onMounted(loadData);
</script>

<style scoped>
.feedback-trigger-btn {
  background: linear-gradient(135deg, #e96464, #cf4f4f);
  border-color: #be4646;
  color: #fff2b8;
}

.feedback-trigger-btn:hover:not(:disabled) {
  filter: brightness(1.05);
}
</style>
