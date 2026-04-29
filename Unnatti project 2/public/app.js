// ═══════════════════════════════════════════════════
//  Food Cost Tracker — Dashboard App
// ═══════════════════════════════════════════════════

const API = '';

// ─── State ─────────────────────────────────────────
let currentDate = getYesterday();
let dashboardData = null;

function getYesterday() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().split('T')[0];
}

// ─── Init ──────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const dateInput = document.getElementById('report-date');
  dateInput.value = currentDate;
  dateInput.addEventListener('change', (e) => {
    currentDate = e.target.value;
    loadDashboard();
  });

  initTabs();
  initEntryTabs();
  initButtons();
  loadDashboard();
});

// ─── Tab Navigation ────────────────────────────────
function initTabs() {
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      const target = tab.getAttribute('data-tab');
      document.getElementById(`content-${target}`).classList.add('active');

      if (target === 'entry') loadEntryData();
      if (target === 'reports') loadReportHistory();
      if (target === 'settings') loadTargets();
    });
  });
}

function initEntryTabs() {
  document.querySelectorAll('.entry-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.entry-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.entry-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      const target = tab.getAttribute('data-entry');
      document.getElementById(`entry-${target}`).classList.add('active');
    });
  });
}

// ─── Buttons ───────────────────────────────────────
function initButtons() {
  document.getElementById('btn-generate-report').addEventListener('click', generateReport);
  document.getElementById('btn-save-consumption').addEventListener('click', saveConsumption);
  document.getElementById('btn-save-revenue').addEventListener('click', saveRevenue);
  document.getElementById('btn-save-wastage').addEventListener('click', saveWastage);
  document.getElementById('btn-save-targets').addEventListener('click', saveTargets);
  document.getElementById('btn-add-consumption').addEventListener('click', addConsumptionRow);
  document.getElementById('btn-add-revenue').addEventListener('click', addRevenueRow);
  document.getElementById('btn-add-wastage').addEventListener('click', addWastageRow);
}

// ─── Load Dashboard ────────────────────────────────
async function loadDashboard() {
  try {
    const res = await fetch(`${API}/api/dashboard/${currentDate}`);
    dashboardData = await res.json();
    renderKPIs(dashboardData.food_cost);
    renderCategories(dashboardData.food_cost);
    renderAlerts(dashboardData.food_cost);
    renderYieldWastage(dashboardData.food_cost);
    if (dashboardData.latest_ai_analysis) {
      document.getElementById('ai-analysis').textContent = dashboardData.latest_ai_analysis;
    }
  } catch (err) {
    console.error('Failed to load dashboard:', err);
  }
}

// ─── Render KPIs ───────────────────────────────────
function renderKPIs(data) {
  const ov = data.overall;

  // Overall %
  const valEl = document.getElementById('kpi-overall-value');
  valEl.textContent = `${ov.food_cost_percent}%`;

  const badge = document.getElementById('kpi-overall-badge');
  if (ov.is_spiked) {
    badge.textContent = '⚠️ SPIKE';
    badge.className = 'kpi-badge badge-red';
    valEl.style.color = '#ef4444';
  } else if (ov.variance > 0) {
    badge.textContent = 'ABOVE';
    badge.className = 'kpi-badge badge-amber';
    valEl.style.color = '#f59e0b';
  } else {
    badge.textContent = 'ON TARGET';
    badge.className = 'kpi-badge badge-green';
    valEl.style.color = '#22c55e';
  }

  document.getElementById('kpi-overall-target').textContent = `${ov.target}%`;

  const bar = document.getElementById('kpi-overall-bar');
  const pct = Math.min(ov.food_cost_percent / 60 * 100, 100);
  bar.style.width = `${pct}%`;
  bar.className = ov.food_cost_percent > ov.target ? 'kpi-bar danger' : 'kpi-bar';

  // Revenue
  document.getElementById('kpi-revenue-value').textContent = `₹${ov.total_revenue.toLocaleString('en-IN')}`;

  // Cost
  document.getElementById('kpi-cost-value').textContent = `₹${ov.total_cost.toLocaleString('en-IN')}`;

  // Wastage
  const wastageData = data.top_wastage;
  const totalWaste = wastageData.reduce((s, w) => s + w.cost_lost, 0);
  document.getElementById('kpi-wastage-value').textContent = `₹${totalWaste.toLocaleString('en-IN')}`;
  document.getElementById('kpi-wastage-sub').textContent = `${wastageData.length} items wasted`;

  if (totalWaste > 1000) {
    document.getElementById('kpi-wastage-badge').textContent = 'HIGH';
    document.getElementById('kpi-wastage-badge').className = 'kpi-badge badge-red';
  } else {
    document.getElementById('kpi-wastage-badge').textContent = 'LOW';
    document.getElementById('kpi-wastage-badge').className = 'kpi-badge badge-green';
  }
}

