<template>
  <div v-if="modelValue" class="reason-mask" @click.self="handleCancel">
    <div class="reason-dialog panel">
      <h3>{{ title }}</h3>
      <p v-if="description" class="subtle">{{ description }}</p>

      <div class="reason-input-zone">
        <div class="field">
          <label :for="textareaId">{{ reasonLabel }}</label>
          <textarea
            :id="textareaId"
            v-model.trim="reason"
            maxlength="50"
            :placeholder="placeholder"
          ></textarea>
        </div>
      </div>

      <div v-if="countdown > 0" class="subtle reason-countdown-tip">
        请再次确认是否终止运动，并如实填写原因... ({{ countdown }})s后可继续操作。
      </div>
      <div v-if="displayError" class="status-pill danger">{{ displayError }}</div>

      <div class="reason-actions">
        <button class="btn btn-secondary" type="button" :disabled="submitting" @click="handleCancel">取消</button>
        <button
          class="btn reason-confirm-btn"
          :class="{ 'is-ready': canConfirm }"
          type="button"
          :disabled="submitting || countdown > 0"
          @click="handleConfirm"
        >
          {{ submitting ? submittingText : confirmText }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  title: {
    type: String,
    default: '二次确认'
  },
  description: {
    type: String,
    default: ''
  },
  reasonLabel: {
    type: String,
    default: '原因'
  },
  placeholder: {
    type: String,
    default: ''
  },
  confirmText: {
    type: String,
    default: '确认'
  },
  submittingText: {
    type: String,
    default: '提交中...'
  },
  countdownSeconds: {
    type: Number,
    default: 3
  },
  submitting: {
    type: Boolean,
    default: false
  },
  remoteError: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['update:modelValue', 'confirm', 'cancel']);

const textareaId = `reason-${Math.random().toString(36).slice(2, 8)}`;
const reason = ref('');
const countdown = ref(0);
const localError = ref('');
let countdownTimer;

const canConfirm = computed(() => countdown.value <= 0 && !props.submitting);
const displayError = computed(() => String(props.remoteError || '').trim() || localError.value);

function stopCountdown() {
  if (!countdownTimer) return;
  window.clearInterval(countdownTimer);
  countdownTimer = null;
}

function startCountdown() {
  stopCountdown();
  countdown.value = Math.max(0, Math.floor(Number(props.countdownSeconds) || 0));
  if (countdown.value <= 0) return;
  countdownTimer = window.setInterval(() => {
    countdown.value = Math.max(0, countdown.value - 1);
    if (countdown.value <= 0) {
      stopCountdown();
    }
  }, 1000);
}

function resetDialogState() {
  reason.value = '';
  localError.value = '';
  startCountdown();
}

function handleCancel() {
  if (props.submitting) return;
  emit('update:modelValue', false);
  emit('cancel');
}

function handleConfirm() {
  localError.value = '';
  const text = String(reason.value || '').trim();
  if (!text) {
    localError.value = '请填写异常原因。';
    return;
  }
  if (text.length > 50) {
    localError.value = '异常原因不能超过50字。';
    return;
  }
  if (countdown.value > 0) {
    localError.value = '倒计时结束后才可确认。';
    return;
  }
  emit('confirm', text);
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      resetDialogState();
      return;
    }
    stopCountdown();
    localError.value = '';
  }
);

onBeforeUnmount(() => {
  stopCountdown();
});
</script>

<style scoped>
.reason-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.36);
  display: grid;
  place-items: center;
  z-index: 40;
}

.reason-dialog {
  width: min(520px, calc(100vw - 24px));
  padding: 18px;
  display: grid;
  gap: 12px;
  border: 1px solid #e2a3c0;
  background: linear-gradient(180deg, #ffe6f1 0%, #ffd7e9 100%);
  box-shadow: 0 24px 50px rgba(153, 34, 89, 0.24);
}

.reason-dialog h3 {
  margin: 0;
  color: #8a1f49;
}

.reason-input-zone {
  border: 1px solid #e3cd79;
  border-radius: 12px;
  padding: 10px 12px;
  background: linear-gradient(180deg, #fff8cf 0%, #fff2b8 100%);
}

.reason-input-zone textarea {
  min-height: 86px;
  resize: vertical;
}

.reason-countdown-tip {
  color: #7a3d3d;
}

.reason-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.reason-confirm-btn {
  background: linear-gradient(135deg, #d7d7d7, #c5c5c5);
  border-color: #b7b7b7;
  color: #4e4e4e;
}

.reason-confirm-btn.is-ready {
  background: linear-gradient(135deg, #d34a4a, #b93a3a);
  border-color: #a93333;
  color: #fff2b8;
}
</style>
