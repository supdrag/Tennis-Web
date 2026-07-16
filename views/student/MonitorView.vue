<template>
  <div class="page">
    <SectionCard
      title="训练控制"
      subtitle=""
      eyebrow=""
    >
      <div class="monitor-top">
        <div class="timer-box">
          <span class="subtle">当前计时</span>
          <strong>{{ formatDuration(elapsedSeconds) }}</strong>
          <div class="subtle" role="status" aria-live="polite" aria-atomic="true">{{ statusText }}</div>
        </div>

        <div class="monitor-actions">
          <div class="action-item">
            <button
              class="circle-btn circle-btn--start"
              type="button"
              aria-label="开始运动"
              @click="handleStart"
              :disabled="running || loadingAction"
            >
              <img class="circle-btn__img" src="/imgs/start.png" alt="" />
            </button>
            <div class="action-label">开始运动</div>
          </div>

          <div class="action-item">
            <button
              class="circle-btn circle-btn--end"
              type="button"
              aria-label="结束运动"
              @click="handleEnd"
              :disabled="!running || loadingAction"
            >
              <img class="circle-btn__img" src="/imgs/rest.png" alt="" />
            </button>
            <div class="action-label" aria-live="polite" aria-atomic="true">
              {{ loadingAction ? '生成报告中...' : '结束运动' }}
            </div>
          </div>

          <div class="action-item action-item--danger">
            <button
              class="danger-btn"
              type="button"
              aria-label="异常终止"
              @click="openAbortDialog"
              :disabled="!running || loadingAction"
            >
              异常终止
            </button>
            <div class="action-label action-label--danger">仅事故场景使用</div>
          </div>
        </div>
      </div>

      <div v-if="actionError" class="status-pill danger start-error-tip" role="alert">
        {{ actionError }}
      </div>

      <div class="chip-list">
        <span class="chip">当前动作 {{ action.action || '--' }}</span>
        <span class="chip">即时得分 {{ action.score || '--' }}</span>
        <span class="chip">{{ action.warning || '等待实时结果' }}</span>
        <span class="chip">{{ action.vibrationTag || '动作反馈待更新' }}</span>
      </div>
    </SectionCard>

    <div class="two-column">
      <SectionCard
        title="实时设备数据"
        subtitle=""
        eyebrow=""
      >
        <DeviceGrid :devices="displayedDevices" mode="monitor" />
      </SectionCard>

      <SectionCard
        title="环境数据"
        subtitle=""
        eyebrow=""
      >
        <div class="env-panel">
          <div class="env-metric">
            <span class="env-metric__label">温度</span>
            <strong class="env-metric__value">{{ snapshot.environment?.temperature ?? '--' }}</strong>
            <span class="env-metric__unit">°C</span>
          </div>
          <div class="env-metric">
            <span class="env-metric__label">湿度</span>
            <strong class="env-metric__value">{{ snapshot.environment?.humidity ?? '--' }}</strong>
            <span class="env-metric__unit">%</span>
          </div>
          <div class="env-metric">
            <span class="env-metric__label">气压</span>
            <strong class="env-metric__value">{{ snapshot.environment?.pressure ?? '--' }}</strong>
            <span class="env-metric__unit">hPa</span>
          </div>
          <div class="env-metric">
            <span class="env-metric__label">光照</span>
            <strong class="env-metric__value">{{ snapshot.environment?.light ?? '--' }}</strong>
            <span class="env-metric__unit">lx</span>
          </div>
        </div>
        <div class="env-note subtle">
          实时显示当前训练场地的环境测量值，训练结束后再进入报告页查看动作回放与完整分析。
        </div>
      </SectionCard>
    </div>

    <ReasonConfirmDialog
      v-model="abortDialog.open"
      title="异常终止确认"
      description="请填写原因（必填，最多50字）。倒计时结束后才能确认终止。"
      reason-label="终止原因"
      placeholder="例如：膝关节不适，需要立即停止训练"
      confirm-text="确认终止"
      submitting-text="终止中..."
      :countdown-seconds="3"
      :submitting="abortDialog.submitting"
      :remote-error="abortDialog.error"
      @cancel="closeAbortDialog"
      @confirm="confirmAbortEnd"
    />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { fetchDeviceStatus } from '@/api/dashboard';
import { endSport, fetchActiveSportSession, startSport } from '@/api/sport';
import DeviceGrid from '@/components/DeviceGrid.vue';
import ReasonConfirmDialog from '@/components/ReasonConfirmDialog.vue';
import SectionCard from '@/components/SectionCard.vue';
import { useSessionStore } from '@/store/session';
import { connectRealtimeFeed } from '@/utils/mqtt';
import { formatDuration } from '@/utils/format';

