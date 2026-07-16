<template>
  <article class="stat-card">
    <div class="stat-dot" :style="{ background: accent }"></div>
    <div class="subtle">{{ label }}</div>
    <div class="stat-value">{{ value }}</div>
    <p v-if="hint" class="subtle">{{ hint }}</p>
  </article>
</template>

<script setup>
defineProps({
  label: {
    type: String,
    required: true
  },
  value: {
    type: String,
    required: true
  },
  hint: {
    type: String,
    default: ''
  },
  accent: {
    type: String,
    default: 'linear-gradient(135deg, var(--brand), var(--mint))'
  }
});
</script>

<style scoped>
.stat-card {
  padding: 18px;
  border-radius: 20px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.95), rgba(248, 255, 242, 0.9));
  border: 1px solid var(--line);
}

.stat-dot {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  margin-bottom: 14px;
  box-shadow: 0 16px 28px rgba(122, 203, 121, 0.22);
}

.stat-value {
  margin: 10px 0 8px;
  font-family: var(--font-display);
  font-size: 1.9rem;
  font-weight: 800;
}

.stat-card p {
  margin: 0;
}
</style>
