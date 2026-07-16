<template>
  <div class="report-overview">
    <SectionCard
      title="报告概览"
      subtitle=""
      eyebrow=""
    >
      <template #actions>
        <slot name="actions" />
      </template>

      <div class="report-hero">
        <div>
          <h3>{{ titleText }}</h3>
          <p v-if="!validity.isValid" class="status-pill danger invalid-hero-tip">{{ validity.message }}</p>
          <p class="subtle">
            {{ formatDateTime(safeReport.createdAt) }} · 时长 {{ formatMinutes(safeReport.durationSeconds) }}
          </p>
        </div>
        <div class="hero-score">
          <span>总得分</span>
          <strong>{{ validity.isValid ? safeReport.totalScore : '-' }}</strong>
        </div>
      </div>

      <div class="metrics-grid">
        <StatCard label="总击球数" :value="`${safeReport.totalHits} 次`" hint="" />
        <StatCard label="准备动作数" :value="`${actionCountMap.准备动作} 次`" hint="" accent="linear-gradient(135deg, var(--sky), var(--sky-deep))" />
        <StatCard label="发球动作数" :value="`${actionCountMap.发球动作} 次`" hint="" accent="linear-gradient(135deg, var(--brand), var(--danger))" />
        <StatCard label="正手接球数" :value="`${actionCountMap.正手接球} 次`" hint="" accent="linear-gradient(135deg, var(--mint), var(--sky))" />
        <StatCard label="反手接球数" :value="`${actionCountMap.反手接球} 次`" hint="" accent="linear-gradient(135deg, #ffd66b, #7ec8e3)" />
      </div>
    </SectionCard>

    <div class="two-column">
      <SectionCard
        title="动作统计"
        subtitle=""
        eyebrow=""
      >
        <div v-if="!validity.isValid" class="list-card invalid-panel-tip">{{ validity.message }}</div>
        <template v-else>
          <ActionChips :items="safeReport.actions" />
          <div class="list report-list">
            <div v-for="item in safeReport.actions" :key="item.name" class="list-card">
              <div class="row-head">
                <strong>{{ item.name }}</strong>
                <span>{{ item.count }} 次</span>
              </div>
              <div class="subtle">平均分 {{ item.avgScore }} · 最高分 {{ item.bestScore }} · 最低分 {{ item.lowScore }}</div>
            </div>
          </div>
        </template>
      </SectionCard>

      <SectionCard
        title="错误分析"
        subtitle=""
        eyebrow=""
      >
        <div v-if="!validity.isValid" class="list-card invalid-panel-tip">{{ validity.message }}</div>
        <div v-else class="list">
          <div v-for="item in safeReport.errors" :key="item.label" class="list-card">
            <div class="row-head">
              <strong>{{ item.label }}</strong>
              <span>{{ item.count }} 次</span>
            </div>
            <div class="subtle">{{ item.advice }}</div>
          </div>
        </div>
      </SectionCard>
    </div>

    <div class="two-column">
      <SectionCard
        title="环境曲线"
        subtitle=""
        eyebrow=""
      >
        <div v-if="!validity.isValid" class="list-card invalid-panel-tip">{{ validity.message }}</div>
        <ChartBox v-else :option="trendOption" style="min-height: 470px;" />
        <div class="list-card env-card">
          <strong>环境信息（全程均值）</strong>
          <div class="subtle">
            温度 {{ safeText(environmentSummary.temperature) }}°C · 湿度 {{ safeText(environmentSummary.humidity) }}% · 气压
            {{ safeText(environmentSummary.pressure) }} hPa · 光照 {{ safeText(environmentSummary.light) }} lx · {{ safeReport.environment.airQuality }}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="训练建议"
        subtitle=""
        eyebrow=""
      >
        <p class="advice-text">{{ validity.isValid ? safeReport.aiAdvice : '时长过短，记录无效。' }}</p>
      </SectionCard>
    </div>

    <SectionCard
      v-if="validity.isValid"
      title="3D 动作回放"
      subtitle=""
      eyebrow=""
    >
      <Model3DPanel :snapshot="reportSnapshot" />
    </SectionCard>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import ActionChips from '@/components/ActionChips.vue';
