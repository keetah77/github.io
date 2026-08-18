const initialStores = [
  { id: 'chaoyang', name: '朝阳医保店', status: 'pending', risk: '高', score: 82, issue: '等待总部下发巡检任务', progress: 0 },
  { id: 'yizhuang', name: '亦庄医保店', status: 'pending', risk: '中', score: 86, issue: '等待总部下发巡检任务', progress: 0 },
  { id: 'tongzhou', name: '通州医保店', status: 'pending', risk: '低', score: 92, issue: '等待总部下发巡检任务', progress: 0 }
];

const issuedStores = [
  { id: 'chaoyang', name: '朝阳医保店', status: 'pending', risk: '高', score: 82, issue: '等待门店上传巡检凭证', progress: 12 },
  { id: 'yizhuang', name: '亦庄医保店', status: 'pending', risk: '中', score: 86, issue: '等待门店上传巡检凭证', progress: 12 },
  { id: 'tongzhou', name: '通州医保店', status: 'pending', risk: '低', score: 92, issue: '等待门店上传巡检凭证', progress: 12 }
];

const checkItems = [
  { name: '门店环境', standard: '地面、柜台、货架整洁，无杂物堆放', ok: true },
  { name: '药品陈列', standard: '分类清晰，处方/非处方分区明确', ok: true },
  { name: '价签标签', standard: '药品名称、规格、价格清晰完整', ok: false },
  { name: '温湿度台账', standard: '每日记录完整，有记录人和时间', ok: false },
  { name: '设备台账', standard: '冷藏、测温设备记录及时更新', ok: true },
  { name: '近效期药品', standard: '近效期药品明确标识、定期处理', ok: true }
];

const qa = {
  '价签拍摄不合格怎么办？': '结论：需要重新正面拍摄并复传。\n整改步骤：1. 将价签摆正；2. 确保药品名称、规格、价格无遮挡；3. 保持照片清晰不反光；4. 上传后等待雅思初审。\n注意事项：价签信息必须与陈列药品一致，最终以总部复核为准。',
  '温湿度台账缺记录人怎么办？': '结论：需要补充记录人并重新上传台账截图。\n整改步骤：1. 核对当天温湿度记录；2. 补充记录人姓名和记录时间；3. 拍摄完整台账页面；4. 提交总部复核。\n注意事项：台账需连续、真实、可追溯。',
  '药品陈列有什么注意事项？': '结论：陈列要分区清晰、标签对应、通道整洁。\n整改步骤：按处方/非处方、内服/外用等规则整理货架，确保价签与药品一一对应。\n注意事项：特殊管理药品、冷藏药品和近效期药品需按门店规范单独标识。',
  '近效期药品如何处理？': '结论：需明确标识并定期复盘。\n整改步骤：筛查近效期商品，粘贴醒目标识，必要时集中下架或调整陈列，并在台账中记录处理结果。\n注意事项：不得销售超过效期或标识不清的药品。'
};

let taskIssued = false;
let stores = JSON.parse(JSON.stringify(initialStores));
let selectedReviewId = 'chaoyang';
let guideTimer = null;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

function statusText(status) {
  return {
    needs_fix: '需整改',
    ai_review: 'AI 初审中',
    reviewing: '总部复核中',
    archived: '已归档',
    pending: taskIssued ? '待执行' : '未下发'
  }[status] || status;
}

function statusPill(status) {
  const cls = status === 'archived' ? 'green' : status === 'reviewing' ? 'blue' : status === 'needs_fix' ? 'orange' : status === 'pending' ? 'blue' : 'danger';
  return `<span class="pill ${cls}">${statusText(status)}</span>`;
}

function riskPill(risk) {
  const cls = risk === '高' ? 'danger' : risk === '中' ? 'orange' : 'green';
  return `<span class="pill ${cls}">${risk}风险</span>`;
}

function calculateMetrics() {
  const archived = stores.filter(s => s.status === 'archived').length;
  const reviewing = stores.filter(s => s.status === 'reviewing').length;
  const needsFix = stores.filter(s => s.status === 'needs_fix').length;
  const completedForRate = archived + reviewing;
  const completionRate = taskIssued ? Math.round((completedForRate / stores.length) * 100) : 0;
  const avgScore = Math.round(stores.reduce((sum, s) => sum + s.score, 0) / stores.length);
  const overdue = taskIssued && needsFix > 0 ? 1 : 0;
  return { archived, reviewing, needsFix, completionRate, avgScore, overdue };
}

