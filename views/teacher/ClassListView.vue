<template>
  <div class="page">
    <div class="two-column">
      <SectionCard
        title="创建新班级"
        subtitle="创建后自动生成邀请码，供学生输入申请。"
        eyebrow="Create Class"
      >
        <form class="form-grid" @submit.prevent="handleCreate">
          <div class="field">
            <label for="name">班级名称</label>
            <input id="name" v-model.trim="form.name" placeholder="例如 晨光训练二班" />
          </div>

          <div class="field">
            <label for="summary">班级简介</label>
            <textarea id="summary" v-model.trim="form.summary" placeholder="描述训练主题或年级分组"></textarea>
          </div>

          <button class="btn btn-primary" type="submit">创建班级</button>
        </form>
      </SectionCard>

      <SectionCard
        title="班级列表"
        subtitle="班级、邀请码、人数和待审核申请数量都集中在这里。"
        eyebrow="Classes"
      >
        <div class="list">
          <RouterLink
            v-for="item in classes"
            :key="item.id"
            class="list-card class-card"
            :to="`/teacher/classes/${item.id}`"
          >
            <div>
              <strong>{{ item.name }}</strong>
              <div class="subtle">{{ item.summary }}</div>
            </div>
            <div class="class-meta">
              <span class="chip mono">{{ item.inviteCode }}</span>
              <div class="subtle">{{ item.studentCount }} 人 · 待审核 {{ item.pendingCount }}</div>
            </div>
          </RouterLink>
        </div>
      </SectionCard>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { createTeacherClass, fetchTeacherClasses } from '@/api/classroom';
import SectionCard from '@/components/SectionCard.vue';
import { useSessionStore } from '@/store/session';

const session = useSessionStore();
const classes = ref([]);
const form = reactive({
  name: '',
  summary: ''
});

async function loadClasses() {
  classes.value = await fetchTeacherClasses(session.user.id);
}

async function handleCreate() {
  if (!form.name) {
    return;
  }
  await createTeacherClass(session.user.id, form);
  form.name = '';
  form.summary = '';
  await loadClasses();
}

onMounted(loadClasses);
</script>

<style scoped>
.class-card {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
}

.class-meta {
  display: grid;
  justify-items: end;
  gap: 8px;
}

@media (max-width: 720px) {
  .class-card {
    flex-direction: column;
    align-items: flex-start;
  }

  .class-meta {
    justify-items: start;
  }
}
</style>
