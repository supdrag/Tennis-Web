<template>
  <div class="page">
    <SectionCard
      title="欢迎回来"
    >
      <div class="hero-banner">
        <div>
          <h3>{{ session.user?.name }}</h3>
          <p class="subtle">
            当前状态：{{ classStatusText(session.user?.classStatus) }}
            <span v-if="session.user?.className"> · {{ session.user.className }}</span>
          </p>
        </div>

        <div class="hero-actions">
          <RouterLink class="btn btn-primary hero-start-btn" to="/monitor">开始运动</RouterLink>
        </div>
      </div>

      <div class="metrics-grid">
        <StatCard
          v-for="item in dashboard.stats"
          :key="item.label"
          :label="item.label"
          :value="item.value"
          :hint="item.hint"
        />
      </div>
    </SectionCard>

    <div class="two-column">
      <SectionCard
        title="设备状态"
      >
        <DeviceGrid :devices="devices" mode="dashboard" />
      </SectionCard>

      <SectionCard
        title="最近运动报告"
      >
        <div v-if="dashboard.recentReports.length" class="latest-list">
          <div v-for="item in dashboard.recentReports" :key="item.id" class="latest-card">
            <div class="latest-score">{{ item.totalScore }}</div>
            <div class="latest-info">
              <div class="latest-info-top">
                <strong>{{ formatDateTime(item.createdAt) }}</strong>
                <RouterLink class="btn btn-soft latest-open-btn" :to="`/report/${item.id}`">打开报告</RouterLink>
              </div>
              <div class="subtle">
                时长 {{ formatMinutes(item.durationSeconds) }} · 击球 {{ item.totalHits }} 次
              </div>
            </div>
          </div>
        </div>
        <div v-else class="list-card">
          <strong>还没有报告</strong>
          <div class="subtle">开始一次训练后，结束运动即可生成训练报告。</div>
        </div>
      </SectionCard>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { fetchDeviceStatus, fetchStudentDashboard } from '@/api/dashboard';
import { fetchActiveSportSession } from '@/api/sport';
import DeviceGrid from '@/components/DeviceGrid.vue';
import SectionCard from '@/components/SectionCard.vue';
import StatCard from '@/components/StatCard.vue';
import { useSessionStore } from '@/store/session';
import { classStatusText, formatDateTime, formatMinutes } from '@/utils/format';

const session = useSessionStore();
const router = useRouter();
const devices = ref([]);
const dashboard = reactive({
  stats: [],
  recentReports: []
});

function toRecentReports(payload) {
  const source = Array.isArray(payload?.recentReports)
    ? payload.recentReports
    : Array.isArray(payload?.reports)
      ? payload.reports
      : payload?.latestReport
        ? [payload.latestReport]
        : [];

  return source
    .filter(Boolean)
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);
}

async function loadData() {
  const userId = session.user?.id ?? null;
  if (userId == null) {
    return;
  }

  try {
    const activeSession = await fetchActiveSportSession(userId);
    if (activeSession?.sessionId) {
      await router.replace('/monitor');
      return;
    }

    const [dashboardData, deviceData] = await Promise.all([
      fetchStudentDashboard(userId),
      fetchDeviceStatus()
    ]);
    dashboard.stats = dashboardData.stats;
    dashboard.recentReports = toRecentReports(dashboardData);
    devices.value = deviceData.devices;
  } catch (error) {
    console.error('[DashboardView] loadData failed', error);
    dashboard.stats = [];
    dashboard.recentReports = [];
    devices.value = [];
  }

  try {
    await session.refreshProfile();
  } catch (error) {
    // Profile refresh is non-critical for initial dashboard rendering.
  }
}

onMounted(loadData);
</script>

<style scoped>
.hero-banner {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  align-items: center;
  margin-bottom: 24px;
}

.hero-banner h3 {
  margin: 0 0 6px;
  font-family: var(--font-display);
  font-size: 2rem;
}

.hero-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.hero-start-btn {
  min-height: 52px;
  padding: 12px 26px;
  font-size: 1.08rem;
  font-weight: 700;
  color: #ffffff;
}

.hero-start-btn:visited {
  color: #ffffff;
}

.latest-card {
  display: grid;
  grid-template-columns: 62px 1fr;
  gap: 12px;
  align-items: center;
  padding: 10px 12px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(255, 214, 107, 0.18), rgba(126, 200, 227, 0.16));
}

.latest-list {
  display: grid;
  gap: 12px;
}

.latest-score {
  width: 62px;
  height: 62px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  color: var(--text);
  font-size: 1.35rem;
  font-weight: 800;
  background: linear-gradient(135deg, var(--brand), var(--sky));
  box-shadow: inset 0 0 0 1px rgba(24, 55, 34, 0.14);
}

.latest-info {
  display: grid;
  gap: 6px;
}

.latest-info-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.latest-info strong {
  font-size: 0.92rem;
  line-height: 1.25;
}

.latest-info .subtle {
  font-size: 0.84rem;
  line-height: 1.25;
}

.latest-open-btn {
  min-width: 86px;
  min-height: 30px;
  padding: 5px 10px;
  font-size: 0.8rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  white-space: nowrap;
}

@media (max-width: 720px) {
  .hero-banner {
    flex-direction: column;
    align-items: flex-start;
  }

  .latest-card {
    grid-template-columns: 1fr;
  }
}
</style>