import ChartBox from '@/components/ChartBox.vue';
import Model3DPanel from '@/components/Model3DPanel.vue';
import SectionCard from '@/components/SectionCard.vue';
import StatCard from '@/components/StatCard.vue';
import { formatClockTime, formatDateTime, formatMinutes } from '@/utils/format';

const props = defineProps({
  report: {
    type: Object,
    required: true
  },
  showStudent: {
    type: Boolean,
    default: false
  }
});

function safeText(value) {
  if (value == null) {
    return '--';
  }
  if (typeof value === 'number' && Number.isNaN(value)) {
    return '--';
  }
  const text = String(value);
  return text.trim() ? text : '--';
}

function averageTrendValue(input) {
  if (!Array.isArray(input) || input.length === 0) return null;
  const values = input
    .map((item) => Number(item?.value))
    .filter((item) => Number.isFinite(item));
  if (!values.length) return null;
  return Math.round(values.reduce((sum, item) => sum + item, 0) / values.length);
}

const safeReport = computed(() => {
  const raw = props.report && typeof props.report === 'object' ? props.report : {};
  const actions = Array.isArray(raw.actions) ? raw.actions : [];
  const errors = Array.isArray(raw.errors) ? raw.errors : [];
  const environment = raw.environment && typeof raw.environment === 'object' ? raw.environment : {};

  return {
    ...raw,
    startedAt: raw.startedAt || raw.createdAt || new Date().toISOString(),
    createdAt: raw.createdAt || new Date().toISOString(),
    durationSeconds: Number(raw.durationSeconds) || 0,
    totalScore: Number(raw.totalScore) || 0,
    totalHits: Number(raw.totalHits) || 0,
    studentName: raw.studentName || '',
    aiAdvice: raw.aiAdvice || '',
    actions,
    errors,
    environment: {
      temperature: environment.temperature ?? null,
      humidity: environment.humidity ?? null,
      pressure: environment.pressure ?? null,
      light: environment.light ?? averageTrendValue(raw.lightTrend) ?? null,
      airQuality: environment.airQuality ?? ''
    },
    environmentTrend: Array.isArray(raw.environmentTrend) ? raw.environmentTrend : [],
    pressureTrend: Array.isArray(raw.pressureTrend) ? raw.pressureTrend : [],
    lightTrend: Array.isArray(raw.lightTrend) ? raw.lightTrend : []
  };
});

const validity = computed(() => {
  const endReason = String(safeReport.value.endReason || '').trim() === 'aborted' ? 'aborted' : 'normal';
  const explicitType = String(safeReport.value.invalidReasonType || '').trim();
  const explicitText = String(safeReport.value.invalidReasonText || '').trim();
  const durationSeconds = Number(safeReport.value.durationSeconds) || 0;

  if (explicitType === 'user_feedback') {
    return {
      isValid: false,
      invalidReasonType: 'user_feedback',
      message: explicitText || '异常反馈，记录无效。'
    };
  }
  if (endReason === 'aborted') {
    return {
      isValid: false,
      invalidReasonType: 'aborted',
      message: explicitText || '异常终止，记录无效。'
    };
  }
  if (durationSeconds < 300) {
    return {
      isValid: false,
      invalidReasonType: 'short_duration',
      message: '时长过短，记录无效。'
    };
  }
  if (safeReport.value.isValid === false) {
    return {
      isValid: false,
      invalidReasonType: explicitType || 'short_duration',
      message: explicitText || '记录无效。'
    };
  }
  return {
    isValid: true,
    invalidReasonType: 'none',
    message: ''
  };
});

const titleText = computed(() => {
  const name = String(safeReport.value.studentName || '').trim();
  return `${name || '学员'}的运动报告`;
});