function renderMetrics() {
  const m = calculateMetrics();
  $('#completionRate').textContent = `${m.completionRate}%`;
  $('#completionHint').textContent = taskIssued ? `${m.archived + m.reviewing}/3 门店已进入复核或归档` : '任务尚未下发';
  $('#rectifyCount').textContent = `${m.needsFix} 家`;
  $('#overdueCount').textContent = `${m.overdue} 条`;
  $('#avgScore').textContent = `${m.avgScore} 分`;
  $('#reportScore').textContent = m.avgScore;

  const noTask = !taskIssued;
  const noNeedsFix = taskIssued && stores.every(s => s.status !== 'needs_fix');
  const summary = noTask
    ? '雅思已准备好本周 5S/GSP 智能巡检模板。总部下发后，我会自动跟踪门店执行进度、标记风险节点，并在门店提交凭证后生成初审建议。'
    : noNeedsFix
      ? '本轮 5S/GSP 巡检主要风险已闭环，暂无需整改门店。雅思将持续沉淀价签、台账、陈列等规范动作，作为下周巡检前置提醒。'
      : '雅思发现朝阳医保店存在较高整改风险，当前处于待门店整改状态。建议总部关注该门店整改进度，并向全部门店同步价签拍摄标准和台账填写要求。';
  $('#heroAiSummary').textContent = summary;
  $('#dashboardAiSummary').textContent = summary;
  $('#reportAdvice').textContent = noNeedsFix
    ? '本轮问题已完成闭环。建议总部将价签正面拍摄、台账记录人补充、近效期标识检查固化为下周巡检前置提醒。'
    : '建议总部统一下发价签拍摄标准，要求门店正面拍摄药品标签，确保药品名称、规格、价格完整清晰；同时要求每日温湿度台账必须填写记录人和复核人。';
}

function renderStores() {
  $('#storeRiskList').innerHTML = stores.map((s, index) => `
    <div class="store-row">
      <div>
        <div class="store-name">${index + 1}. ${s.name}</div>
        <div class="store-meta">${s.issue} · 合规评分 ${s.score}</div>
        <div class="progress-bar"><span style="width:${s.progress}%"></span></div>
      </div>
      <div>${riskPill(s.risk)}${statusPill(s.status)}</div>
    </div>
  `).join('');

  $('#taskRows').innerHTML = stores.map(s => `
    <div class="task-row">
      <div><div class="task-name">${s.name}</div><div class="task-meta">${s.issue}</div></div>
      <div>${statusPill(s.status)}</div>
      <div>${riskPill(s.risk)}</div>
      <div class="task-meta">进度 ${s.progress}%</div>
    </div>
  `).join('');
}

function renderCheckItems() {
  $('#checkItems').innerHTML = checkItems.map(item => `
    <div class="check-item">
      <strong>${item.name}</strong>
      <p>${item.standard}</p>
    </div>
  `).join('');

  $('#miniChecklist').innerHTML = checkItems.slice(0, 5).map(item => `
    <div class="mini-check-item">
      <span class="mini-check-dot ${item.ok ? '' : 'warn'}"></span>
      <div>
        <div class="mini-check-title">${item.name}</div>
        <div class="mini-check-desc">${item.ok ? '已通过基础检查' : '雅思提示需补充整改'}</div>
      </div>
      ${item.ok ? '<span class="pill green">正常</span>' : '<span class="pill orange">需整改</span>'}
    </div>
  `).join('');
}

