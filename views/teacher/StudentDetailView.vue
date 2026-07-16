<template>
  <div class="page">
    <SectionCard
      v-if="student"
      :title="student.name"
      subtitle=""
      eyebrow=""
    >
      <div class="two-column detail-grid">
        <div class="list-card">
          <strong>所属班级</strong>
          <div class="subtle">{{ student.className }}</div>
          <div class="subtle">{{ student.headline }}</div>
        </div>
        <div class="list-card">
          <strong>训练概览</strong>
          <div class="subtle">查看学生训练记录并给出点评建议。</div>
        </div>
      </div>

      <div class="filter-panel">
        <div class="field-inline">
          <span>开始时间</span>
          <div ref="fromFieldRef" class="time-field">
            <button class="time-trigger" type="button" @click.stop="togglePicker('from')">
              {{ formatTimeLabel(filters.createdAtFrom, '选择起始时间') }}
            </button>
            <div v-if="activePicker === 'from'" class="time-popover" @click.stop>
              <div class="time-popover-grid">
                <select v-model="fromDraft.year">
                  <option value="">年</option>
                  <option v-for="year in yearOptions" :key="`from-year-${year}`" :value="year">{{ year }}</option>
                </select>
                <select v-model="fromDraft.month">
                  <option value="">月</option>
                  <option v-for="month in monthOptions" :key="`from-month-${month}`" :value="month">{{ month }}</option>
                </select>
                <select v-model="fromDraft.day">
                  <option value="">日</option>
                  <option v-for="day in getDayOptions(fromDraft)" :key="`from-day-${day}`" :value="day">{{ day }}</option>
                </select>
                <select v-model="fromDraft.hour">
                  <option value="">时</option>
                  <option v-for="hour in hourOptions" :key="`from-hour-${hour}`" :value="hour">{{ hour }}:00</option>
                </select>
              </div>
              <div class="time-popover-actions">
                <button class="btn btn-secondary time-popover-btn" type="button" @click="clearPicker('from')">清空</button>
                <button class="btn btn-primary time-popover-btn" type="button" @click="confirmPicker('from')">确定</button>
              </div>
            </div>
          </div>
        </div>
        <div class="field-inline">
          <span>结束时间</span>
          <div ref="toFieldRef" class="time-field">
            <button class="time-trigger" type="button" @click.stop="togglePicker('to')">
              {{ formatTimeLabel(filters.createdAtTo, '选择截止时间') }}
            </button>
            <div v-if="activePicker === 'to'" class="time-popover" @click.stop>
              <div class="time-popover-grid">
                <select v-model="toDraft.year">
                  <option value="">年</option>
                  <option v-for="year in yearOptions" :key="`to-year-${year}`" :value="year">{{ year }}</option>
                </select>
                <select v-model="toDraft.month">
                  <option value="">月</option>
                  <option v-for="month in monthOptions" :key="`to-month-${month}`" :value="month">{{ month }}</option>
                </select>
                <select v-model="toDraft.day">
                  <option value="">日</option>
                  <option v-for="day in getDayOptions(toDraft)" :key="`to-day-${day}`" :value="day">{{ day }}</option>
                </select>
                <select v-model="toDraft.hour">
                  <option value="">时</option>
                  <option v-for="hour in hourOptions" :key="`to-hour-${hour}`" :value="hour">{{ hour }}:00</option>
                </select>
              </div>
              <div class="time-popover-actions">
                <button class="btn btn-secondary time-popover-btn" type="button" @click="clearPicker('to')">清空</button>
                <button class="btn btn-primary time-popover-btn" type="button" @click="confirmPicker('to')">确定</button>
              </div>
            </div>
          </div>
        </div>
        <label class="field-inline">
          <span>分数区间</span>
          <input v-model.trim="filters.scoreRange" placeholder="例如 70-95" />
        </label>
        <label class="field-inline">
          <span>运动时长区间(分钟)</span>
          <input v-model.trim="filters.durationRange" placeholder="例如 20-60" />
        </label>
        <label class="field-inline">
          <span>击球次数区间</span>
          <input v-model.trim="filters.totalHitsRange" placeholder="例如 80-240" />
        </label>
        <button class="btn btn-primary filter-btn" type="button" :disabled="loading" @click="applyFilters">
          {{ loading ? '筛选中...' : '应用' }}
        </button>
        <button class="btn btn-secondary filter-btn filter-btn--secondary" type="button" :disabled="loading" @click="resetFilters">
          重置
        </button>
      </div>
      <div v-if="error" class="status-pill danger filter-error" role="alert">{{ error }}</div>

      <div class="list">
        <RouterLink
          v-for="item in student.reports"
          :key="item.id"
          class="list-card student-report"
          :to="`/teacher/reports/${item.id}`"
        >
          <div>
            <strong>{{ formatDateTime(item.createdAt) }}</strong>
            <div class="subtle">
              {{ item.totalHits }} 次击球 · 总分 {{ item.isValid === false ? '-' : item.totalScore }}
            </div>
          </div>
          <div class="report-meta-right">
            <span v-if="item.isValid === false" class="status-pill warning">无效记录</span>
            <span class="chip">check</span>
          </div>
        </RouterLink>
        <div v-if="!loading && !student.reports.length" class="list-card">
          <strong>当前筛选条件下暂无报告</strong>
          <div class="subtle">请调整条件后重试。</div>
        </div>
      </div>
    </SectionCard>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { fetchTeacherStudentDetail } from '@/api/teacher';
