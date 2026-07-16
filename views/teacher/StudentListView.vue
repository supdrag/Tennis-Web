<template>
  <div class="page">
    <SectionCard
      title="学生列表"
      subtitle="仅展示当前教师班级中的学生，学生之间互不可见。"
      eyebrow="Students"
    >
      <div class="filter-panel">
        <div class="filter-grid">
          <label class="field-inline">
            <span>班级名字</span>
            <input v-model.trim="filters.className" placeholder="例如 晨光训练一班" />
          </label>
          <label class="field-inline">
            <span>学生名字</span>
            <input v-model.trim="filters.studentName" placeholder="例如 林嘉禾" />
          </label>
          <label class="field-inline">
            <span>手机号</span>
            <input v-model.trim="filters.phone" placeholder="例如 138" />
          </label>
        </div>
        <div class="filter-actions">
          <button class="btn btn-primary" type="button" :disabled="loading" @click="applyFilters">
            {{ loading ? '筛选中...' : '应用筛选' }}
          </button>
          <button class="btn btn-secondary" type="button" :disabled="loading" @click="resetFilters">
            重置
          </button>
        </div>
        <div v-if="error" class="status-pill danger" role="alert">{{ error }}</div>
      </div>

      <div class="list">
        <RouterLink
          v-for="item in students"
          :key="item.id"
          class="list-card student-card"
          :to="`/teacher/students/${item.id}`"
        >
          <div>
            <strong>{{ item.name }}</strong>
            <div class="subtle">{{ item.className }}</div>
          </div>
          <div class="subtle">{{ item.reportCount }} 份报告</div>
        </RouterLink>
        <div v-if="!loading && !students.length" class="list-card">
          <strong>当前筛选条件下暂无学生</strong>
          <div class="subtle">请调整条件后重试。</div>
        </div>
      </div>
    </SectionCard>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { fetchTeacherStudents } from '@/api/teacher';
import SectionCard from '@/components/SectionCard.vue';
import { useSessionStore } from '@/store/session';

const session = useSessionStore();
const students = ref([]);
const loading = ref(false);
const error = ref('');
const filters = reactive({
  className: '',
  studentName: '',
  phone: ''
});

async function loadStudents(payload = {}) {
  loading.value = true;
  try {
    students.value = await fetchTeacherStudents(session.user.id, payload);
    error.value = '';
  } catch (loadError) {
    students.value = [];
    error.value = loadError?.message || '学生列表加载失败，请稍后重试。';
  } finally {
    loading.value = false;
  }
}

async function applyFilters() {
  const payload = {};
  const className = filters.className.trim();
  const studentName = filters.studentName.trim();
  const phone = filters.phone.trim();
  if (className) {
    payload.className = className;
  }
  if (studentName) {
    payload.studentName = studentName;
  }
  if (phone) {
    payload.phone = phone;
  }
  await loadStudents(payload);
}

async function resetFilters() {
  Object.assign(filters, {
    className: '',
    studentName: '',
    phone: ''
  });
  error.value = '';
  await loadStudents();
}

onMounted(async () => {
  await loadStudents();
});
</script>

<style scoped>
.filter-panel {
  margin-bottom: 18px;
  padding: 16px;
  border-radius: 18px;
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.9);
}

.filter-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.field-inline {
  display: grid;
  gap: 6px;
}

.field-inline span {
  font-size: 0.82rem;
  color: var(--text-soft);
}

.field-inline input {
  width: 100%;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.92);
}

.filter-actions {
  margin-top: 14px;
  display: flex;
  gap: 10px;
}

.student-card {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
}

@media (max-width: 720px) {
  .student-card {
    flex-direction: column;
    align-items: flex-start;
  }

  .filter-grid {
    grid-template-columns: 1fr;
  }
}
</style>
