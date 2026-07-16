<template>
  <div class="auth-page">
    <section
      class="auth-panel panel"
      :class="[`auth-panel--${form.role}`, { 'auth-panel--jelly': panelJellyActive }]"
    >
      <div class="auth-head">
        <h1>智能网球助教</h1>
        <img class="panel-logo" src="/imgs/logo.png" alt="" />
      </div>

      <form class="form-grid" @submit.prevent="handleSubmit">
        <fieldset class="role-switch">
          <legend class="sr-only">选择登录身份</legend>
          <div class="role-grid" role="radiogroup" aria-label="选择登录身份">
            <div class="role-option">
              <input
                id="role-student"
                class="role-radio"
                type="radio"
                name="role"
                value="student"
                v-model="form.role"
              />
              <label class="role-btn role-btn-student" for="role-student">
                <span class="role-label">学生登录</span>
                <img class="role-icon" src="/imgs/student.png" alt="" />
              </label>
            </div>

            <div class="role-option">
              <input
                id="role-teacher"
                class="role-radio"
                type="radio"
                name="role"
                value="teacher"
                v-model="form.role"
              />
              <label class="role-btn role-btn-teacher" for="role-teacher">
                <span class="role-label">教师登录</span>
                <img class="role-icon" src="/imgs/teacher.png" alt="" />
              </label>
            </div>
          </div>
        </fieldset>

        <div class="field">
          <label for="username">用户名</label>
          <input
            id="username"
            v-model.trim="form.username"
            name="username"
            autocomplete="username"
            required
            placeholder="请输入用户名"
          />
        </div>

        <div class="field">
          <label for="password">密码</label>
          <input
            id="password"
            v-model.trim="form.password"
            type="password"
            name="password"
            autocomplete="current-password"
            required
            placeholder="输入密码"
          />
        </div>

        <div v-if="error" class="status-pill danger" role="alert">{{ error }}</div>

        <button class="btn btn-primary" type="submit" :disabled="session.loading">
          {{ session.loading ? '登录中...' : '登录' }}
        </button>
      </form>

      <div class="auth-links">
        <span>还没有账号？</span>
        <RouterLink to="/register">立即注册</RouterLink>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useSessionStore, resolveHomePath } from '@/store/session';

const router = useRouter();
const session = useSessionStore();
const error = ref('');
const form = reactive({
  role: 'student',
  username: '',
  password: ''
});
const panelJellyActive = ref(false);
let jellyTimer = null;

watch(
  () => form.role,
  () => {
    panelJellyActive.value = false;
    requestAnimationFrame(() => {
      panelJellyActive.value = true;
      if (jellyTimer) clearTimeout(jellyTimer);
      jellyTimer = setTimeout(() => {
        panelJellyActive.value = false;
      }, 860);
    });
  }
);

onBeforeUnmount(() => {
  if (jellyTimer) clearTimeout(jellyTimer);
});

function normalizeLoginError(err) {
  const candidates = [
    err?.response?.data?.message,
    err?.response?.data?.error?.message,
    err?.response?.data?.error,
    err?.message
  ];

  for (const candidate of candidates) {
    const value =
      typeof candidate === 'string'
        ? candidate
        : candidate instanceof String
          ? candidate.valueOf()
          : '';
    if (typeof value === 'string' && value.trim()) return value.trim();
  }

  return '登录失败，请稍后重试。';
}

async function handleSubmit() {
  error.value = '';
  if (!form.username || !form.password) {
    error.value = '请输入用户名和密码';
    return;
  }
  try {
    const user = await session.signIn({
      role: form.role,
      username: form.username,
      password: form.password
    });
    router.push(resolveHomePath(user.role));
  } catch (err) {
    error.value = normalizeLoginError(err);
  }
}
</script>

<style scoped>
.auth-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 20px;
  position: relative;
  isolation: isolate;
}

.auth-page::before {
  content: '';
  position: absolute;
  inset: 0;
  background: url('/imgs/face.png') center / cover no-repeat;
  opacity: 0.7;
  filter: saturate(1.05) contrast(1.01) brightness(1.06);
  z-index: -2;
}

.auth-page::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background:
    radial-gradient(circle at 20% 10%, rgba(253, 219, 85, 0.3), transparent 60%),
    radial-gradient(circle at 85% 25%, rgba(132, 224, 255, 0.28), transparent 60%),
    linear-gradient(180deg, rgba(19, 69, 88, 0.3), rgba(14, 58, 78, 0.4));
}

.auth-panel {
  width: min(460px, 100%);
  padding: 30px;
  display: grid;
  gap: 22px;
  position: relative;
  border: 1px solid rgba(132, 173, 62, 0.5);
  background:
    radial-gradient(circle at 16% 10%, rgba(248, 237, 133, 0.4), transparent 52%),
    radial-gradient(circle at 86% 22%, rgba(187, 230, 112, 0.28), transparent 58%),
    linear-gradient(180deg, rgba(246, 241, 151, 0.98), rgba(174, 226, 108, 0.94));
  box-shadow:
    0 20px 60px rgba(0, 0, 0, 0.32),
    0 2px 0 rgba(255, 255, 255, 0.34) inset;
  backdrop-filter: blur(8px);
  transition:
    background 220ms ease,
    border-color 220ms ease,
    box-shadow 220ms ease;
  transform-origin: center;
  will-change: transform;
}

.auth-panel--jelly {
  animation: panel-jelly-hit 820ms cubic-bezier(0.18, 0.86, 0.26, 1) 1;
}

