<template>
  <div class="page">
    <div v-if="report" ref="reportOverviewRef">
      <ReportOverview :report="report" show-student>
        <template #actions>
          <button class="btn btn-secondary" :disabled="exporting" @click="handleExport">
            {{ exporting ? '导出中...' : '导出报告' }}
          </button>
          <span class="status-pill warning">教师点评页</span>
        </template>
      </ReportOverview>
    </div>

    <div v-if="exportError" class="status-pill danger">{{ exportError }}</div>
    <SectionCard
      v-if="report"
      title="教师正式评语"
      subtitle=""
      eyebrow=""
    >
      <form class="form-grid" @submit.prevent="handleSave">
        <div class="field">
          <label for="comment">评语内容</label>
          <textarea
            id="comment"
            v-model.trim="commentText"
            placeholder="从总体表现、问题总结、训练建议三个角度给出正式评语"
          ></textarea>
        </div>

        <div class="comment-meta subtle">
          <span v-if="report.teacherComment">最近更新：{{ formatDateTime(report.teacherComment.updatedAt) }}</span>
          <span>学生可在报告页查看这条评语。</span>
        </div>

        <button class="btn btn-primary" type="submit">保存评语</button>
      </form>
    </SectionCard>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { fetchReport, saveTeacherComment } from '@/api/report';
import ReportOverview from '@/components/ReportOverview.vue';
import SectionCard from '@/components/SectionCard.vue';
import { useSessionStore } from '@/store/session';
import { exportReportPdf } from '@/utils/report-pdf';
import { formatDateTime } from '@/utils/format';

const route = useRoute();
const session = useSessionStore();
const report = ref(null);
const commentText = ref('');
const exporting = ref(false);
const exportError = ref('');
const reportOverviewRef = ref(null);

async function loadData() {
  report.value = await fetchReport(route.params.reportId, session.user);
  commentText.value = report.value.teacherComment?.text || '';
}

async function handleSave() {
  const saved = await saveTeacherComment(route.params.reportId, session.user.id, commentText.value);
  report.value.teacherComment = saved;
}

async function handleExport() {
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
      commentText: report.value.teacherComment?.text || '',
      studentName: report.value.studentName || '',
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
  () => route.params.reportId,
  () => {
    loadData();
  }
);

onMounted(loadData);
</script>

<style scoped>
.comment-meta {
  display: grid;
  gap: 8px;
}
</style>