const environmentSummary = computed(() => ({
  temperature:
    safeReport.value.environment.temperature ?? averageTrendValue(safeReport.value.environmentTrend) ?? null,
  humidity: safeReport.value.environment.humidity ?? null,
  pressure: safeReport.value.environment.pressure ?? averageTrendValue(safeReport.value.pressureTrend) ?? null,
  light: safeReport.value.environment.light ?? averageTrendValue(safeReport.value.lightTrend) ?? 520
}));

const actionCountMap = computed(() => {
  const result = {
    准备动作: 0,
    发球动作: 0,
    正手接球: 0,
    反手接球: 0
  };

  for (const item of safeReport.value.actions) {
    const name = String(item?.name || '').trim();
    if (Object.prototype.hasOwnProperty.call(result, name)) {
      result[name] = Number(item?.count) || 0;
    }
  }

  return result;
});

const reportSnapshot = computed(() => {
  const normalize = (input) => {
    if (!Array.isArray(input) || !input.length) return [0];
    return input.map((item) => Number(item?.value) || 0);
  };
  const temperature = normalize(safeReport.value.environmentTrend);
  const pressure = normalize(safeReport.value.pressureTrend);
  const light = normalize(safeReport.value.lightTrend);

  const pickLast = (series, offset = 0) => {
    const index = Math.max(0, series.length - 1 - offset);
    return Number(series[index]) || 0;
  };
  const toAngle = (value, center, span) => {
    const ratio = (Number(value) - center) / span;
    return Math.max(-35, Math.min(35, Math.round(ratio * 35)));
  };

  return {
    devices: [
      {
        nodeId: 1,
        euler: [toAngle(pickLast(temperature), 26, 5), toAngle(pickLast(light), 520, 240), toAngle(pickLast(pressure), 1009, 15)]
      },
      {
        nodeId: 2,
        euler: [toAngle(pickLast(temperature, 1), 26, 5), toAngle(pickLast(light, 1), 520, 240), toAngle(pickLast(pressure, 1), 1009, 15)]
      },
      {
        nodeId: 3,
        euler: [toAngle(pickLast(pressure), 1009, 15), toAngle(pickLast(temperature), 26, 5), toAngle(pickLast(light), 520, 240)]
      },
      {
        nodeId: 4,
        euler: [toAngle(pickLast(pressure, 1), 1009, 15), toAngle(pickLast(temperature, 1), 26, 5), toAngle(pickLast(light, 1), 520, 240)]
      }
    ]
  };
});

function toSeriesValue(value) {
  if (value == null) {
    return '-';
  }
  if (typeof value === 'number' && Number.isNaN(value)) {
    return '-';
  }
  return value;
}

function normalizeTrend(input) {
  if (!Array.isArray(input)) {
    return [];
  }
  return input
    .filter((item) => item && typeof item === 'object')
    .map((item, index) => ({
      label: item.label != null ? String(item.label) : `${index + 1}`,
      value: item.value
    }));
}

function fitStartTime(startRaw, stepMinutes) {
  const start = startRaw instanceof Date ? new Date(startRaw) : new Date(startRaw);
  if (Number.isNaN(start.getTime())) {
    return new Date();
  }
  const step = Math.max(1, Number(stepMinutes) || 1);
  const minute = start.getMinutes();
  const second = start.getSeconds() + start.getMilliseconds() / 1000;
  const lowerMinute = Math.floor(minute / step) * step;
  const secondsIntoWindow = (minute - lowerMinute) * 60 + second;
  const thresholdSeconds = (step * 60) / 2;

  const fitted = new Date(start);
  fitted.setMinutes(lowerMinute, 0, 0);
  if (secondsIntoWindow > thresholdSeconds) {
    fitted.setMinutes(fitted.getMinutes() + step);
  }
  return fitted;
}