@keyframes panel-jelly-hit {
  0% {
    transform: scale(1);
  }

  16% {
    transform: scale(1.09);
  }

  31% {
    transform: scale(0.955);
  }

  47% {
    transform: scale(1.045);
  }

  62% {
    transform: scale(0.983);
  }

  76% {
    transform: scale(1.02);
  }

  90% {
    transform: scale(0.993);
  }

  100% {
    transform: scale(1);
  }
}

.auth-panel--student {
  border-color: rgba(132, 173, 62, 0.5);
  background:
    radial-gradient(circle at 16% 10%, rgba(248, 237, 133, 0.4), transparent 52%),
    radial-gradient(circle at 86% 22%, rgba(187, 230, 112, 0.28), transparent 58%),
    linear-gradient(180deg, rgba(246, 241, 151, 0.98), rgba(174, 226, 108, 0.94));
}

.auth-panel--teacher {
  border-color: rgba(22, 93, 58, 0.62);
  background:
    radial-gradient(circle at 20% 8%, rgba(141, 206, 149, 0.18), transparent 48%),
    radial-gradient(circle at 84% 26%, rgba(82, 152, 105, 0.16), transparent 58%),
    linear-gradient(180deg, rgba(53, 131, 88, 0.96), rgba(23, 95, 59, 0.95));
  box-shadow:
    0 22px 64px rgba(0, 0, 0, 0.35),
    0 2px 0 rgba(231, 252, 237, 0.2) inset;
}

.auth-panel--teacher .auth-head h1,
.auth-panel--teacher .auth-links span,
.auth-panel--teacher :deep(label) {
  color: rgba(240, 253, 244, 0.95);
}

.auth-panel--teacher .auth-links a {
  color: rgba(232, 251, 237, 0.98);
}

.panel-logo {
  width: 56px;
  height: 56px;
  object-fit: contain;
  user-select: none;
  pointer-events: none;
  filter: drop-shadow(0 8px 16px rgba(0, 0, 0, 0.25));
}

.role-switch {
  border: 0;
  padding: 0;
  margin: 0;
  min-inline-size: 0;
}

.role-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.role-option {
  position: relative;
}

.role-radio {
  position: absolute;
  inset: 0;
  opacity: 0;
  pointer-events: none;
}

.role-btn {
  appearance: none;
  border: 1px solid rgba(15, 75, 56, 0.24);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.8);
  padding: 12px 12px;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 58px;
  text-align: left;
  transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease, background 160ms ease;
  cursor: pointer;
}

.role-btn-student {
  border-color: rgba(96, 154, 32, 0.48);
  background: linear-gradient(135deg, rgba(240, 227, 110, 0.94), rgba(164, 219, 98, 0.9));
}

.role-btn-teacher {
  border-color: rgba(34, 105, 73, 0.56);
  background: linear-gradient(135deg, rgba(93, 168, 114, 0.94), rgba(36, 113, 75, 0.9));
}

.role-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.12);
}

.role-radio:checked + .role-btn {
  border-color: rgba(35, 130, 176, 0.55);
  background:
    linear-gradient(135deg, rgba(255, 235, 170, 0.92), rgba(200, 241, 255, 0.88));
  box-shadow:
    0 12px 30px rgba(0, 0, 0, 0.16),
    0 0 0 3px rgba(78, 177, 222, 0.16);
}

#role-student:checked + .role-btn-student {
  border-color: rgba(105, 164, 34, 0.68);
  background: linear-gradient(135deg, rgba(247, 235, 120, 0.98), rgba(175, 230, 104, 0.94));
}

#role-teacher:checked + .role-btn-teacher {
  border-color: rgba(28, 103, 68, 0.72);
  background: linear-gradient(135deg, rgba(109, 185, 128, 0.96), rgba(34, 120, 77, 0.94));
}

.role-radio:focus-visible + .role-btn,
.role-btn:focus-visible {
  outline: 3px solid rgba(35, 130, 176, 0.7);
  outline-offset: 3px;
  box-shadow:
    0 12px 30px rgba(0, 0, 0, 0.16),
    0 0 0 4px rgba(253, 219, 85, 0.22);
}

.auth-panel input:focus-visible {
  outline: 3px solid rgba(35, 130, 176, 0.7);
  outline-offset: 2px;
  box-shadow: 0 0 0 4px rgba(253, 219, 85, 0.18);
}

.auth-panel :deep(.btn):focus-visible,
.auth-panel :deep(.btn-primary):focus-visible {
  outline: 3px solid rgba(35, 130, 176, 0.7);
  outline-offset: 3px;
  box-shadow: 0 0 0 4px rgba(253, 219, 85, 0.18);
}

.auth-links a:focus-visible {
  outline: 3px solid rgba(35, 130, 176, 0.7);
  outline-offset: 3px;
  border-radius: 10px;
}

.role-label {
  font-weight: 900;
  letter-spacing: 0.02em;
  flex: 1 1 auto;
  min-width: 0;
  color: rgba(9, 18, 28, 0.92);
}

.role-icon {
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  object-fit: contain;
}

.auth-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.auth-head h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(1.9rem, 2vw + 1rem, 2.6rem);
}

.auth-head p {
  margin: 8px 0 0;
}

.auth-links {
  display: flex;
  gap: 8px;
  align-items: center;
}

.auth-links a {
  color: var(--brand-deep);
  font-weight: 800;
}

.auth-panel :deep(.btn-primary) {
  width: 100%;
}

@media (max-width: 640px) {
  .auth-panel {
    padding: 22px;
  }

  .auth-head {
    gap: 10px;
  }

  .role-grid {
    grid-template-columns: 1fr;
  }

  .panel-logo {
    width: 48px;
    height: 48px;
  }
}
</style>