function renderReview() {
  const actionable = stores.filter(s => s.status === 'reviewing' || s.status === 'needs_fix');
  $('#reviewBadge').textContent = actionable.length ? `${actionable.length} 家待处理` : '暂无待处理';
  $('#reviewList').innerHTML = actionable.map(s => `
    <div class="review-row ${selectedReviewId === s.id ? 'active' : ''}" data-review-id="${s.id}">
      <div>
        <div class="review-name">${s.name}</div>
        <div class="review-meta">${s.status === 'needs_fix' ? '待门店整改：' : ''}${s.issue}</div>
      </div>
      <div>${riskPill(s.risk)}${statusPill(s.status)}</div>
    </div>
  `).join('') || '<div class="review-row"><div><div class="review-name">暂无待复核门店</div><div class="review-meta">门店提交整改凭证后会出现在这里</div></div><span class="pill green">空闲</span></div>';

  if (!actionable.some(s => s.id === selectedReviewId) && actionable[0]) selectedReviewId = actionable[0].id;
  const selected = stores.find(s => s.id === selectedReviewId) || stores[0];
  $('#reviewStoreName').textContent = selected.name;
  $('#reviewRisk').textContent = `${selected.risk}风险`;
  $('#reviewRisk').className = `pill ${selected.risk === '高' ? 'danger' : selected.risk === '中' ? 'orange' : 'green'}`;
  $('#reviewSummary').textContent = selected.status === 'reviewing'
    ? '门店已完成整改复传。雅思复核材料提示：价签信息已清晰展示，温湿度台账记录人已补充，建议总部复核通过。'
    : selected.status === 'needs_fix'
      ? 'AI 初审发现价签照片角度偏斜、温湿度台账缺少记录人。当前等待门店按建议整改复传，总部暂不可复核通过。'
      : selected.status === 'archived'
        ? '该门店本轮整改已通过总部复核，任务已归档。'
        : '总部下发任务并收到门店提交后，雅思会在这里展示初审摘要与复核建议。';

  const canReview = selected.status === 'reviewing';
  $('#reviewActions').style.display = canReview ? 'flex' : 'none';
  $('#reviewWaiting').style.display = canReview ? 'none' : 'block';
  $('#reviewWaiting').textContent = selected.status === 'needs_fix'
    ? '待门店完成整改复传后，总部可进行复核。'
    : '当前暂无可复核材料。';
}

function renderMini() {
  const chaoyang = stores.find(s => s.id === 'chaoyang');
  $('#miniStatus').textContent = taskIssued ? statusText(chaoyang.status) : '暂无任务';
  $('#miniTaskStatus').textContent = statusText(chaoyang.status);
  $('#miniScore').textContent = chaoyang.score;
  $('#miniEmpty').style.display = taskIssued ? 'none' : 'grid';
  $('#miniTaskContent').style.display = taskIssued ? 'block' : 'none';
  $('#miniTodoHint').textContent = !taskIssued
    ? '当前暂无新任务，待总部下发'
    : chaoyang.status === 'archived'
      ? '总部已复核通过，本周巡检已归档'
      : chaoyang.status === 'reviewing'
        ? '整改材料已提交，等待总部复核'
        : chaoyang.status === 'needs_fix'
          ? '雅思提示：价签照片和温湿度台账需补充整改'
          : '总部已下发巡检任务，请按检查项上传凭证';
  $('#fixDesc').textContent = !taskIssued
    ? '当前暂无需整改内容。'
    : chaoyang.status === 'archived'
      ? '整改已通过总部复核，无需继续复传。'
      : chaoyang.status === 'reviewing'
        ? '已提交总部复核，请等待复核结果。'
        : chaoyang.status === 'needs_fix'
          ? '请按雅思建议补充价签正面照片与温湿度台账记录人。'
          : '请先上传巡检凭证，雅思初审后会给出整改建议。';
}

function renderAll() {
  renderMetrics();
  renderStores();
  renderCheckItems();
  renderReview();
  renderMini();
  bindDynamicEvents();
}

function setView(view) {
  $$('.role-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.view === view));
  $$('.view-section').forEach(section => section.classList.remove('active'));
  $(`#${view}View`).classList.add('active');
}

function setPanel(panel) {
  $$('.nav-item').forEach(btn => btn.classList.toggle('active', btn.dataset.panel === panel));
  $$('.panel').forEach(p => p.classList.remove('active'));
  $(`#${panel}Panel`).classList.add('active');
}

function setMiniPanel(panel) {
  $$('.mini-tab').forEach(btn => btn.classList.toggle('active', btn.dataset.mini === panel));
  $$('.mini-panel').forEach(p => p.classList.remove('active'));
  $(`#mini${panel[0].toUpperCase()}${panel.slice(1)}`).classList.add('active');
}

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('show'), 2200);
}

function updateStore(id, patch) {
  stores = stores.map(s => s.id === id ? { ...s, ...patch } : s);
  renderAll();
}

function issueTask() {
  taskIssued = true;
  stores = JSON.parse(JSON.stringify(issuedStores));
  selectedReviewId = 'chaoyang';
  renderAll();
  setView('store');
  setMiniPanel('task');
  toast('总部已下发「本周 5S/GSP 智能巡检」，小程序端已收到任务');
}

