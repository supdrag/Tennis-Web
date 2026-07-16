<template>
  <div class="page">
    <SectionCard
      title="班级申请进度"
      subtitle="展示邀请码申请记录、审核状态和对应班级。"
      eyebrow="Applications"
    >
      <div v-if="applications.length" class="list">
        <div v-for="item in applications" :key="item.id" class="list-card application-card">
          <div class="application-meta">
            <strong>{{ item.className || '未知班级' }}</strong>
            <div class="subtle">教师：{{ item.teacherName || '未知教师' }}</div>
            <div class="subtle">当前班级人数：{{ Number(item.classStudentCount || 0) }} 人</div>
            <div class="subtle">申请时间：{{ formatDateTime(item.createdAt) }}</div>
          </div>
          <span class="status-pill" :class="statusClass(item.status)">
            {{ statusText(item.status) }}
          </span>
        </div>
      </div>
      <div v-else class="list-card empty-state">
        <strong>当前无记录</strong>
      </div>
    </SectionCard>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { fetchMyApplications } from '@/api/classroom';
import SectionCard from '@/components/SectionCard.vue';
import { useSessionStore } from '@/store/session';
import { formatDateTime } from '@/utils/format';

const session = useSessionStore();
const applications = ref([]);

function statusText(status) {
  return {
    pending: '待回复',
    approved: '已同意',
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

onMounted(async () => {
  applications.value = await fetchMyApplications(session.user.id);
  await session.refreshProfile();
});
</script>

<style scoped>
.application-card {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
}

.application-meta {
  display: grid;
  gap: 4px;
}

.empty-state {
  min-height: 68px;
  display: grid;
  align-items: center;
}

@media (max-width: 720px) {
  .application-card {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
