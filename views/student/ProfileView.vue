<template>
  <div class="page">
    <div class="two-column">
      <SectionCard
        title="账号资料"
        subtitle=""
        eyebrow=""
      >
        <div class="form-grid">
          <div class="field">
            <label>用户名</label>
            <input :value="session.user?.username || ''" disabled />
          </div>
          <div class="field">
            <label>角色</label>
            <input :value="roleText" disabled />
          </div>
          <div class="field">
            <label>手机号</label>
            <input
              v-model.trim="phone"
              placeholder="可留空，或填写 +8613712345678"
              inputmode="tel"
              autocomplete="tel"
            />
          </div>
          <div class="field">
            <label>PDF 导出位置</label>
            <select v-model="pdfExportMode">
              <option value="browser-downloads">浏览器默认下载目录</option>
              <option value="save-as-dialog">每次导出时选择保存位置</option>
            </select>
          </div>
          <div class="list-card export-path-card">
            <strong>报告导出路径信息</strong>
            <div class="subtle">{{ exportPathInfoText }}</div>
            <div v-if="pdfExportMode === 'save-as-dialog' && !supportsSavePicker" class="status-pill warning">
              当前浏览器不支持路径选择器，将回落到默认下载目录。
            </div>
          </div>

          <div class="actions-row">
            <button
              class="btn btn-primary"
              type="button"
              :disabled="profileLoading || !session.user?.id"
              @click="submitProfile"
            >
              {{ profileLoading ? '保存中...' : '保存' }}
            </button>
            <span
              v-if="profileStatus.message"
              class="status-pill"
              :class="profileStatus.type"
            >
              {{ profileStatus.message }}
            </span>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="登录记录"
        subtitle=""
        eyebrow=""
      >
        <div class="list">
          <div class="list-card">
            <strong>最近登录时间</strong>
            <div class="subtle">{{ formatDateTime(latestSession?.lastLoginAt) }}</div>
          </div>
          <div class="list-card">
            <strong>在线时长</strong>
            <div class="subtle">{{ formatOnlineDuration(latestSession?.onlineSeconds) }}</div>
          </div>
          <div v-if="sessionStatus.message" class="list-card">
            <span class="status-pill" :class="sessionStatus.type">{{ sessionStatus.message }}</span>
          </div>
        </div>
      </SectionCard>
    </div>

    <SectionCard
      title="安全中心"
      subtitle=""
      eyebrow=""
    >
      <div class="form-grid">
        <div class="field">
          <label>旧密码</label>
          <input
            v-model="oldPassword"
            type="password"
            placeholder="请输入旧密码"
            autocomplete="current-password"
          />
        </div>
        <div class="field">
          <label>新密码</label>
          <input
            v-model="newPassword"
            type="password"
            placeholder="不少于 6 位"
            autocomplete="new-password"
          />
        </div>
        <div class="field">
          <label>确认新密码</label>
          <input
            v-model="confirmPassword"
            type="password"
            placeholder="再次输入新密码"
            autocomplete="new-password"
          />
        </div>

        <div class="actions-row">
          <button
            class="btn btn-primary"
            type="button"
            :disabled="passwordLoading || !session.user?.id"
            @click="submitPassword"
          >
            {{ passwordLoading ? '提交中...' : '修改密码' }}
          </button>
          <span
            v-if="passwordStatus.message"
            class="status-pill"
            :class="passwordStatus.type"
          >
            {{ passwordStatus.message }}
          </span>
        </div>
      </div>
    </SectionCard>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import SectionCard from '@/components/SectionCard.vue';
import { useSessionStore } from '@/store/session';
import { changeUserPassword, getLatestUserSession, updateUserProfile } from '@/api/user';
import { formatDateTime, formatOnlineDuration } from '@/utils/format';

const session = useSessionStore();

const roleText = computed(() => {
  const role = session.user?.role;
  if (role === 'teacher') return '教师';
  if (role === 'student') return '学生';
  return role ? String(role) : '--';
});

const phone = ref('');
const pdfExportMode = ref('browser-downloads');
const profileLoading = ref(false);
const profileStatus = ref({ type: '', message: '' });

const oldPassword = ref('');
const newPassword = ref('');
const confirmPassword = ref('');
const passwordLoading = ref(false);
const passwordStatus = ref({ type: '', message: '' });

const latestSession = ref(null);
const sessionStatus = ref({ type: '', message: '' });
const supportsSavePicker = typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function';
const PDF_EXPORT_MODE_SET = new Set(['browser-downloads', 'save-as-dialog']);

