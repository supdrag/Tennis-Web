<template>
  <div class="app-shell layout-shell">
    <aside class="sidebar panel">
      <div class="brand-block">
        <button
          class="brand-avatar"
          type="button"
          :disabled="!session.user?.id || isUploadingAvatar"
          :aria-busy="isUploadingAvatar ? 'true' : 'false'"
          aria-label="上传头像"
          @click="triggerAvatarSelect"
        >
          <img
            v-if="session.user?.avatarUrl"
            class="brand-avatar-img"
            :src="session.user.avatarUrl"
            alt="头像"
          />
          <span v-else class="brand-avatar-fallback">{{ userInitial }}</span>
        </button>
        <input
          ref="avatarInputRef"
          class="brand-avatar-input"
          type="file"
          accept="image/*"
          :disabled="!session.user?.id || isUploadingAvatar"
          @change="handleAvatarChange"
        />
        <div>
          <div class="brand-title">{{ session.user?.name }}</div>
          <p class="brand-subtitle">{{ session.isTeacher ? '教师教学管理台' : '学生训练控制台' }}</p>
          <p
            v-if="avatarInlineHint"
            class="brand-avatar-hint"
            :class="{ error: avatarFeedbackTone === 'error' }"
          >
            {{ avatarInlineHint }}
          </p>
        </div>
      </div>

      <div class="status-banner" :class="session.isTeacher ? 'teacher' : 'student'">
        <span class="status-pill" :class="session.isTeacher ? 'warning' : 'success'">
          {{ session.isTeacher ? '教师角色' : '学生角色' }}
        </span>
        <p>{{ roleSummary }}</p>
        <p
          v-if="avatarFeedback"
          class="status-note"
          :class="{ error: avatarFeedbackTone === 'error' }"
        >
          {{ avatarFeedback }}
        </p>
      </div>

      <nav class="nav-groups">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="nav-link"
          :class="{ active: route.path === item.to || route.path.startsWith(item.matchPrefix || `${item.to}/`) }"
        >
          <span class="nav-icon">{{ item.icon }}</span>
          <strong>{{ item.label }}</strong>
        </RouterLink>
      </nav>

      <div class="sidebar-foot">
        <div>
          <div class="user-name">{{ session.user?.name }}</div>
        </div>
        <button class="btn btn-secondary logout-btn" @click="handleLogout">退出登录</button>
      </div>
    </aside>

    <main class="content">
      <header class="content-top">
        <h1>{{ pageTitle }}</h1>
      </header>

      <section class="route-host">
        <RouterView v-slot="{ Component }">
          <Transition name="page-fade" mode="out-in">
            <component :is="Component" />
          </Transition>
        </RouterView>
      </section>
    </main>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSessionStore } from '@/store/session';
import { updateUserProfile } from '@/api/user';

const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const avatarInputRef = ref(null);
const isUploadingAvatar = ref(false);
const avatarFeedback = ref('');
const avatarFeedbackTone = ref('info'); // 'info' | 'error'

const studentNav = [
  { to: '/', label: '首页', icon: '首' },
  { to: '/history', label: '报告', icon: '报' },
  { to: '/class/join', label: '班级', icon: '班', matchPrefix: '/class' },
  { to: '/profile', label: '我的', icon: '我' }
];

const teacherNav = [
  { to: '/teacher', label: '首页', icon: '首' },
  { to: '/teacher/classes', label: '班级', icon: '班', matchPrefix: '/teacher/classes' },
  { to: '/teacher/students', label: '学生', icon: '生', matchPrefix: '/teacher/students' },
  { to: '/profile', label: '我的', icon: '我' }
];

const pageMap = {
  '/': {
    title: '学生首页'
  },
  '/monitor': {
    title: '实时训练'
  },
  '/history': {
    title: '历史报告'
  },
  '/class/join': {
    title: '加入班级'
  },
  '/class/applications': {
    title: '申请进度'
  },
  '/profile': {
    title: '个人设置'
  },
  '/teacher': {
    title: '教师首页'
  },
  '/teacher/classes': {
    title: '班级管理'
  },
  '/teacher/students': {
    title: '学生管理'
  }
};

const navItems = computed(() => (session.isTeacher ? teacherNav : studentNav));
const roleSummary = computed(() =>
  session.isTeacher
    ? '查看班级与学生报告'
    : '开始训练并查看报告'
);

const userInitial = computed(() => {
  const name = (session.user?.name || '').trim();
  return name ? name[0] : '?';
});

