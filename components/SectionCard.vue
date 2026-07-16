<template>
  <section class="panel section-card">
    <header class="section-header">
      <div>
        <h2 class="section-title">{{ title }}</h2>
      </div>
      <div v-if="$slots.actions" class="section-actions">
        <slot name="actions" />
      </div>
    </header>
    <div class="section-body">
      <slot />
    </div>
  </section>
</template>

<script setup>
defineProps({
  title: {
    type: String,
    required: true
  },
  subtitle: {
    type: String,
    default: ''
  },
  eyebrow: {
    type: String,
    default: ''
  }
});
</script>

<style scoped>
.section-card {
  padding: 22px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
  margin-bottom: 14px;
}

.section-actions {
  display: flex;
  gap: 10px;
  align-items: center;
}

.section-body {
  min-width: 0;
}
</style>