// ─── Render Categories ─────────────────────────────
function renderCategories(data) {
  const container = document.getElementById('category-breakdown');
  const catIcons = { veg: '🥬', non_veg: '🍗', beverages: '🥤' };
  const catLabels = { veg: 'Vegetarian', non_veg: 'Non-Vegetarian', beverages: 'Beverages' };

  container.innerHTML = Object.entries(data.categories).map(([cat, d]) => {
    const pct = Math.min(d.food_cost_percent / 60 * 100, 100);
    let barClass = 'ok';
    if (d.is_spiked) barClass = 'danger';
    else if (d.variance > 0) barClass = 'warn';

    return `
      <div class="category-item">
        <div class="cat-icon ${cat}">${catIcons[cat]}</div>
        <div class="cat-details">
          <div class="cat-name">${catLabels[cat]}</div>
          <div class="cat-info">Cost: ₹${d.cost.toLocaleString('en-IN')} | Revenue: ₹${d.revenue.toLocaleString('en-IN')}</div>
        </div>
        <div class="cat-percent">
          <div>
            <div class="cat-value" style="color: ${d.is_spiked ? '#ef4444' : d.variance > 0 ? '#f59e0b' : '#22c55e'}">${d.food_cost_percent}%</div>
            <div class="cat-target">Target: ${d.target}%</div>
          </div>
          <div class="cat-bar-wrap">
            <div class="cat-bar ${barClass}" style="width:${pct}%"></div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// ─── Render Alerts ─────────────────────────────────
function renderAlerts(data) {
  const container = document.getElementById('spike-alerts');
  const catLabels = { veg: 'Vegetarian', non_veg: 'Non-Vegetarian', beverages: 'Beverages' };

  if (!data.has_alerts) {
    container.innerHTML = `
      <div class="alert-item normal">
        <span class="alert-icon">✅</span>
        <div class="alert-body">
          <div class="alert-title">All Clear</div>
          <div class="alert-desc">All food cost categories are within target thresholds. Great work!</div>
        </div>
      </div>
    `;
    return;
  }

  let html = '';

  if (data.overall.is_spiked) {
    html += `
      <div class="alert-item danger">
        <span class="alert-icon">🚨</span>
        <div class="alert-body">
          <div class="alert-title">Overall Food Cost Spike</div>
          <div class="alert-desc">Overall food cost at ${data.overall.food_cost_percent}% — ${data.overall.variance}% above the ${data.overall.target}% target. Immediate review needed.</div>
        </div>
      </div>
    `;
  }

  data.spike_categories.forEach(s => {
    html += `
      <div class="alert-item ${s.variance > 5 ? 'danger' : 'warning'}">
        <span class="alert-icon">${s.variance > 5 ? '🔴' : '🟡'}</span>
        <div class="alert-body">
          <div class="alert-title">${catLabels[s.category]} — Spike Detected</div>
          <div class="alert-desc">${s.food_cost_percent}% food cost (target: ${s.target}%) — ${s.variance}% above threshold. Check ingredient costs and yields.</div>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

// ─── Render Yield & Wastage ────────────────────────
function renderYieldWastage(data) {
  const container = document.getElementById('yield-wastage');
  let html = '';

  if (data.yield_issues.length > 0) {
    html += '<h3 style="font-size:13px;color:#f59e0b;margin-bottom:10px;">📉 Yield Issues</h3>';
    data.yield_issues.forEach(y => {
      html += `
        <div class="issue-item">
          <div class="issue-badge yield">⚠️</div>
          <div class="issue-details">
            <div class="issue-name">${y.ingredient}</div>
            <div class="issue-info">${y.actual_yield}% yield vs ${y.expected_yield}% expected — ${y.impact}</div>
          </div>
        </div>
      `;
    });
  }

  if (data.top_wastage.length > 0) {
    html += '<h3 style="font-size:13px;color:#ef4444;margin:16px 0 10px;">🗑️ Top Wastage</h3>';
    data.top_wastage.forEach(w => {
      html += `
        <div class="issue-item">
          <div class="issue-badge waste">🗑️</div>
          <div class="issue-details">
            <div class="issue-name">${w.ingredient}</div>
            <div class="issue-info">${w.reason}</div>
          </div>
          <div class="issue-cost">₹${w.cost_lost.toLocaleString('en-IN')}</div>
        </div>
      `;
    });
  }

  if (!html) {
    html = '<div class="empty-state">No yield issues or wastage reported</div>';
  }

  container.innerHTML = html;
}

// ─── Generate AI Report ──────────────────────────
async function generateReport() {
  const overlay = document.getElementById('loading-overlay');
  overlay.classList.add('active');

  try {
    const res = await fetch(`${API}/api/report/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: currentDate })
    });
    const data = await res.json();

    if (data.success) {
      document.getElementById('ai-analysis').textContent = data.report.ai_analysis;
      renderKPIs(data.report.food_cost);
      renderCategories(data.report.food_cost);
      renderAlerts(data.report.food_cost);
      renderYieldWastage(data.report.food_cost);
      showToast('Report generated successfully!', 'success');
    } else {
      showToast('Failed to generate report: ' + (data.error || 'Unknown error'), 'error');
    }
  } catch (err) {
    showToast('Error generating report: ' + err.message, 'error');
  } finally {
    overlay.classList.remove('active');
  }
}

// ─── Data Entry: Load ──────────────────────────────
async function loadEntryData() {
  await Promise.all([
    loadConsumptionData(),
    loadRevenueData(),
    loadWastageData()
  ]);
}

async function loadConsumptionData() {
  try {
    const res = await fetch(`${API}/api/consumption/${currentDate}`);
    const data = await res.json();
    renderConsumptionTable(data.items || []);
    updateConsumptionTotal();
  } catch (err) {
    console.error('Failed to load consumption:', err);
  }
}

async function loadRevenueData() {
  try {
    const res = await fetch(`${API}/api/revenue/${currentDate}`);
    const data = await res.json();
    renderRevenueTable(data.dishes || []);
    updateRevenueTotal();
  } catch (err) {
    console.error('Failed to load revenue:', err);
  }
}

async function loadWastageData() {
  try {
    const res = await fetch(`${API}/api/wastage/${currentDate}`);
    const data = await res.json();
    renderWastageTable(data.wastage_items || []);
    updateWastageTotal();
  } catch (err) {
    console.error('Failed to load wastage:', err);
  }
}

// ─── Consumption Table ─────────────────────────────
function renderConsumptionTable(items) {
  const tbody = document.getElementById('consumption-tbody');
  tbody.innerHTML = items.map((item, i) => `
    <tr data-index="${i}">
      <td><input type="text" value="${item.ingredient}" class="c-ingredient"></td>
      <td>
        <select class="c-category">
          <option value="veg" ${item.category === 'veg' ? 'selected' : ''}>Veg</option>
          <option value="non_veg" ${item.category === 'non_veg' ? 'selected' : ''}>Non-Veg</option>
          <option value="beverages" ${item.category === 'beverages' ? 'selected' : ''}>Beverages</option>
        </select>
      </td>
      <td><input type="number" value="${item.quantity}" class="c-qty" step="0.1" oninput="calcConsumptionRow(this)"></td>
      <td><input type="text" value="${item.unit}" class="c-unit"></td>
      <td><input type="number" value="${item.cost_per_unit}" class="c-cpu" step="1" oninput="calcConsumptionRow(this)"></td>
      <td><span class="c-total">${item.total_cost}</span></td>
      <td><input type="number" value="${item.yield_percent || 100}" class="c-yield" min="0" max="100"></td>
      <td><button class="btn-delete" onclick="this.closest('tr').remove(); updateConsumptionTotal();">✕</button></td>
    </tr>
  `).join('');
  updateConsumptionTotal();
}

function calcConsumptionRow(el) {
  const row = el.closest('tr');
  const qty = parseFloat(row.querySelector('.c-qty').value) || 0;
  const cpu = parseFloat(row.querySelector('.c-cpu').value) || 0;
  row.querySelector('.c-total').textContent = Math.round(qty * cpu);
  updateConsumptionTotal();
}

function updateConsumptionTotal() {
  let total = 0;
  document.querySelectorAll('#consumption-tbody .c-total').forEach(el => {
    total += parseFloat(el.textContent) || 0;
  });
  document.getElementById('consumption-total').textContent = `₹${total.toLocaleString('en-IN')}`;
}

function addConsumptionRow() {
  const tbody = document.getElementById('consumption-tbody');
  const row = document.createElement('tr');
  row.innerHTML = `
    <td><input type="text" value="" class="c-ingredient" placeholder="Ingredient name"></td>
    <td>
      <select class="c-category">
        <option value="veg">Veg</option>
        <option value="non_veg">Non-Veg</option>
        <option value="beverages">Beverages</option>
      </select>
    </td>
    <td><input type="number" value="0" class="c-qty" step="0.1" oninput="calcConsumptionRow(this)"></td>
    <td><input type="text" value="kg" class="c-unit"></td>
    <td><input type="number" value="0" class="c-cpu" step="1" oninput="calcConsumptionRow(this)"></td>
    <td><span class="c-total">0</span></td>
    <td><input type="number" value="100" class="c-yield" min="0" max="100"></td>
    <td><button class="btn-delete" onclick="this.closest('tr').remove(); updateConsumptionTotal();">✕</button></td>
  `;
  tbody.appendChild(row);
}

async function saveConsumption() {
  const rows = document.querySelectorAll('#consumption-tbody tr');
  const items = Array.from(rows).map(row => ({
    ingredient: row.querySelector('.c-ingredient').value,
    category: row.querySelector('.c-category').value,
    quantity: parseFloat(row.querySelector('.c-qty').value) || 0,
    unit: row.querySelector('.c-unit').value,
    cost_per_unit: parseFloat(row.querySelector('.c-cpu').value) || 0,
    total_cost: parseFloat(row.querySelector('.c-total').textContent) || 0,
    yield_percent: parseFloat(row.querySelector('.c-yield').value) || 100
  }));

  try {
    const res = await fetch(`${API}/api/consumption`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: currentDate, items })
    });
    const data = await res.json();
    showToast(data.message || 'Consumption saved!', 'success');
  } catch (err) {
    showToast('Failed to save consumption', 'error');
  }
}

// ─── Revenue Table ─────────────────────────────────
function renderRevenueTable(dishes) {
  const tbody = document.getElementById('revenue-tbody');
  tbody.innerHTML = dishes.map((dish, i) => `
    <tr data-index="${i}">
      <td><input type="text" value="${dish.dish}" class="r-dish"></td>
      <td>
        <select class="r-category">
          <option value="veg" ${dish.category === 'veg' ? 'selected' : ''}>Veg</option>
          <option value="non_veg" ${dish.category === 'non_veg' ? 'selected' : ''}>Non-Veg</option>
          <option value="beverages" ${dish.category === 'beverages' ? 'selected' : ''}>Beverages</option>
        </select>
      </td>
      <td><input type="number" value="${dish.price}" class="r-price" oninput="calcRevenueRow(this)"></td>
      <td><input type="number" value="${dish.quantity_sold}" class="r-qty" oninput="calcRevenueRow(this)"></td>
      <td><span class="r-revenue">${dish.revenue}</span></td>
      <td><button class="btn-delete" onclick="this.closest('tr').remove(); updateRevenueTotal();">✕</button></td>
    </tr>
  `).join('');
  updateRevenueTotal();
}

function calcRevenueRow(el) {
  const row = el.closest('tr');
  const price = parseFloat(row.querySelector('.r-price').value) || 0;
  const qty = parseFloat(row.querySelector('.r-qty').value) || 0;
  row.querySelector('.r-revenue').textContent = Math.round(price * qty);
  updateRevenueTotal();
}

function updateRevenueTotal() {
  let total = 0;
  document.querySelectorAll('#revenue-tbody .r-revenue').forEach(el => {
    total += parseFloat(el.textContent) || 0;
  });
  document.getElementById('revenue-total').textContent = `₹${total.toLocaleString('en-IN')}`;
}

function addRevenueRow() {
  const tbody = document.getElementById('revenue-tbody');
  const row = document.createElement('tr');
  row.innerHTML = `
    <td><input type="text" value="" class="r-dish" placeholder="Dish name"></td>
    <td>
      <select class="r-category">
        <option value="veg">Veg</option>
        <option value="non_veg">Non-Veg</option>
        <option value="beverages">Beverages</option>
      </select>
    </td>
    <td><input type="number" value="0" class="r-price" oninput="calcRevenueRow(this)"></td>
    <td><input type="number" value="0" class="r-qty" oninput="calcRevenueRow(this)"></td>
    <td><span class="r-revenue">0</span></td>
    <td><button class="btn-delete" onclick="this.closest('tr').remove(); updateRevenueTotal();">✕</button></td>
  `;
  tbody.appendChild(row);
}

async function saveRevenue() {
  const rows = document.querySelectorAll('#revenue-tbody tr');
  const dishes = Array.from(rows).map(row => ({
    dish: row.querySelector('.r-dish').value,
    id: row.querySelector('.r-dish').value.toLowerCase().replace(/\s+/g, '_'),
    category: row.querySelector('.r-category').value,
    price: parseFloat(row.querySelector('.r-price').value) || 0,
    quantity_sold: parseFloat(row.querySelector('.r-qty').value) || 0,
    revenue: parseFloat(row.querySelector('.r-revenue').textContent) || 0
  }));

  try {
    const res = await fetch(`${API}/api/revenue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: currentDate, dishes })
    });
    const data = await res.json();
    showToast(data.message || 'Revenue saved!', 'success');
  } catch (err) {
    showToast('Failed to save revenue', 'error');
  }
}

