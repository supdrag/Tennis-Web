<template>
  <div class="page">
    <SectionCard
      v-if="classInfo"
      :title="classInfo.name"
      subtitle="班级详情聚合邀请码、学生列表与近期训练状态。"
      eyebrow="Class Detail"
    >
      <template #actions>
        <RouterLink class="btn btn-secondary" :to="`/teacher/classes/${route.params.classId}/applications`">
          审核申请
        </RouterLink>
      </template>

      <div class="class-detail-top">
        <div class="list-card">
          <strong>邀请码</strong>
          <div class="mono">{{ classInfo.inviteCode }}</div>
        </div>
        <div class="list-card">
          <strong>班级人数</strong>
          <div>{{ classInfo.students.length }} 人</div>
        </div>
        <div class="list-card">
          <strong>待审核申请</strong>
          <div>{{ classInfo.pendingCount }} 条</div>
        </div>
      </div>

      <div class="list">
        <RouterLink
          v-for="student in classInfo.students"
          :key="student.id"
          class="list-card class-student"
          :to="`/teacher/students/${student.id}`"
        >
          <div>
            <strong>{{ student.name }}</strong>
            <div class="subtle">{{ student.headline }}</div>
          </div>
          <div class="subtle">
            最近报告：
            {{ student.latestReport ? formatDateTime(student.latestReport.createdAt) : '暂无' }}
          </div>
        </RouterLink>
      </div>
    </SectionCard>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { fetchTeacherClassDetail } from '@/api/classroom';
import SectionCard from '@/components/SectionCard.vue';
import { useSessionStore } from '@/store/session';
import { formatDateTime } from '@/utils/format';

const route = useRoute();
const session = useSessionStore();
const classInfo = ref(null);

async function loadData() {
  classInfo.value = await fetchTeacherClassDetail(session.user.id, route.params.classId);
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
.class-detail-top {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 18px;
}

.class-student {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
}

@media (max-width: 860px) {
  .class-detail-top {
    grid-template-columns: 1fr;
  }

  .class-student {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
