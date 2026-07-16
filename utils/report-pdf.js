import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { formatDateTime, formatMinutes } from '@/utils/format';

const A4_MARGIN_PT = 26;
const TEMPLATE_WIDTH_PX = 960;

function safeText(value, fallback = '--') {
  if (value == null) {
    return fallback;
  }
  const text = String(value).trim();
  return text ? text : fallback;
}

function safeNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function createOffscreenRoot() {
  const root = document.createElement('div');
  root.setAttribute('data-role', 'report-pdf-export-root');
  root.style.position = 'fixed';
  root.style.left = '-20000px';
  root.style.top = '0';
  root.style.width = `${TEMPLATE_WIDTH_PX}px`;
  root.style.background = '#ffffff';
  root.style.zIndex = '-1';
  root.style.pointerEvents = 'none';
  document.body.appendChild(root);
  return root;
}

function createStyledTemplateRoot(root) {
  const style = document.createElement('style');
  style.textContent = `
    .pdf-report {
      width: ${TEMPLATE_WIDTH_PX}px;
      box-sizing: border-box;
      padding: 28px;
      font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif;
      color: #1e3f2e;
      background: #ffffff;
    }
    .pdf-header {
      border-radius: 18px;
      padding: 20px 22px;
      background: linear-gradient(135deg, rgba(243, 220, 120, 0.22), rgba(156, 220, 232, 0.22));
      border: 1px solid rgba(76, 124, 91, 0.25);
    }
    .pdf-title {
      margin: 0;
      font-size: 30px;
      font-weight: 800;
      letter-spacing: 0.02em;
      color: #123f2e;
    }
    .pdf-sub {
      margin-top: 8px;
      display: flex;
      flex-wrap: wrap;
      gap: 8px 14px;
      font-size: 14px;
      color: #355b45;
    }
    .pdf-comment {
      margin-top: 16px;
      border-radius: 16px;
      padding: 16px 18px;
      border: 1px solid rgba(225, 172, 76, 0.42);
      background: linear-gradient(135deg, rgba(255, 227, 151, 0.42), rgba(255, 245, 204, 0.68));
    }
    .pdf-comment h3 {
      margin: 0 0 10px;
      font-size: 19px;
      color: #6d4508;
    }
    .pdf-comment p {
      margin: 0;
      line-height: 1.7;
      color: #4a3310;
      font-size: 15px;
    }
    .pdf-section {
      margin-top: 18px;
      border-radius: 16px;
      border: 1px solid rgba(71, 112, 84, 0.2);
      background: #ffffff;
      padding: 16px 18px;
    }
    .pdf-section h3 {
      margin: 0 0 12px;
      font-size: 18px;
      color: #1f4b37;
    }
    .pdf-kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
    }
    .pdf-kpi {
      border-radius: 12px;
      padding: 12px;
      background: rgba(204, 237, 255, 0.2);
      border: 1px solid rgba(97, 170, 212, 0.3);
    }
    .pdf-kpi .label {
      font-size: 12px;
      color: #355b45;
    }
    .pdf-kpi .value {
      margin-top: 4px;
      font-size: 22px;
      font-weight: 800;
      color: #123f2e;
    }
    .pdf-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    .pdf-table th,
    .pdf-table td {
      border: 1px solid rgba(86, 119, 99, 0.2);
      padding: 7px 8px;
      text-align: left;
      vertical-align: top;
      color: #234737;
    }
    .pdf-table th {
      background: rgba(168, 224, 199, 0.2);
      font-weight: 700;
    }
    .pdf-dual {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .pdf-card {
      border: 1px solid rgba(86, 119, 99, 0.2);
      background: rgba(250, 254, 252, 0.95);
      border-radius: 12px;
      padding: 12px;
      line-height: 1.7;
      font-size: 14px;
      color: #234737;
    }
    .pdf-chart {
      border-radius: 12px;
      border: 1px solid rgba(86, 119, 99, 0.22);
      background: #fff;
      padding: 8px;
    }
    .pdf-chart img {
      width: 100%;
      height: auto;
      display: block;
      border-radius: 8px;
    }
    .pdf-footer {
      margin-top: 18px;
      font-size: 12px;
      color: #5b7a67;
      text-align: right;
    }
  `;
  root.appendChild(style);

  const template = document.createElement('div');
  template.className = 'pdf-report';
  root.appendChild(template);
  return template;
}