// ─── Wastage Table ─────────────────────────────────
function renderWastageTable(items) {
  const tbody = document.getElementById('wastage-tbody');
  tbody.innerHTML = items.map((item, i) => `
    <tr data-index="${i}">
      <td><input type="text" value="${item.ingredient}" class="w-ingredient"></td>
      <td>
        <select class="w-category">
          <option value="veg" ${item.category === 'veg' ? 'selected' : ''}>Veg</option>
          <option value="non_veg" ${item.category === 'non_veg' ? 'selected' : ''}>Non-Veg</option>
          <option value="beverages" ${item.category === 'beverages' ? 'selected' : ''}>Beverages</option>
        </select>
      </td>
      <td><input type="number" value="${item.quantity_wasted}" class="w-qty" step="0.1"></td>
      <td><input type="text" value="${item.unit}" class="w-unit"></td>
      <td><input type="number" value="${item.cost_lost}" class="w-cost" oninput="updateWastageTotal()"></td>
      <td><input type="text" value="${item.reason}" class="w-reason" style="min-width:150px"></td>
      <td><button class="btn-delete" onclick="this.closest('tr').remove(); updateWastageTotal();">✕</button></td>
    </tr>
  `).join('');
  updateWastageTotal();
}

function updateWastageTotal() {
  let total = 0;
  document.querySelectorAll('#wastage-tbody .w-cost').forEach(el => {
    total += parseFloat(el.value) || 0;
  });
  document.getElementById('wastage-total').textContent = `₹${total.toLocaleString('en-IN')}`;
}