function buildTrendTimeline(startedAt, durationSeconds, pointCount) {
  const count = Math.max(1, Number(pointCount) || 1);
  const durationMinutes = Math.max(0, Math.ceil((Number(durationSeconds) || 0) / 60));
  const stepMinutes = Math.max(1, Math.ceil(durationMinutes / 60));
  const fittedStart = fitStartTime(startedAt, stepMinutes);
  const ticks = Array.from({ length: count }, (_, index) => {
    const date = new Date(fittedStart);
    date.setMinutes(date.getMinutes() + index * stepMinutes);
    return date;
  });
  return {
    stepMinutes,
    ticks,
    labels: ticks.map((item) => formatClockTime(item))
  };
}

function mapTrendByIndex(trend, targetLength, fallbackValue = null) {
  const total = Math.max(1, Number(targetLength) || 1);
  if (!Array.isArray(trend) || trend.length === 0) {
    return Array.from({ length: total }, () => toSeriesValue(fallbackValue));
  }
  if (trend.length === total) {
    return trend.map((item) => toSeriesValue(item?.value));
  }
  const lastIndex = trend.length - 1;
  return Array.from({ length: total }, (_, index) => {
    if (total <= 1) {
      return toSeriesValue(trend[lastIndex]?.value ?? fallbackValue);
    }
    const scaled = Math.round((index * lastIndex) / (total - 1));
    return toSeriesValue(trend[scaled]?.value ?? fallbackValue);
  });
}