const session = useSessionStore();
const router = useRouter();
const devices = ref([]);
const action = reactive({
  action: '',
  score: '',
  warning: '',
  vibrationTag: ''
});
const snapshot = reactive({
  devices: [],
  environment: null
});

const displayedDevices = computed(() => {
  const realtime = snapshot.devices;
  if (Array.isArray(realtime) && realtime.length > 0) {
    return realtime;
  }
  return Array.isArray(devices.value) ? devices.value : [];
});

const running = ref(false);
const loadingAction = ref(false);
const sessionId = ref('');
const elapsedSeconds = ref(0);
const statusText = ref('尚未开始训练');
const actionError = ref('');
const abortDialog = reactive({
  open: false,
  error: '',
  submitting: false
});
let timerId;
let feedConnection;

async function loadDevices() {
  const data = await fetchDeviceStatus();
  devices.value = data.devices;
}

function hasOfflineDevices(input) {
  if (!Array.isArray(input) || input.length === 0) {
    return false;
  }
  return input.some((item) => item?.online === false);
}

function startTimer() {
  stopTimer();
  timerId = window.setInterval(() => {
    elapsedSeconds.value += 1;
  }, 1000);
}

function stopTimer() {
  if (timerId) {
    window.clearInterval(timerId);
    timerId = null;
  }
}

function stopFeed() {
  feedConnection?.disconnect();
  feedConnection = null;
}

function startRealtimeFeed() {
  stopFeed();
  feedConnection = connectRealtimeFeed({
    onFrame(frame) {
      snapshot.devices = Array.isArray(frame.devices) ? frame.devices : [];
      snapshot.environment = frame.environment;
    },
    onAction(payload) {
      Object.assign(action, payload);
    }
  });
}

function applyRunningState(payload = {}) {
  sessionId.value = String(payload.sessionId || '');
  elapsedSeconds.value = Math.max(0, Math.floor(Number(payload.elapsedSeconds) || 0));
  running.value = Boolean(sessionId.value);
  statusText.value = running.value ? '训练进行中' : '尚未开始训练';
  if (running.value) {
    startTimer();
    startRealtimeFeed();
  } else {
    stopTimer();
    stopFeed();
  }
}

async function handleStart() {
  loadingAction.value = true;
  try {
    actionError.value = '';
    await loadDevices();
    if (hasOfflineDevices(devices.value)) {
      actionError.value = '设备状态异常，无法开始运动，请先检查设备连接情况。';
      statusText.value = '设备状态异常，无法开始运动';
      return;
    }
    const result = await startSport(session.user.id);
    actionError.value = '';
    applyRunningState(result);
  } catch (error) {
    actionError.value = error?.message || '开始运动失败，请稍后重试。';
    statusText.value = running.value ? '训练进行中' : '尚未开始训练';
  } finally {
    loadingAction.value = false;
  }
}

async function handleEnd() {
  if (!sessionId.value) {
    return;
  }
  loadingAction.value = true;
  try {
    statusText.value = '训练已结束，正在生成报告';
    const result = await endSport(session.user.id, sessionId.value, { endReason: 'normal' });
    running.value = false;
    sessionId.value = '';
    stopTimer();
    stopFeed();
    router.push(`/report/${result.reportId}`);
  } catch (error) {
    // If ending fails, keep the session/timer/feed state as-is and roll back the status text.
    statusText.value = running.value ? '训练进行中' : '尚未开始训练';
    throw error;
  } finally {
    loadingAction.value = false;
  }
}

function openAbortDialog() {
  if (!running.value || loadingAction.value) return;
  abortDialog.open = true;
  abortDialog.error = '';
  abortDialog.submitting = false;
}

function closeAbortDialog() {
  abortDialog.open = false;
  abortDialog.error = '';
  abortDialog.submitting = false;
}

async function confirmAbortEnd(reason) {
  abortDialog.error = '';
  if (!sessionId.value) {
    abortDialog.error = '当前没有进行中的训练。';
    return;
  }

  abortDialog.submitting = true;
  loadingAction.value = true;
  try {
    statusText.value = '训练异常终止，正在生成记录';
    const result = await endSport(session.user.id, sessionId.value, {
      endReason: 'aborted',
      abortReason: reason
    });
    closeAbortDialog();
    running.value = false;
    sessionId.value = '';
    stopTimer();
    stopFeed();
    router.push(`/report/${result.reportId}`);
  } catch (error) {
    abortDialog.error = error?.message || '异常终止失败，请稍后重试。';
    statusText.value = running.value ? '训练进行中' : '尚未开始训练';
  } finally {
    abortDialog.submitting = false;
    loadingAction.value = false;
  }
}