const exportPathInfoText = computed(() => {
  if (pdfExportMode.value === 'save-as-dialog') {
    return '每次点击“导出报告”时，系统会弹出保存位置选择窗口。';
  }
  return '报告将导出到浏览器默认下载目录（由浏览器设置决定）。';
});

function toStatus(type, message) {
  return { type, message };
}

function normalizeErrorMessage(error) {
  const msg = error?.response?.data?.message ?? error?.message ?? '';
  return String(msg || '操作失败，请稍后重试。');
}

function validatePhone(value) {
  const v = String(value ?? '').trim();
  if (!v) return { ok: true, value: '' };
  const ok = /^\+?\d{6,20}$/.test(v);
  if (!ok) {
    return { ok: false, message: '手机号格式不正确，应为可选 + 加 6-20 位数字。' };
  }
  return { ok: true, value: v };
}

async function submitProfile() {
  profileStatus.value = toStatus('', '');

  const check = validatePhone(phone.value);
  if (!check.ok) {
    profileStatus.value = toStatus('danger', check.message);
    return;
  }

  if (!session.user?.id) {
    profileStatus.value = toStatus('danger', '未登录或会话已失效。');
    return;
  }
  if (!PDF_EXPORT_MODE_SET.has(pdfExportMode.value)) {
    profileStatus.value = toStatus('danger', 'PDF 导出位置配置无效，请重新选择。');
    return;
  }

  profileLoading.value = true;
  try {
    await updateUserProfile({
      phone: check.value,
      pdfExportMode: pdfExportMode.value
    });

    try {
      await session.refreshProfile();
      phone.value = session.user?.phone ?? check.value;
      pdfExportMode.value = session.user?.pdfExportMode || pdfExportMode.value;
      profileStatus.value = toStatus('success', '已保存账号资料。');
    } catch (error) {
      // Data persisted, but local session failed to refresh (network/transient issues).
      phone.value = check.value;
      pdfExportMode.value = pdfExportMode.value || 'browser-downloads';
      profileStatus.value = toStatus('warning', '资料已保存，页面同步稍后重试。');
    }
  } catch (error) {
    profileStatus.value = toStatus('danger', normalizeErrorMessage(error));
  } finally {
    profileLoading.value = false;
  }
}

function validatePasswordInputs() {
  const oldValue = String(oldPassword.value ?? '');
  const newValue = String(newPassword.value ?? '');
  const confirmValue = String(confirmPassword.value ?? '');

  if (!oldValue || /^\s+$/.test(oldValue)) {
    return { ok: false, message: '请输入旧密码。' };
  }
  if (!newValue || /^\s+$/.test(newValue)) {
    return { ok: false, message: '请输入新密码。' };
  }
  if (newValue.length < 6) {
    return { ok: false, message: '新密码长度至少为 6 位。' };
  }
  if (newValue !== confirmValue) {
    return { ok: false, message: '两次输入的新密码不一致。' };
  }
  return { ok: true };
}

async function submitPassword() {
  passwordStatus.value = toStatus('', '');

  const check = validatePasswordInputs();
  if (!check.ok) {
    passwordStatus.value = toStatus('danger', check.message);
    return;
  }

  if (!session.user?.id) {
    passwordStatus.value = toStatus('danger', '未登录或会话已失效。');
    return;
  }

  passwordLoading.value = true;
  try {
    await changeUserPassword(oldPassword.value, newPassword.value);
    oldPassword.value = '';
    newPassword.value = '';
    confirmPassword.value = '';
    passwordStatus.value = toStatus('success', '密码已更新。');
  } catch (error) {
    passwordStatus.value = toStatus('danger', normalizeErrorMessage(error));
  } finally {
    passwordLoading.value = false;
  }
}

async function loadLatestSession() {
  sessionStatus.value = toStatus('warning', '登录记录加载中...');
  latestSession.value = null;
  if (!session.user?.id) {
    sessionStatus.value = toStatus('danger', '未登录或会话已失效。');
    return;
  }

  try {
    const result = await getLatestUserSession();
    latestSession.value = result;
    sessionStatus.value = toStatus('', '');
  } catch (error) {
    sessionStatus.value = toStatus('danger', normalizeErrorMessage(error));
  }
}

onMounted(() => {
  phone.value = session.user?.phone ?? '';
  pdfExportMode.value = session.user?.pdfExportMode || 'browser-downloads';
  loadLatestSession();
});
</script>

<style scoped>
.actions-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.export-path-card {
  grid-column: 1 / -1;
  display: grid;
  gap: 8px;
}
</style>
