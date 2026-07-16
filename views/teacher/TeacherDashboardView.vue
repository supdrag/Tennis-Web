<template>
  <div class="page">
    <SectionCard
      title="教师工作总览"
      subtitle="把班级、学生、待审核申请和近期报告聚合到首页。"
      eyebrow="Teacher"
    >
      <div class="metrics-grid">
        <StatCard
          v-for="item in dashboard.stats"
          :key="item.label"
          :label="item.label"
          :value="item.value"
          :hint="item.hint"
          accent="linear-gradient(135deg, var(--gold), var(--sky-deep))"
        />
      </div>
    </SectionCard>

    <div class="two-column">
      <SectionCard
        title="待审核申请"
        subtitle="学生通过邀请码申请加入班级后，会集中出现在这里。"
        eyebrow="Pending"
      >
        <div class="list">
          <RouterLink
            v-for="item in dashboard.pendingApplications"
            :key="item.id"
            class="list-card"
            :to="`/teacher/classes/${item.classId}/applications`"
          >
            <strong>{{ item.studentName }}</strong>
            <div class="subtle">{{ item.className }} · {{ formatDateTime(item.createdAt) }}</div>
          </RouterLink>
          <div v-if="!dashboard.pendingApplications.length" class="list-card">
            <strong>暂无待审核申请</strong>
            <div class="subtle">当前班级中没有新的学生入班请求。</div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="近期报告"
        subtitle="教师只看自己班级内学生的数据。"
        eyebrow="Recent Reports"
      >
        <div class="list">
          <RouterLink
            v-for="item in dashboard.recentReports"
            :key="item.id"
            class="list-card"
            :to="`/teacher/reports/${item.id}`"
          >
            <strong>{{ item.studentName }}</strong>
            <div class="subtle">{{ formatDateTime(item.createdAt) }} · 得分 {{ item.totalScore }}</div>
          </RouterLink>
        </div>
      </SectionCard>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive } from 'vue';
import { fetchTeacherDashboard } from '@/api/dashboard';
import SectionCard from '@/components/SectionCard.vue';
import StatCard from '@/components/StatCard.vue';
import { useSessionStore } from '@/store/session';
import { formatDateTime } from '@/utils/format';

const session = useSessionStore();
const dashboard = reactive({
  stats: [],
  pendingApplications: [],
  recentReports: []
});

onMounted(async () => {
  const data = await fetchTeacherDashboard(session.user.id);
  dashboard.stats = data.stats;
  dashboard.pendingApplications = data.pendingApplications;
  dashboard.recentReports = data.recentReports;
});
</script>