import SectionCard from '@/components/SectionCard.vue';
import { useSessionStore } from '@/store/session';
import { validateReportFilters } from '@/utils/report-filters';
import { formatDateTime } from '@/utils/format';

const route = useRoute();
const session = useSessionStore();
const student = ref(null);
const loading = ref(false);
const error = ref('');
const activePicker = ref('');
const fromFieldRef = ref(null);
const toFieldRef = ref(null);
const filters = reactive({
  createdAtFrom: '',
  createdAtTo: '',
  scoreRange: '',
  durationRange: '',
  totalHitsRange: ''
});
const fromDraft = reactive({ year: '', month: '', day: '', hour: '' });
const toDraft = reactive({ year: '', month: '', day: '', hour: '' });

const currentYear = new Date().getFullYear();
const yearOptions = Array.from({ length: 8 }, (_, index) => String(currentYear - 3 + index));
const monthOptions = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, '0'));
const hourOptions = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'));

function parseFilterTime(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})-(\d{2})$/);
  if (!match) {
    return null;
  }
  return {
    year: match[1],
    month: match[2],
    day: match[3],
    hour: match[4]
  };
}

function formatTimeLabel(value, placeholder) {
  const parsed = parseFilterTime(value);
  if (!parsed) {
    return placeholder;
  }
  return `${parsed.year}-${parsed.month}-${parsed.day} ${parsed.hour}:00`;
}

function assignDraftFromFilter(target, rawValue) {
  const parsed = parseFilterTime(rawValue);
  if (!parsed) {
    target.year = '';
    target.month = '';
    target.day = '';
    target.hour = '';
    return;
  }
  target.year = parsed.year;
  target.month = parsed.month;
  target.day = parsed.day;
  target.hour = parsed.hour;
}

function getDayOptions(draft) {
  const year = Number(draft.year);
  const month = Number(draft.month);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return [];
  }
  const days = new Date(year, month, 0).getDate();
  return Array.from({ length: days }, (_, index) => String(index + 1).padStart(2, '0'));
}

function normalizeDraftDay(draft) {
  const days = getDayOptions(draft);
  if (!days.length) {
    draft.day = '';
    return;
  }
  if (!days.includes(draft.day)) {
    draft.day = '';
  }
}

function buildFilterTime(draft) {
  if (!draft.year || !draft.month || !draft.day || !draft.hour) {
    return '';
  }
  return `${draft.year}-${draft.month}-${draft.day}-${draft.hour}`;
}

