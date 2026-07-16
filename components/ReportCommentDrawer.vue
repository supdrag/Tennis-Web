<template>
  <Teleport to="body">
    <Transition name="drawer-fade">
      <div v-if="modelValue" class="drawer-mask" @click.self="$emit('update:modelValue', false)">
        <aside class="drawer-panel">
          <div class="drawer-header">
            <div>
              <h3>教师评语</h3>
            </div>
            <button class="btn btn-secondary" @click="$emit('update:modelValue', false)">关闭</button>
          </div>

          <div v-if="comment" class="drawer-content">
            <div class="status-pill success">已收到教师点评</div>
            <p class="drawer-text">{{ comment.text }}</p>
            <div class="subtle">点评教师：{{ comment.teacherName }}</div>
            <div class="subtle">更新时间：{{ formatDateTime(comment.updatedAt) }}</div>
          </div>

          <div v-else class="drawer-empty">
            <div class="status-pill warning">暂无评语</div>
            <p>老师暂未填写评语。</p>
          </div>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { formatDateTime } from '@/utils/format';

defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  comment: {
    type: Object,
    default: null
  }
});

defineEmits(['update:modelValue']);
</script>

<style scoped>
.drawer-fade-enter-active,
.drawer-fade-leave-active {
  transition: opacity 0.2s ease;
}

.drawer-fade-enter-from,
.drawer-fade-leave-to {
  opacity: 0;
}

.drawer-mask {
  position: fixed;
  inset: 0;
  background: rgba(19, 28, 12, 0.38);
  display: flex;
  justify-content: flex-end;
  z-index: 20;
}

.drawer-panel {
  width: min(420px, 100%);
  height: 100%;
  padding: 24px;
  background: #fffef8;
  box-shadow: -12px 0 40px rgba(29, 43, 23, 0.18);
  display: grid;
  gap: 20px;
  align-content: start;
}

.drawer-header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}

.drawer-header h3 {
  margin: 10px 0 0;
  font-family: var(--font-display);
  font-size: 1.6rem;
}

.drawer-content,
.drawer-empty {
  display: grid;
  gap: 14px;
}

.drawer-text {
  margin: 0;
  padding: 18px;
  border-radius: 18px;
  background: rgba(122, 203, 121, 0.08);
  line-height: 1.8;
}
</style>