function waitFrame(count = 1) {
  return new Promise((resolve) => {
    let remain = Math.max(1, count);
    const tick = () => {
      remain -= 1;
      if (remain <= 0) {
        resolve();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function buildRows(items, fallbackRow, mapper) {
  if (!Array.isArray(items) || items.length === 0) {
    return fallbackRow;
  }
  return items.map(mapper).join('');
}

function sanitizeFileName(name) {
  return String(name || '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 60);
}

function getActionCount(report, actionName) {
  if (!Array.isArray(report?.actions)) {
    return 0;
  }
  const matched = report.actions.find((item) => String(item?.name || '').trim() === actionName);
  return safeNumber(matched?.count, 0);
}

async function savePdfWithMode(pdf, fileName, saveMode) {
  const mode = String(saveMode || '').trim() || 'browser-downloads';
  if (mode === 'save-as-dialog' && typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function') {
    const handle = await window.showSaveFilePicker({
      suggestedName: fileName,
      types: [
        {
          description: 'PDF 文档',
          accept: {
            'application/pdf': ['.pdf']
          }
        }
      ]
    });
    const writable = await handle.createWritable();
    await writable.write(pdf.output('blob'));
    await writable.close();
    return;
  }

  pdf.save(fileName);
}

function buildDetailSectionsHtml({ report }) {
  const actionsHtml = buildRows(
    report.actions,
    '<tr><td colspan="5">暂无动作统计数据</td></tr>',
    (item) =>
      `<tr>
        <td>${escapeHtml(safeText(item.name))}</td>
        <td>${escapeHtml(safeText(item.count))}</td>
        <td>${escapeHtml(safeText(item.avgScore))}</td>
        <td>${escapeHtml(safeText(item.bestScore))}</td>
        <td>${escapeHtml(safeText(item.lowScore))}</td>
      </tr>`
  );

  const errorsHtml = buildRows(
    report.errors,
    '<tr><td colspan="3">暂无错误分析数据</td></tr>',
    (item) =>
      `<tr>
        <td>${escapeHtml(safeText(item.label))}</td>
        <td>${escapeHtml(safeText(item.count))}</td>
        <td>${escapeHtml(safeText(item.advice, '暂无建议'))}</td>
      </tr>`
  );

  return `
    <section class="pdf-section">
      <h3>动作统计</h3>
      <table class="pdf-table">
        <thead>
          <tr>
            <th>动作</th>
            <th>次数</th>
            <th>平均分</th>
            <th>最高分</th>
            <th>最低分</th>
          </tr>
        </thead>
        <tbody>${actionsHtml}</tbody>
      </table>
    </section>

    <section class="pdf-section">
      <h3>错误分析</h3>
      <table class="pdf-table">
        <thead>
          <tr>
            <th>错误类型</th>
            <th>次数</th>
            <th>建议</th>
          </tr>
        </thead>
        <tbody>${errorsHtml}</tbody>
      </table>
    </section>

    <section class="pdf-section">
      <h3>训练建议与环境信息</h3>
      <div class="pdf-dual">
        <div class="pdf-card">${escapeHtml(safeText(report.aiAdvice, '暂无 AI 建议。'))}</div>
        <div class="pdf-card">
          温度：${escapeHtml(`${safeText(report.environment?.temperature)}°C`)}<br/>
          湿度：${escapeHtml(`${safeText(report.environment?.humidity)}%`)}<br/>
          气压：${escapeHtml(`${safeText(report.environment?.pressure)} hPa`)}<br/>
          光照：${escapeHtml(`${safeText(report.environment?.light)} lx`)}<br/>
          空气质量：${escapeHtml(safeText(report.environment?.airQuality))}
        </div>
      </div>
    </section>
  `;
}

function renderTemplatePage1Html({ report, studentName, commentText, chartDataUrl }) {

  return `
    <div class="pdf-header">
      <h1 class="pdf-title">网球训练报告</h1>
      <div class="pdf-sub">
        <span>学生姓名：${escapeHtml(studentName)}</span>
        <span>报告时间：${escapeHtml(formatDateTime(report.createdAt))}</span>
        <span>导出时间：${escapeHtml(formatDateTime(new Date().toISOString()))}</span>
        <span>报告编号：${escapeHtml(safeText(report.id))}</span>
      </div>
    </div>

    <div class="pdf-comment">
      <h3>教师评语</h3>
      <p>${escapeHtml(commentText || '当前报告未经教师点评')}</p>
    </div>

    <section class="pdf-section">
      <h3>关键指标</h3>
      <div class="pdf-kpi-grid">
        <div class="pdf-kpi">
          <div class="label">总得分</div>
          <div class="value">${escapeHtml(safeText(report.totalScore))}</div>
        </div>
        <div class="pdf-kpi">
          <div class="label">训练时长</div>
          <div class="value">${escapeHtml(formatMinutes(safeNumber(report.durationSeconds)))}</div>
        </div>
        <div class="pdf-kpi">
          <div class="label">总击球数</div>
          <div class="value">${escapeHtml(`${safeText(report.totalHits)} 次`)}</div>
        </div>
        <div class="pdf-kpi">
          <div class="label">准备动作数</div>
          <div class="value">${escapeHtml(`${getActionCount(report, '准备动作')} 次`)}</div>
        </div>
        <div class="pdf-kpi">
          <div class="label">发球动作数</div>
          <div class="value">${escapeHtml(`${getActionCount(report, '发球动作')} 次`)}</div>
        </div>
        <div class="pdf-kpi">
          <div class="label">正手接球数</div>
          <div class="value">${escapeHtml(`${getActionCount(report, '正手接球')} 次`)}</div>
        </div>
        <div class="pdf-kpi">
          <div class="label">反手接球数</div>
          <div class="value">${escapeHtml(`${getActionCount(report, '反手接球')} 次`)}</div>
        </div>
      </div>
    </section>

    <section class="pdf-section">
      <h3>环境曲线</h3>
      <div class="pdf-chart">
        ${
          chartDataUrl
            ? `<img src="${chartDataUrl}" alt="曲线图" />`
            : '<div class="pdf-card">曲线生成失败，导出时未能获取图像。</div>'
        }
      </div>
    </section>

    <div class="pdf-footer">智能网球助教 · 自动导出</div>
  `;
}

function renderTemplatePage2Html({ report, studentName }) {
  return `
    <div class="pdf-header">
      <h1 class="pdf-title">网球训练报告（续）</h1>
      <div class="pdf-sub">
        <span>学生姓名：${escapeHtml(studentName)}</span>
        <span>报告编号：${escapeHtml(safeText(report.id))}</span>
      </div>
    </div>
    ${buildDetailSectionsHtml({ report })}
    <div class="pdf-footer">智能网球助教 · 自动导出</div>
  `;
}

function appendCanvasToPdf(pdf, canvas, hasContent) {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const availableWidth = pageWidth - A4_MARGIN_PT * 2;
  const availableHeight = pageHeight - A4_MARGIN_PT * 2;
  const scale = availableWidth / canvas.width;
  const pageSliceHeightPx = Math.floor(availableHeight / scale);

  let offsetY = 0;
  let appended = hasContent;

  while (offsetY < canvas.height) {
    const sliceHeight = Math.min(pageSliceHeightPx, canvas.height - offsetY);
    const slice = document.createElement('canvas');
    slice.width = canvas.width;
    slice.height = sliceHeight;
    const ctx = slice.getContext('2d');
    if (!ctx) {
      break;
    }
    ctx.drawImage(
      canvas,
      0,
      offsetY,
      canvas.width,
      sliceHeight,
      0,
      0,
      slice.width,
      slice.height
    );

    if (appended) {
      pdf.addPage();
    }

    const imageHeight = slice.height * scale;
    const imageData = slice.toDataURL('image/png');
    pdf.addImage(imageData, 'PNG', A4_MARGIN_PT, A4_MARGIN_PT, availableWidth, imageHeight);

    appended = true;
    offsetY += sliceHeight;
  }

  return appended;
}

function addCanvasAsSinglePage(pdf, canvas, hasContent) {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const availableWidth = pageWidth - A4_MARGIN_PT * 2;
  const availableHeight = pageHeight - A4_MARGIN_PT * 2;
  const scale = Math.min(availableWidth / canvas.width, availableHeight / canvas.height);
  const imageWidth = canvas.width * scale;
  const imageHeight = canvas.height * scale;
  const offsetX = (pageWidth - imageWidth) / 2;
  const offsetY = A4_MARGIN_PT;

  if (hasContent) {
    pdf.addPage();
  }
  const data = canvas.toDataURL('image/png');
  pdf.addImage(data, 'PNG', offsetX, offsetY, imageWidth, imageHeight);
}

export async function exportReportPdf({
  report,
  commentText = '',
  studentName = '',
  chartDataUrl = '',
  saveMode = 'browser-downloads'
}) {
  if (!report) {
    throw new Error('报告数据不存在，无法导出。');
  }

  const resolvedStudentName = safeText(studentName || report.studentName, '未知学生');
  const comment = safeText(commentText || report.teacherComment?.text, '');
  const root = createOffscreenRoot();

  try {
    const page1Template = createStyledTemplateRoot(root);
    page1Template.innerHTML = renderTemplatePage1Html({
      report,
      studentName: resolvedStudentName,
      commentText: comment,
      chartDataUrl
    });

    await waitFrame(2);
    const page1Canvas = await html2canvas(page1Template, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff'
    });

    const page2Template = createStyledTemplateRoot(root);
    page2Template.innerHTML = renderTemplatePage2Html({
      report,
      studentName: resolvedStudentName
    });

    await waitFrame(2);
    const page2Canvas = await html2canvas(page2Template, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff'
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4'
    });
    addCanvasAsSinglePage(pdf, page1Canvas, false);
    pdf.addPage();
    appendCanvasToPdf(pdf, page2Canvas, false);

    const fileBase = sanitizeFileName(`${safeText(report.id, 'report')}_${resolvedStudentName}`);
    await savePdfWithMode(pdf, `${fileBase || 'report'}.pdf`, saveMode);
  } finally {
    root.remove();
  }
}