async function loadData(reportFilterPayload = {}) {
  loading.value = true;
  try {
    student.value = await fetchTeacherStudentDetail(
      session.user.id,
      Number(route.params.studentId),
      reportFilterPayload
    );
    error.value = '';
  } catch (loadError) {
    error.value = loadError?.message || '学生详情加载失败，请稍后重试。';
  } finally {
    loading.value = false;
  }
}

async function applyFilters() {
  const validation = validateReportFilters(filters);
  if (!validation.valid) {
    error.value = validation.message;
    return;
  }
  error.value = '';
  await loadData(validation.payload);
}

function togglePicker(field) {
  const draft = field === 'from' ? fromDraft : toDraft;
  const currentValue = field === 'from' ? filters.createdAtFrom : filters.createdAtTo;
  if (activePicker.value === field) {
    activePicker.value = '';
    return;
  }
  assignDraftFromFilter(draft, currentValue);
  activePicker.value = field;
}

function confirmPicker(field) {
  const draft = field === 'from' ? fromDraft : toDraft;
  normalizeDraftDay(draft);
  const value = buildFilterTime(draft);
  if (field === 'from') {
    filters.createdAtFrom = value;
  } else {
    filters.createdAtTo = value;
  }
  activePicker.value = '';
}

function clearPicker(field) {
  if (field === 'from') {
    filters.createdAtFrom = '';
    assignDraftFromFilter(fromDraft, '');
  } else {
    filters.createdAtTo = '';
    assignDraftFromFilter(toDraft, '');
  }
  activePicker.value = '';
}

function handleGlobalPointerDown(event) {
  const target = event?.target;
  if (!target) {
    return;
  }
  const fromEl = fromFieldRef.value;
  const toEl = toFieldRef.value;
  const inFrom = Boolean(fromEl?.contains?.(target));
  const inTo = Boolean(toEl?.contains?.(target));
  if (inFrom || inTo) {
    return;
  }
  activePicker.value = '';
}

async function resetFilters() {
  Object.assign(filters, {
    createdAtFrom: '',
    createdAtTo: '',
    scoreRange: '',
    durationRange: '',
    totalHitsRange: ''
  });
  assignDraftFromFilter(fromDraft, '');
  assignDraftFromFilter(toDraft, '');
  activePicker.value = '';
  error.value = '';
  await loadData();
}

watch(
  () => route.params.studentId,
  async () => {
    await resetFilters();
  }
);

onMounted(async () => {
  document.addEventListener('pointerdown', handleGlobalPointerDown);
  await loadData();
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleGlobalPointerDown);
});
</script>

<style scoped>
.detail-grid {
  margin-bottom: 18px;
}

.filter-panel {
  margin-bottom: 18px;
  padding: 16px;
  border-radius: 18px;
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.9);
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr)) auto auto;
  gap: 10px;
  align-items: end;
}

.field-inline {
  display: grid;
  gap: 6px;
  position: relative;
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

.time-field {
  position: relative;
}

.time-trigger {
  width: 100%;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.92);
  color: var(--text);
  text-align: left;
  font: inherit;
  cursor: pointer;
}

.time-popover {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  width: 300px;
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #ffffff;
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.12);
  z-index: 30;
}

.time-popover-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.time-popover-grid select {
  width: 100%;
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 8px 8px;
  background: #fff;
}

.time-popover-actions {
  margin-top: 10px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.time-popover-btn {
  min-width: 64px;
  padding: 6px 10px;
}

.filter-btn {
  min-width: 78px;
  padding: 8px 12px;
  justify-content: center;
}

.filter-btn--secondary {
  min-width: 70px;
}

.filter-error {
  margin-bottom: 14px;
}

.student-report {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
}

.report-meta-right {
  display: grid;
  gap: 8px;
  justify-items: end;
}

@media (max-width: 720px) {
  .student-report {
    flex-direction: column;
    align-items: flex-start;
  }

  .report-meta-right {
    justify-items: start;
  }

  .filter-panel {
    grid-template-columns: 1fr;
  }
}
</style>
