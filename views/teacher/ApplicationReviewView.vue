<template>
  <div class="page">
    <SectionCard
      title="入班申请审核"
      subtitle="教师审核通过后，学生进入本班级的可见数据范围。"
      eyebrow="Review"
    >
      <div class="list">
        <div v-for="item in applications" :key="item.id" class="list-card review-card">
          <div>
            <strong>{{ item.studentName }}</strong>
            <div class="subtle">{{ formatDateTime(item.createdAt) }}</div>
          </div>

          <div class="review-actions">
            <span class="status-pill" :class="statusClass(item.status)">{{ statusText(item.status) }}</span>
            <button
              v-if="item.status === 'pending'"
              class="btn btn-soft"
              @click="handleReview(item.id, 'approved')"
            >
              通过
            </button>
            <button
              v-if="item.status === 'pending'"
              class="btn btn-secondary"
              @click="handleReview(item.id, 'rejected')"
            >
              拒绝
            </button>
          </div>
        </div>
      </div>
    </SectionCard>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { fetchClassApplications, reviewClassApplication } from '@/api/classroom';
import SectionCard from '@/components/SectionCard.vue';
import { useSessionStore } from '@/store/session';
import { formatDateTime } from '@/utils/format';

const route = useRoute();
const session = useSessionStore();
const applications = ref([]);

function statusText(status) {
  return {
    pending: '待审核',
    approved: '已通过',
    rejected: '已拒绝'
  }[status] || status;
}

function statusClass(status) {
  return {
    pending: 'warning',
    approved: 'success',
    rejected: 'danger'
  }[status] || 'warning';
}

async function loadData() {
  applications.value = await fetchClassApplications(session.user.id, route.params.classId);
}

async function handleReview(applicationId, status) {
  await reviewClassApplication(session.user.id, route.params.classId, applicationId, status);
  await loadData();
}

watch(
  () => route.params.classId,
  () => {
    loadData();
  }
);

onMounted(loadData);
</script>

<style scoped>
.review-card {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
}

.review-actions {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}

@media (max-width: 720px) {
  .review-card {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