onMounted(async () => {
  await loadDevices();
  try {
    const active = await fetchActiveSportSession(session.user.id);
    if (active?.sessionId) {
      applyRunningState(active);
    }
  } catch (_error) {
    // Active session recovery is best-effort and should not block monitor page.
  }
});

onBeforeUnmount(() => {
  stopTimer();
  stopFeed();
});
</script>

<style scoped>
.monitor-top {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  align-items: center;
  margin-bottom: 18px;
}

.timer-box {
  display: grid;
  gap: 8px;
}

.timer-box strong {
  font-family: var(--font-display);
  font-size: 2.6rem;
}

.monitor-actions {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  align-items: flex-start;
}

.start-error-tip {
  margin-bottom: 14px;
}

.action-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  min-width: 96px;
}

.action-item--danger {
  min-width: 120px;
  align-items: flex-start;
}

.circle-btn {
  width: 72px;
  height: 72px;
  border-radius: 999px;
  border: none;
  display: grid;
  place-items: center;
  background: rgba(200, 223, 84, 0.34);
  box-shadow:
    0 18px 34px rgba(0, 0, 0, 0.12),
    0 0 0 1px rgba(0, 0, 0, 0.06) inset;
  cursor: pointer;
  transition: transform 120ms ease, box-shadow 120ms ease, background 120ms ease;
  -webkit-tap-highlight-color: transparent;
}

.circle-btn--start {
  background: linear-gradient(135deg, rgba(246, 223, 104, 0.96), rgba(201, 220, 82, 0.92));
  box-shadow:
    0 18px 34px rgba(157, 144, 34, 0.28),
    0 0 0 1px rgba(126, 126, 22, 0.16) inset;
}

.circle-btn--end {
  background: linear-gradient(135deg, rgba(230, 210, 96, 0.95), rgba(169, 194, 68, 0.9));
  box-shadow:
    0 18px 34px rgba(126, 134, 34, 0.26),
    0 0 0 1px rgba(98, 116, 24, 0.2) inset;
}

.circle-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow:
    0 22px 42px rgba(0, 0, 0, 0.14),
    0 0 0 1px rgba(0, 0, 0, 0.08) inset;
}

.circle-btn:active:not(:disabled) {
  transform: translateY(0px) scale(0.99);
}

.circle-btn:focus-visible {
  outline: 3px solid rgba(36, 148, 191, 0.55);
  outline-offset: 3px;
}

.circle-btn:disabled {
  opacity: 0.45;
  filter: grayscale(0.35);
  cursor: not-allowed;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.06) inset;
  transform: none;
}

.circle-btn__img {
  width: 44px;
  height: 44px;
  object-fit: contain;
}

.action-label {
  font-size: 0.95rem;
  color: var(--text-soft);
  text-align: center;
  line-height: 1.1;
}

.action-label--danger {
  color: #8f2d2d;
  font-size: 0.82rem;
}

.danger-btn {
  border: 1px solid rgba(176, 46, 46, 0.45);
  border-radius: 10px;
  padding: 8px 10px;
  font-size: 0.84rem;
  font-weight: 700;
  color: #ffffff;
  background: linear-gradient(135deg, #c94242, #9e2525);
  cursor: pointer;
}

.danger-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.env-panel {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.env-metric {
  display: grid;
  gap: 8px;
  padding: 18px;
  border-radius: 18px;
  background:
    linear-gradient(180deg, rgba(255, 245, 181, 0.72), rgba(255, 255, 255, 0.88));
  border: 1px solid rgba(194, 173, 82, 0.18);
}

.env-metric__label {
  font-size: 0.9rem;
  color: var(--text-soft);
}

.env-metric__value {
  font-family: var(--font-display);
  font-size: 2rem;
  line-height: 1;
  color: #1f4f7d;
}

.env-metric__unit {
  font-size: 0.88rem;
  color: var(--text-soft);
}

.env-note {
  margin-top: 14px;
  padding: 14px 16px;
  border-radius: 16px;
  background: rgba(126, 200, 227, 0.12);
}

@media (max-width: 720px) {
  .monitor-top {
    flex-direction: column;
    align-items: flex-start;
  }

  .monitor-actions {
    width: 100%;
  }

  .action-item {
    min-width: 92px;
  }

  .env-panel {
    grid-template-columns: 1fr;
  }
}
</style>
