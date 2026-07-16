<template>
  <div ref="chartRef" class="chart-box"></div>
</template>

<script setup>
import { LineChart } from 'echarts/charts';
import {
  GridComponent,
  LegendComponent,
  TooltipComponent
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { init, use } from 'echarts/core';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

use([LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

const props = defineProps({
  option: {
    type: Object,
    required: true
  }
});

const chartRef = ref(null);
let chart;
let resizeObserver;

function renderChart() {
  if (!chartRef.value) {
    return;
  }
  if (!chart) {
    chart = init(chartRef.value);
  }
  chart.setOption(props.option, true);
}

onMounted(() => {
  renderChart();
  resizeObserver = new ResizeObserver(() => {
    chart?.resize();
  });
  resizeObserver.observe(chartRef.value);
});

watch(
  () => props.option,
  () => {
    renderChart();
  },
  {
    deep: true
  }
);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  chart?.dispose();
});
</script>

<style scoped>
.chart-box {
  min-height: 280px;
}
</style>
