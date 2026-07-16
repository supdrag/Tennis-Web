<template>
  <div class="page">
    <div class="two-column">
      <SectionCard
        title="邀请码入班"
        subtitle="学生不必先入班也能训练，但入班后教师才会看到你的报告。"
        eyebrow="Class Invite"
      >
        <form class="form-grid" @submit.prevent="handleApply">
          <div class="field">
            <label for="inviteCode">邀请码</label>
            <input id="inviteCode" v-model.trim="inviteCode" placeholder="例如 ACE-2026-01" />
          </div>

          <div v-if="message" class="status-pill" :class="messageType">
            {{ message }}
          </div>

          <button class="btn btn-primary" type="submit">提交申请</button>
        </form>
      </SectionCard>

      <SectionCard
        title="当前班级状态"
        subtitle="审批通过前，你仍然可以继续训练与查看自己的报告。"
        eyebrow="Status"
      >
        <div class="list-card class-status-card">
          <strong>{{ classStatusText(session.user?.classStatus) }}</strong>
          <div class="subtle">
            {{ currentClass?.name || session.user?.className || '暂无有效班级' }}
          </div>
        </div>
        <RouterLink class="btn btn-secondary class-record-btn" to="/class/applications">查看申请记录</RouterLink>
      </SectionCard>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { applyToClass, fetchMyClass } from '@/api/classroom';
import SectionCard from '@/components/SectionCard.vue';
import { useSessionStore } from '@/store/session';
import { classStatusText } from '@/utils/format';

const session = useSessionStore();
const inviteCode = ref('');
const message = ref('');
const messageType = ref('warning');
const currentClass = ref(null);

async function loadClass() {
  currentClass.value = await fetchMyClass(session.user.id);
  await session.refreshProfile();
}

async function handleApply() {
  message.value = '';
  try {
    const result = await applyToClass(session.user.id, inviteCode.value);
    message.value = `申请已提交，等待教师审核：${result.className}`;
    messageType.value = 'success';
    inviteCode.value = '';
    await loadClass();
  } catch (err) {
    message.value = err.message;
    messageType.value = 'danger';
  }
}

onMounted(loadClass);
</script>

<style scoped>
.class-status-card {
  margin-bottom: 12px;
}

.class-record-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
</style>