const trendOption = computed(() => {
  const temperatureTrend = normalizeTrend(safeReport.value.environmentTrend);
  const pressureTrend = normalizeTrend(safeReport.value.pressureTrend);
  const lightTrend = normalizeTrend(safeReport.value.lightTrend);
  const durationMinutes = Math.max(0, Math.ceil((Number(safeReport.value.durationSeconds) || 0) / 60));
  const stepFromDuration = Math.max(1, Math.ceil(durationMinutes / 60));
  const durationPointCount = Math.max(1, Math.ceil(durationMinutes / stepFromDuration));
  const pointCount = Math.max(
    temperatureTrend.length,
    pressureTrend.length,
    lightTrend.length,
    durationPointCount
  );
  const timeline = buildTrendTimeline(safeReport.value.startedAt, safeReport.value.durationSeconds, pointCount);
  const xLabels = timeline.labels;
  const firstTickIndex = Math.max(0, Math.floor(pointCount * 0.1));
  const tickStep = Math.max(1, Math.floor(pointCount * 0.1));
  const tickSpan = Math.max(0, Math.floor(pointCount * 0.8));
  const tickEndIndex = Math.min(pointCount - 1, firstTickIndex + tickSpan);
  const tickIndexSet = new Set();
  for (let index = firstTickIndex; index <= tickEndIndex; index += tickStep) {
    tickIndexSet.add(index);
  }
  if (tickIndexSet.size === 0) {
    tickIndexSet.add(Math.min(pointCount - 1, firstTickIndex));
  }

  const seriesMeta = [
    {
      name: '温度',
      unit: '°C',
      color: '#5ea3cf',
      data: mapTrendByIndex(temperatureTrend, pointCount, safeReport.value.environment.temperature)
    },
    {
      name: '气压',
      unit: 'hPa',
      color: '#d07a2f',
      data: mapTrendByIndex(pressureTrend, pointCount, safeReport.value.environment.pressure)
    },
    {
      name: '光照',
      unit: 'lx',
      color: '#8f8c1a',
      data: mapTrendByIndex(lightTrend, pointCount, environmentSummary.value.light ?? 0)
    }
  ];

  const unitFormatter = (name, value) => {
    const meta = seriesMeta.find((item) => item.name === name);
    const unit = meta?.unit || '';
    if (value === '-' || value == null) {
      return '-';
    }

    if (unit === '%' || unit === '°C') {
      return `${value}${unit}`;
    }
    if (!unit) {
      return `${value}`;
    }
    return `${value} ${unit}`;
  };

  const gridHeight = 72;
  const gridGap = 6;
  const gridTopBase = 8;
  const grids = seriesMeta.map((_, index) => ({
    top: gridTopBase + index * (gridHeight + gridGap),
    left: 12,
    right: 12,
    height: gridHeight
  }));

  return {
    color: seriesMeta.map((item) => item.color),
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'line'
      },
      formatter: (rawParams) => {
        const params = Array.isArray(rawParams) ? rawParams : [rawParams];
        if (!params.length) {
          return '';
        }

        const axisLabel = params[0].axisValueLabel || params[0].name || '';
        const byName = new Map(params.map((item) => [item.seriesName, item]));

        const lines = [
          `<div style="font-weight: 650; margin-bottom: 6px;">${axisLabel}</div>`
        ];

        for (const meta of seriesMeta) {
          const item = byName.get(meta.name);
          if (!item) {
            continue;
          }
          const value = item.data ?? item.value;
          const display = unitFormatter(meta.name, value);
          lines.push(
            `<div style="display:flex; align-items:center; gap:8px; line-height:1.6;">` +
              `<span style="width:10px; height:10px; border-radius:999px; background:${item.color}; display:inline-block;"></span>` +
              `<span>${meta.name}</span>` +
              `<span style="margin-left:auto; font-weight:650;">${display}</span>` +
            `</div>`
          );
        }

        return lines.join('');
      }
    },
    axisPointer: {
      link: [
        {
          xAxisIndex: seriesMeta.map((_, index) => index)
        }
      ]
    },
    legend: {
      bottom: 4,
      itemGap: 10,
      data: seriesMeta.map((item) => item.name)
    },
    grid: grids.map((item) => ({
      ...item,
      containLabel: false
    })),
    xAxis: grids.map((_, index) => ({
      type: 'category',
      data: xLabels,
      boundaryGap: false,
      gridIndex: index,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        show: index === grids.length - 1,
        margin: 6,
        interval: 0,
        formatter: (_label, dataIndex) => {
          const tick = timeline.ticks[dataIndex];
          if (!tick) return '';
          if (!tickIndexSet.has(dataIndex)) return '';
          return formatClockTime(tick);
        }
      },
      splitLine: { show: false }
    })),
    yAxis: grids.map((_, index) => ({
      type: 'value',
      gridIndex: index,
      scale: true,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { show: false },
      splitLine: {
        show: true,
        lineStyle: {
          color: 'rgba(20, 20, 20, 0.10)'
        }
      }
    })),
    series: seriesMeta.map((meta, index) => ({
      name: meta.name,
      type: 'line',
      smooth: true,
      showSymbol: false,
      symbol: 'circle',
      symbolSize: 6,
      lineStyle: {
        width: 2
      },
      emphasis: {
        focus: 'series'
      },
      xAxisIndex: index,
      yAxisIndex: index,
      data: meta.data
    }))
  };
});
</script>

<style scoped>
.report-overview {
  display: grid;
  gap: 24px;
}

.report-hero {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 20px;
}

.report-hero h3 {
  margin: 0 0 8px;
  font-family: var(--font-display);
  font-size: 1.65rem;
}

.hero-score {
  min-width: 120px;
  padding: 16px 18px;
  border-radius: 20px;
  color: #fff;
  background: linear-gradient(140deg, var(--brand), var(--mint-deep));
  display: grid;
  gap: 6px;
  justify-items: start;
}

.hero-score strong {
  font-size: 2rem;
}

.invalid-hero-tip {
  margin-bottom: 8px;
}

.report-list {
  margin-top: 16px;
}

.row-head {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  align-items: center;
  margin-bottom: 8px;
}

.advice-text {
  margin: 0;
  padding: 18px;
  border-radius: 20px;
  background: rgba(255, 214, 107, 0.16);
  line-height: 1.8;
}

.env-card {
  margin-top: 16px;
}

.invalid-panel-tip {
  border-color: rgba(180, 54, 54, 0.26);
  background: rgba(255, 241, 241, 0.92);
  color: #8f2d2d;
}

@media (max-width: 720px) {
  .report-hero {
    flex-direction: column;
  }
}
</style>