function uploadEvidence() {
  if (!taskIssued) {
    toast('请先由总部下发巡检任务');
    return;
  }
  updateStore('chaoyang', { status: 'needs_fix', risk: '高', issue: '价签不清晰、台账缺记录人', progress: 45 });
  setMiniPanel('fix');
  toast('雅思 AI 初审完成：发现价签与台账问题，请整改复传');
}

function resubmitFix() {
  const chaoyang = stores.find(s => s.id === 'chaoyang');
  if (!taskIssued || chaoyang.status !== 'needs_fix') {
    toast(taskIssued ? '当前没有需要复传的整改项' : '请先由总部下发巡检任务');
    return;
  }
  updateStore('chaoyang', { status: 'reviewing', progress: 82, score: 86, issue: '整改材料已提交，待总部复核' });
  selectedReviewId = 'chaoyang';
  setView('hq');
  setPanel('review');
  toast('整改材料已提交总部复核');
}

function approveSelected() {
  const selected = stores.find(s => s.id === selectedReviewId);
  if (!selected || selected.status !== 'reviewing') {
    toast('门店完成整改复传后，才可以复核');
    return;
  }
  updateStore(selectedReviewId, { status: 'archived', progress: 100, score: selected.id === 'chaoyang' ? 90 : Math.max(selected.score, 90), risk: selected.id === 'chaoyang' ? '低' : selected.risk, issue: selected.id === 'chaoyang' ? '整改完成，已归档' : selected.issue });
  toast(`${selected.name} 已复核通过并归档`);
}

function rejectSelected() {
  const selected = stores.find(s => s.id === selectedReviewId);
  if (!selected || selected.status !== 'reviewing') {
    toast('门店完成整改复传后，才可以退回整改');
    return;
  }
  updateStore(selectedReviewId, { status: 'needs_fix', progress: 48, score: Math.min(selected.score, 84), issue: selected.id === 'chaoyang' ? '二次整改：价签照片仍需更清晰' : selected.issue });
  toast(`${selected.name} 已退回整改，小程序端将收到提醒`);
}

function resetDemo() {
  taskIssued = false;
  stores = JSON.parse(JSON.stringify(initialStores));
  selectedReviewId = 'chaoyang';
  renderAll();
  setView('hq');
  setPanel('dashboard');
  toast('演示状态已重置');
}

function startDemo() {
  setView('flow');
  runGuide();
}

function runGuide() {
  clearInterval(guideTimer);
  let idx = 0;
  const steps = $$('.timeline-step');
  steps.forEach((s, i) => s.classList.toggle('active', i === 0));
  guideTimer = setInterval(() => {
    idx += 1;
    if (idx >= steps.length) {
      clearInterval(guideTimer);
      return;
    }
    steps.forEach((s, i) => s.classList.toggle('active', i === idx));
  }, 1200);
}

function bindDynamicEvents() {
  $$('.review-row[data-review-id]').forEach(row => {
    row.onclick = () => {
      selectedReviewId = row.dataset.reviewId;
      renderReview();
      bindDynamicEvents();
    };
  });
}

function bindStaticEvents() {
  $$('.role-btn').forEach(btn => btn.addEventListener('click', () => setView(btn.dataset.view)));
  $$('.nav-item').forEach(btn => btn.addEventListener('click', () => setPanel(btn.dataset.panel)));
  $$('.mini-tab').forEach(btn => btn.addEventListener('click', () => setMiniPanel(btn.dataset.mini)));

  $('#startDemoBtn').addEventListener('click', startDemo);
  $('#resetDemoBtn').addEventListener('click', resetDemo);
  $('#issueTaskBtn').addEventListener('click', issueTask);
  $('#uploadBtn').addEventListener('click', uploadEvidence);
  $('#resubmitBtn').addEventListener('click', resubmitFix);
  $('#approveBtn').addEventListener('click', approveSelected);
  $('#rejectBtn').addEventListener('click', rejectSelected);

  $$('.quick-questions button').forEach(btn => {
    btn.addEventListener('click', () => {
      const answer = qa[btn.dataset.question];
      $('#chatAnswer').innerHTML = `<strong>你：</strong>${btn.dataset.question}<br/><br/><strong>雅思：</strong>${answer.replace(/\n/g, '<br/>')}`;
    });
  });
}

bindStaticEvents();
renderAll();
