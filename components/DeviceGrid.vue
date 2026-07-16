<template>
  <div
    class="device-grid"
    :class="{
      'device-grid--dashboard': mode === 'dashboard',
      'device-grid--monitor': mode === 'monitor'
    }"
    >
      <article
        v-for="device in orderedDevices"
        :key="device.nodeId"
        class="device-card"
        :class="{ offline: !device.online }"
      >
        <div class="device-head">
          <strong class="device-name">{{ device.name }}</strong>
          <span class="status-pill" :class="device.online ? 'success' : 'danger'">
            {{ device.online ? '在线' : '离线' }}
          </span>
        </div>

        <div v-if="mode === 'monitor'" class="device-metrics device-metrics--monitor">
          <span>加速度 {{ formatVector(device.accel) }}</span>
          <span>角速度 {{ formatVector(device.gyro) }}</span>
          <span>欧拉角 {{ formatVector(device.euler) }}</span>
        </div>
    </article>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  devices: {
    type: Array,
    default: () => []
  },
  mode: {
    type: String,
    default: 'default'
  }
});

function devicePriority(name) {
  const text = String(name || '');
  if (text.includes('腕')) return 0;
  if (text.includes('脚')) return 1;
  return 2;
}

const orderedDevices = computed(() =>
  [...props.devices].sort((a, b) => {
    const byGroup = devicePriority(a?.name) - devicePriority(b?.name);
    if (byGroup !== 0) return byGroup;
    return Number(a?.nodeId || 0) - Number(b?.nodeId || 0);
  })
);

function formatVector(input) {
  if (!Array.isArray(input) || input.length === 0) {
    return '--';
  }
  return input.map((item) => Number(item ?? 0)).join(' / ');
}
</script>

<style scoped>
.device-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 14px;
}

.device-card {
  padding: 18px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.84);
  border: 1px solid var(--line);
}

.device-card.offline {
  background: rgba(255, 248, 246, 0.94);
}

.device-grid--dashboard {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.device-grid--dashboard .device-card {
  padding: 22px;
  min-height: 112px;
  border-radius: 22px;
}

.device-grid--monitor {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.device-grid--monitor .device-card {
  padding: 24px;
  min-height: 186px;
  border-radius: 22px;
}

.device-head {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  align-items: center;
  margin-bottom: 14px;
}

.device-name {
  font-size: 1.16rem;
  color: #123c79;
  letter-spacing: 0.01em;
}

.device-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  font-weight: 700;
}

.device-metrics--monitor {
  grid-template-columns: 1fr;
  gap: 12px;
}

@media (max-width: 720px) {
  .device-grid--dashboard,
  .device-grid--monitor {
    grid-template-columns: 1fr;
  }
}
</style>