function addWastageRow() {
  const tbody = document.getElementById('wastage-tbody');
  const row = document.createElement('tr');
  row.innerHTML = `
    <td><input type="text" value="" class="w-ingredient" placeholder="Ingredient"></td>
    <td>
      <select class="w-category">
        <option value="veg">Veg</option>
        <option value="non_veg">Non-Veg</option>
        <option value="beverages">Beverages</option>
      </select>
    </td>
    <td><input type="number" value="0" class="w-qty" step="0.1"></td>
    <td><input type="text" value="kg" class="w-unit"></td>
    <td><input type="number" value="0" class="w-cost" oninput="updateWastageTotal()"></td>
    <td><input type="text" value="" class="w-reason" placeholder="Reason" style="min-width:150px"></td>
    <td><button class="btn-delete" onclick="this.closest('tr').remove(); updateWastageTotal();">✕</button></td>
  `;
  tbody.appendChild(row);
}

async function saveWastage() {
  const rows = document.querySelectorAll('#wastage-tbody tr');
  const wastage_items = Array.from(rows).map(row => ({
    ingredient: row.querySelector('.w-ingredient').value,
    category: row.querySelector('.w-category').value,
    quantity_wasted: parseFloat(row.querySelector('.w-qty').value) || 0,
    unit: row.querySelector('.w-unit').value,
    cost_lost: parseFloat(row.querySelector('.w-cost').value) || 0,
    reason: row.querySelector('.w-reason').value
  }));

  try {
    const res = await fetch(`${API}/api/wastage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: currentDate, wastage_items })
    });
    const data = await res.json();
    showToast(data.message || 'Wastage saved!', 'success');
  } catch (err) {
    showToast('Failed to save wastage', 'error');
  }
}

// ─── Settings / Targets ────────────────────────────
async function loadTargets() {
  try {
    const res = await fetch(`${API}/api/targets`);
    const targets = await res.json();
    document.getElementById('target-overall').value = targets.overall;
    document.getElementById('target-veg').value = targets.categories.veg;
    document.getElementById('target-nonveg').value = targets.categories.non_veg;
    document.getElementById('target-beverages').value = targets.categories.beverages;
    document.getElementById('target-spike').value = targets.spike_threshold;
  } catch (err) {
    console.error('Failed to load targets:', err);
  }
}

async function saveTargets() {
  const targets = {
    overall: parseFloat(document.getElementById('target-overall').value) || 35,
    categories: {
      veg: parseFloat(document.getElementById('target-veg').value) || 30,
      non_veg: parseFloat(document.getElementById('target-nonveg').value) || 40,
      beverages: parseFloat(document.getElementById('target-beverages').value) || 25
    },
    spike_threshold: parseFloat(document.getElementById('target-spike').value) || 3
  };

  try {
    const res = await fetch(`${API}/api/targets`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(targets)
    });
    const data = await res.json();
    showToast('Targets updated!', 'success');
  } catch (err) {
    showToast('Failed to save targets', 'error');
  }
}

// ─── Report History ────────────────────────────────
async function loadReportHistory() {
  try {
    const res = await fetch(`${API}/api/reports/history`);
    const reports = await res.json();
    const container = document.getElementById('report-history');

    if (!reports.length) {
      container.innerHTML = '<div class="empty-state">No reports generated yet. Click "Generate AI Report" to create one.</div>';
      return;
    }

    container.innerHTML = reports.map(r => {
      const fc = r.food_cost.overall;
      const dateStr = new Date(r.date + 'T00:00:00').toLocaleDateString('en-IN', {
        weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
      });

      return `
        <div class="report-item" onclick="viewReport('${r.date}')">
          <div class="report-date">${dateStr}</div>
          <div class="report-summary">
            Overall: ${fc.food_cost_percent}% (Target: ${fc.target}%) | 
            Revenue: ₹${fc.total_revenue.toLocaleString('en-IN')} | 
            Cost: ₹${fc.total_cost.toLocaleString('en-IN')}
          </div>
          <span class="report-status ${r.status}">${r.status === 'alert' ? '⚠️ Alert' : '✅ Normal'}</span>
        </div>
      `;
    }).join('');
  } catch (err) {
    console.error('Failed to load report history:', err);
  }
}

function viewReport(date) {
  document.getElementById('report-date').value = date;
  currentDate = date;
  // Switch to dashboard tab
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.getElementById('tab-dashboard').classList.add('active');
  document.getElementById('content-dashboard').classList.add('active');
  loadDashboard();
}

// ─── Toast Notifications ───────────────────────────
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  toast.innerHTML = `<span>${icons[type] || '📌'}</span><span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100px)';
    toast.style.transition = '0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
