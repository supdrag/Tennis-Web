<template>
  <div class="auth-page">
    <section class="auth-panel panel">
      <div class="auth-head">
        <h1>注册账号</h1>
      </div>

      <form class="form-grid" @submit.prevent="handleSubmit">
        <div class="field">
          <label for="role">身份</label>
          <select id="role" v-model="form.role">
            <option value="student">学生</option>
            <option value="teacher">教师</option>
          </select>
        </div>

        <div class="field">
          <label for="name">姓名</label>
          <input id="name" v-model.trim="form.name" placeholder="请输入姓名" />
        </div>

        <div class="field">
          <label for="username">用户名</label>
          <input id="username" v-model.trim="form.username" placeholder="请输入唯一用户名" />
        </div>

        <div class="field">
          <label for="password">密码</label>
          <input id="password" v-model.trim="form.password" type="password" placeholder="不少于 6 位更易管理" />
        </div>

        <div v-if="error" class="status-pill danger">{{ error }}</div>

        <button class="btn btn-primary" type="submit" :disabled="session.loading">
          {{ session.loading ? '注册中...' : '注册并进入系统' }}
        </button>
      </form>

      <div class="auth-links">
        <span>已有账号？</span>
        <RouterLink to="/login">返回登录</RouterLink>
      </div>
    </section>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { resolveHomePath, useSessionStore } from '@/store/session';

const router = useRouter();
const session = useSessionStore();
const error = ref('');
const form = reactive({
  role: 'student',
  name: '',
  username: '',
  password: ''
});

async function handleSubmit() {
  error.value = '';
  if (!form.name || !form.username || !form.password) {
    error.value = '请完整填写身份、姓名、用户名和密码。';
    return;
  }

  try {
    const user = await session.signUp(form);
    router.push(resolveHomePath(user.role));
  } catch (err) {
    error.value = err.message;
  }
}
</script>

<style scoped>
.auth-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 20px;
}

.auth-panel {
  width: min(460px, 100%);
  padding: 30px;
  display: grid;
  gap: 22px;
  background:
    radial-gradient(circle at top left, rgba(255, 214, 107, 0.16), transparent 36%),
    linear-gradient(180deg, rgba(255, 252, 238, 0.94), rgba(247, 255, 242, 0.94));
}

.auth-head h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(1.9rem, 2vw + 1rem, 2.6rem);
}

.auth-panel :deep(.btn-primary) {
  width: 100%;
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

@media (max-width: 640px) {
  .auth-panel {
    padding: 22px;
  }
}
</style>