const avatarInlineHint = computed(() => {
  if (isUploadingAvatar.value) return '正在上传头像...';
  if (avatarFeedback.value && avatarFeedbackTone.value === 'error') return '头像更新失败';
  return '';
});

const pageTitle = computed(() => {
  if (route.path.startsWith('/teacher/reports/')) {
    return '学生报告点评';
  }
  if (route.path.startsWith('/teacher/classes/') && route.path.endsWith('/applications')) {
    return '班级申请审核';
  }
  if (route.path.startsWith('/teacher/classes/')) {
    return '班级详情';
  }
  if (route.path.startsWith('/teacher/students/')) {
    return '学生详情';
  }
  if (route.path.startsWith('/report/')) {
    return '单次运动报告';
  }
  return pageMap[route.path]?.title || '训练空间';
});

async function handleLogout() {
  await session.signOut();
  router.push('/login');
}

function triggerAvatarSelect() {
  if (!session.user?.id || isUploadingAvatar.value) return;
  avatarInputRef.value?.click?.();
}

function fileToDataUrl(fileOrBlob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
    reader.readAsDataURL(fileOrBlob);
  });
}

function getBase64ByteLength(dataUrl) {
  if (typeof dataUrl !== 'string') return 0;
  const commaIndex = dataUrl.indexOf(',');
  if (commaIndex === -1) return 0;
  const base64 = dataUrl.slice(commaIndex + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e instanceof Error ? e : new Error('Failed to load image'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => {
    if (!canvas?.toBlob) return resolve(null);
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

function isQuotaOrStorageOverflowError(error) {
  const name = error?.name || error?.constructor?.name || '';
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
    return true;
  }
  const code = error?.code;
  if (code === 22 || code === 1014) {
    return true;
  }

  const message = String(error?.message ?? '').toLowerCase();
  if (!message) return false;
  if (message.includes('quota') && (message.includes('exceed') || message.includes('reached'))) {
    return true;
  }
  if (message.includes('storage') && message.includes('exceed')) {
    return true;
  }
  return false;
}

async function compressAvatarToDataUrl(file) {
  // 512px avatar keeps sidebar UI sharp while limiting storage/bandwidth.
  const MAX_DIM = 512;
  const OUT_TYPE = 'image/jpeg';
  const OUT_QUALITY = 0.86;

  const img = await loadImageFromFile(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) throw new Error('无法读取图片尺寸。');

  const scale = Math.min(1, MAX_DIM / Math.max(srcW, srcH));
  const dstW = Math.max(1, Math.round(srcW * scale));
  const dstH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = dstW;
  canvas.height = dstH;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('浏览器不支持图片处理。');

  // Ensure deterministic background when converting to JPEG.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, dstW, dstH);
  ctx.drawImage(img, 0, 0, dstW, dstH);

  const blob = await canvasToBlob(canvas, OUT_TYPE, OUT_QUALITY);
  if (blob) {
    return await fileToDataUrl(blob);
  }
  // Fallback path (older browsers): may be larger but still size-checked later.
  return canvas.toDataURL(OUT_TYPE, OUT_QUALITY);
}

async function handleAvatarChange(event) {
  const input = event?.target;
  const file = input?.files?.[0];

  try {
    if (isUploadingAvatar.value) return;
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      avatarFeedbackTone.value = 'error';
      avatarFeedback.value = '请选择图片文件（image/*）。';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      avatarFeedbackTone.value = 'error';
      avatarFeedback.value = '图片大小不能超过 10MB。';
      return;
    }
    if (!session.user?.id) return;

    isUploadingAvatar.value = true;
    avatarFeedbackTone.value = 'info';
    avatarFeedback.value = '正在处理并上传头像...';

    const avatarUrl = await compressAvatarToDataUrl(file);
    const encodedBytes = getBase64ByteLength(avatarUrl);
    if (encodedBytes > 10 * 1024 * 1024) {
      avatarFeedbackTone.value = 'error';
      avatarFeedback.value = '图片处理后仍超过 10MB，请换一张更小的图片。';
      return;
    }

    await updateUserProfile({ avatarUrl });
    await session.refreshProfile();

    avatarFeedbackTone.value = 'info';
    avatarFeedback.value = '头像已更新。';
  } catch (err) {
    const message = isQuotaOrStorageOverflowError(err)
      ? '当前环境存储空间不足，请选择更小图片'
      : err?.message || '头像更新失败，请稍后重试。';
    avatarFeedbackTone.value = 'error';
    avatarFeedback.value = message;
  } finally {
    isUploadingAvatar.value = false;
    if (input) input.value = '';
  }
}
</script>

<style scoped>
.layout-shell {
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  gap: 22px;
  padding: 20px;
}

.sidebar {
  position: sticky;
  top: 20px;
  height: calc(100vh - 40px);
  padding: 22px;
  display: grid;
  gap: 20px;
  overflow: auto;
  overscroll-behavior: contain;
  background:
    linear-gradient(180deg, rgba(255, 253, 241, 0.95), rgba(245, 252, 240, 0.93)),
    radial-gradient(circle at top right, rgba(126, 200, 227, 0.16), transparent 44%);
}

.brand-block {
  display: flex;
  gap: 14px;
  align-items: center;
}

.brand-avatar {
  width: 64px;
  height: 64px;
  border-radius: 20px;
  display: grid;
  place-items: center;
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 900;
  color: #fff;
  background: linear-gradient(145deg, var(--brand), var(--mint-deep));
  box-shadow: 0 12px 24px rgba(122, 203, 121, 0.2);
  border: 0;
  padding: 0;
  cursor: pointer;
  overflow: hidden;
}

.brand-avatar:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.brand-avatar:focus-visible {
  outline: 3px solid rgba(126, 200, 227, 0.55);
  outline-offset: 3px;
}

.brand-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.brand-avatar-fallback {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  font-family: var(--font-display);
  font-size: 1.35rem;
  font-weight: 900;
  letter-spacing: 0.02em;
}

.brand-avatar-input {
  display: none;
}

.brand-avatar-hint {
  margin: 8px 0 0;
  font-size: 0.92rem;
  color: var(--text-soft);
}

.brand-avatar-hint.error {
  color: #b42318;
}

.brand-title {
  font-family: var(--font-display);
  font-size: 1.1rem;
  font-weight: 800;
}

.brand-subtitle {
  margin: 6px 0 0;
  color: var(--text-soft);
}

.status-banner {
  border-radius: 20px;
  padding: 16px;
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.74);
}

.status-banner.student {
  background:
    linear-gradient(135deg, rgba(122, 203, 121, 0.16), rgba(255, 255, 255, 0.8));
}

.status-banner.teacher {
  background:
    linear-gradient(135deg, rgba(255, 214, 107, 0.18), rgba(255, 255, 255, 0.82));
}

.status-banner p {
  margin: 10px 0 0;
  color: var(--text-soft);
  line-height: 1.5;
}

.status-note {
  margin: 10px 0 0;
  font-size: 0.95rem;
  color: var(--text-soft);
}

.status-note.error {
  color: #b42318;
}

.nav-groups {
  display: grid;
  gap: 10px;
  align-content: start;
}

.nav-link {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 12px 14px;
  border-radius: 16px;
  transition: background 0.18s ease, transform 0.18s ease, border-color 0.18s ease;
  border: 1px solid transparent;
  font-weight: 700;
}

.nav-link:hover,
.nav-link.active {
  background: rgba(255, 255, 255, 0.9);
  border-color: var(--line);
  transform: translateX(2px);
}

.nav-icon {
  flex: none;
  width: 34px;
  height: 34px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  font-size: 0.9rem;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(140deg, var(--brand), var(--sky-deep));
}

.sidebar-foot {
  margin-top: auto;
  display: grid;
  gap: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}

.user-name {
  margin-top: 2px;
  font-size: 1.15rem;
  font-weight: 800;
}

.logout-btn {
  background: linear-gradient(135deg, rgba(255, 232, 232, 0.96), rgba(255, 214, 214, 0.92));
  border-color: rgba(203, 84, 84, 0.24);
  color: #8f2d2d;
}

.logout-btn:hover {
  background: linear-gradient(135deg, rgba(255, 222, 222, 0.98), rgba(255, 203, 203, 0.94));
}

.content {
  display: grid;
  gap: 22px;
  min-width: 0;
}

.content-top {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
  padding: 8px 8px 0;
}

.content-top h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(1.6rem, 1.4vw + 1rem, 2.35rem);
}

.route-host {
  min-width: 0;
}

.page-fade-enter-active,
.page-fade-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}

.page-fade-enter-from,
.page-fade-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@media (max-width: 1120px) {
  .layout-shell {
    grid-template-columns: 1fr;
  }

  .sidebar {
    position: static;
    height: auto;
    overflow: visible;
  }

  .content-top {
    flex-direction: column;
  }
}

@media (max-width: 640px) {
  .layout-shell {
    padding: 14px;
  }
}
</style>
