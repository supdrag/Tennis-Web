<template>
  <div class="chip-list">
    <span v-for="item in items" :key="item.name || item.label" class="chip">
      {{ item.name || item.label }}
      <strong>{{ item.count ?? item.avgScore ?? item.value }}</strong>
    </span>
  </div>
</template>

<script setup>
defineProps({
  items: {
    type: Array,
    default: () => []
  }
});
</script>
