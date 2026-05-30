require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── WhatsApp Cloud API Helpers ─────────────────────────────────
function normalizeIndianNumberToE164Digits(phone) {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `91${digits.slice(1)}`;
  return digits;
}

async function sendWhatsAppText({ to, body }) {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    throw new Error('Missing WHATSAPP_TOKEN or WHATSAPP_PHONE_NUMBER_ID in environment');
  }

  const res = await fetch(`https://graph.facebook.com/v18.0/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `WhatsApp API error (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

// ─── Data Helpers ───────────────────────────────────────────────
const DATA_DIR = path.join(__dirname, 'data');

function readJSON(filename) {
  const filepath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filepath)) return null;
  return JSON.parse(fs.readFileSync(filepath, 'utf8'));
}

function writeJSON(filename, data) {
  const filepath = path.join(DATA_DIR, filename);
  fs.writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf8');
}

function getDateStr(date) {
  return date ? date : new Date(Date.now() - 86400000).toISOString().split('T')[0];
}

// ─── API: Targets ───────────────────────────────────────────────
app.get('/api/targets', (req, res) => {
  const targets = readJSON('targets.json');
  res.json(targets);
});

app.put('/api/targets', (req, res) => {
  writeJSON('targets.json', req.body);
  res.json({ success: true, message: 'Targets updated' });
});

// ─── API: Consumption ──────────────────────────────────────────
app.get('/api/consumption/:date?', (req, res) => {
  const date = getDateStr(req.params.date);
  const filename = `consumption-${date}.json`;
  let data = readJSON(filename);
  if (!data) {
    data = readJSON('sample-consumption.json');
    data.date = date;
  }
  res.json(data);
});

app.post('/api/consumption', (req, res) => {
  const data = req.body;
  const date = data.date || getDateStr();
  const filename = `consumption-${date}.json`;
  data.total_consumption_cost = data.items.reduce((sum, item) => sum + (item.total_cost || 0), 0);
  writeJSON(filename, data);
  res.json({ success: true, message: `Consumption data saved for ${date}`, data });
});

// ─── API: Revenue ──────────────────────────────────────────────
app.get('/api/revenue/:date?', (req, res) => {
  const date = getDateStr(req.params.date);
  const filename = `revenue-${date}.json`;
  let data = readJSON(filename);
  if (!data) {
    data = readJSON('sample-revenue.json');
    data.date = date;
  }
  res.json(data);
});

app.post('/api/revenue', (req, res) => {
  const data = req.body;
  const date = data.date || getDateStr();
  const filename = `revenue-${date}.json`;
  data.total_revenue = data.dishes.reduce((sum, d) => sum + (d.revenue || 0), 0);
  data.summary = {
    veg_revenue: data.dishes.filter(d => d.category === 'veg').reduce((s, d) => s + d.revenue, 0),
    non_veg_revenue: data.dishes.filter(d => d.category === 'non_veg').reduce((s, d) => s + d.revenue, 0),
    beverages_revenue: data.dishes.filter(d => d.category === 'beverages').reduce((s, d) => s + d.revenue, 0)
  };
  writeJSON(filename, data);
  res.json({ success: true, message: `Revenue data saved for ${date}`, data });
});

// ─── API: Wastage ──────────────────────────────────────────────
app.get('/api/wastage/:date?', (req, res) => {
  const date = getDateStr(req.params.date);
  const filename = `wastage-${date}.json`;
  let data = readJSON(filename);
  if (!data) {
    data = readJSON('sample-wastage.json');
    data.date = date;
  }
  res.json(data);
});

app.post('/api/wastage', (req, res) => {
  const data = req.body;
  const date = data.date || getDateStr();
  const filename = `wastage-${date}.json`;
  data.total_wastage_cost = data.wastage_items.reduce((sum, w) => sum + (w.cost_lost || 0), 0);
  writeJSON(filename, data);
  res.json({ success: true, message: `Wastage data saved for ${date}`, data });
});

// ─── Food Cost Calculation Engine ──────────────────────────────
function calculateFoodCost(consumption, revenue, wastage, targets) {
  const totalCost = consumption.total_consumption_cost + (wastage.total_wastage_cost || 0);
  const totalRevenue = revenue.total_revenue;
  const overallFoodCostPercent = totalRevenue > 0 ? ((totalCost / totalRevenue) * 100) : 0;

  const categories = {};
  ['veg', 'non_veg', 'beverages'].forEach(cat => {
    const catCost = consumption.items
      .filter(i => i.category === cat)
      .reduce((s, i) => s + i.total_cost, 0);
    const catWastage = (wastage.wastage_items || [])
      .filter(w => w.category === cat)
      .reduce((s, w) => s + w.cost_lost, 0);
    const catRevKey = cat === 'non_veg' ? 'non_veg_revenue' : cat === 'veg' ? 'veg_revenue' : 'beverages_revenue';
    const catRevenue = revenue.summary[catRevKey] || 0;
    const catTotal = catCost + catWastage;
    const catPercent = catRevenue > 0 ? ((catTotal / catRevenue) * 100) : 0;
    const catTarget = targets.categories[cat] || 35;
    const variance = catPercent - catTarget;

    categories[cat] = {
      cost: catTotal,
      revenue: catRevenue,
      food_cost_percent: Math.round(catPercent * 10) / 10,
      target: catTarget,
      variance: Math.round(variance * 10) / 10,
      is_spiked: variance > targets.spike_threshold
    };
  });

  const yieldIssues = consumption.items
    .filter(i => i.yield_percent && i.yield_percent < 75)
    .map(i => ({
      ingredient: i.ingredient,
      actual_yield: i.yield_percent,
      expected_yield: 75,
      impact: `${75 - i.yield_percent}% lower yield`
    }));

  const topWastage = (wastage.wastage_items || [])
    .sort((a, b) => b.cost_lost - a.cost_lost)
    .slice(0, 3);

  const spikeCategories = Object.entries(categories)
    .filter(([_, data]) => data.is_spiked)
    .map(([cat, data]) => ({ category: cat, ...data }));

  return {
    date: consumption.date,
    overall: {
      total_cost: totalCost,
      total_revenue: totalRevenue,
      food_cost_percent: Math.round(overallFoodCostPercent * 10) / 10,
      target: targets.overall,
      variance: Math.round((overallFoodCostPercent - targets.overall) * 10) / 10,
      is_spiked: (overallFoodCostPercent - targets.overall) > targets.spike_threshold
    },
    categories,
    spike_categories: spikeCategories,
    yield_issues: yieldIssues,
    top_wastage: topWastage,
    has_alerts: spikeCategories.length > 0 || (overallFoodCostPercent - targets.overall) > targets.spike_threshold
  };
}

// ─── Gemini AI Analysis ────────────────────────────────────────
async function getGeminiAnalysis(foodCostData) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('Gemini AI error: GEMINI_API_KEY not set in .env');
    return generateFallbackAnalysis(foodCostData);
  }

  try {
    const { GoogleGenAI } = require('@google/genai');
    const ai = new GoogleGenAI({ apiKey });

    const prompt = `You are a restaurant food cost analyst. Analyze this daily food cost report and provide a detailed WhatsApp-ready message for the restaurant owner.

STRICT FORMATTING RULES — follow exactly:
- Do NOT use any markdown. No asterisks (*), no double asterisks (**), no underscores, no hashes (#).
- Use only plain text, emojis, bullet points (•), and line breaks.
- The response must be at least 300 words. Be thorough and specific.
- Use Rs. for currency (not ₹ symbol).
- Every section listed below must be present and fully written out.

Food Cost Data:
${JSON.stringify(foodCostData, null, 2)}

Write the report in this exact structure with plain text only:

📊 DAILY FOOD COST REPORT — [Date]

OVERALL SUMMARY
Overall food cost is [X]% against a target of [Y]%. [Write 2-3 sentences explaining what this means for the business today, whether it is good or bad, and the rupee impact.]

📁 CATEGORY BREAKDOWN
• Veg: [X]% (Target: [Y]%) — [one sentence on status and what is driving it]
• Non-Veg: [X]% (Target: [Y]%) — [one sentence on status and what is driving it]
• Beverages: [X]% (Target: [Y]%) — [one sentence on status and what is driving it]

[Include this section only if spikes exist:]
🚨 SPIKE ALERT
[Write 3-4 sentences explaining which category spiked, by how much, and the financial impact on today's margins. Be specific with rupee amounts.]

🔍 ROOT CAUSE ANALYSIS
[Write 3-5 sentences identifying the specific reasons for cost overruns. Mention ingredient yield issues, wastage problems, or procurement costs if present in the data. Be direct and specific.]

✅ ACTION ITEMS FOR TODAY
1. [Specific action with a clear instruction — what to do, who should do it, and by when]
2. [Specific action]
3. [Specific action]
4. [Specific action if applicable]

🗑️ WASTAGE REPORT
[Write 2-3 sentences summarizing the top wastage items, the rupee value lost, and what should be done to reduce it tomorrow.]

💰 POTENTIAL SAVINGS
[Write 2-3 sentences calculating the weekly and monthly savings if the identified issues are fixed. Use actual numbers from the data.]

Keep the tone direct, practical, and easy to understand for a restaurant owner with no finance background.`;

    console.log('📡 Calling Gemini AI (gemini-2.0-flash)...');
    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: prompt
    });

    let text = response.text;

    // Strip any markdown stars that Gemini sneaks in despite instructions
    text = text.replace(/\*\*/g, '').replace(/\*/g, '').replace(/^#+\s*/gm, '');

    console.log('✅ Gemini AI response received successfully');
    return text;
  } catch (error) {
    console.error('❌ Gemini AI error:', error.message);
    console.error('Full error:', error);
    return generateFallbackAnalysis(foodCostData);
  }
}

function generateFallbackAnalysis(data) {
  const o = data.overall;
  const cats = data.categories;

  const statusLine = o.is_spiked
    ? `Food cost is above target by ${o.variance}%. Immediate corrective action is needed to protect margins.`
    : `Food cost is within the acceptable range. Operations are running efficiently today.`;

  let msg = `📊 DAILY FOOD COST REPORT — ${data.date}\n\n`;

  msg += `OVERALL SUMMARY\n`;
  msg += `Overall food cost is ${o.food_cost_percent}% against a target of ${o.target}%. ${statusLine} `;
  msg += `Total cost for the day was Rs.${Math.round(o.total_cost)} against total revenue of Rs.${Math.round(o.total_revenue)}, `;
  msg += `resulting in a variance of ${o.variance > 0 ? '+' : ''}${o.variance}% from the target.\n\n`;

  msg += `📁 CATEGORY BREAKDOWN\n`;
  Object.entries(cats).forEach(([cat, d]) => {
    const label = cat === 'non_veg' ? 'Non-Veg' : cat.charAt(0).toUpperCase() + cat.slice(1);
    const catStatus = d.is_spiked
      ? `Spiked by ${d.variance}% above target. Review ingredient costs and portion sizes immediately.`
      : `Within target. Continue monitoring daily.`;
    msg += `• ${label}: ${d.food_cost_percent}% (Target: ${d.target}%) — ${catStatus}\n`;
  });

  if (data.spike_categories.length > 0) {
    msg += `\n🚨 SPIKE ALERT\n`;
    data.spike_categories.forEach(s => {
      const label = s.category === 'non_veg' ? 'Non-Veg' : s.category.charAt(0).toUpperCase() + s.category.slice(1);
      const rupeeImpact = Math.round((s.variance / 100) * s.revenue);
      msg += `${label} category is at ${s.food_cost_percent}%, which is ${s.variance}% above the target of ${s.target}%. `;
      msg += `This spike is costing approximately Rs.${rupeeImpact} more than budgeted today. `;
      msg += `If not corrected, this could result in Rs.${rupeeImpact * 7} in excess cost this week alone. `;
      msg += `Investigate purchasing prices, wastage, and portion control in this category immediately.\n`;
    });
  }

  msg += `\n🔍 ROOT CAUSE ANALYSIS\n`;
  if (data.yield_issues.length > 0) {
    data.yield_issues.forEach(y => {
      msg += `${y.ingredient} is yielding only ${y.actual_yield}% against the expected ${y.expected_yield}%. `;
      msg += `This ${y.impact} is directly increasing the cost per portion and inflating food cost percentage. `;
      msg += `Check the quality of incoming stock and retrain kitchen staff on prep techniques.\n`;
    });
  } else {
    msg += `No critical yield issues detected today. Cost overruns may be driven by higher purchase prices or increased portion sizes. `;
    msg += `Cross-check today's purchase invoices against standard rates and review portion scales in the kitchen.\n`;
  }

  if (data.top_wastage.length > 0) {
    msg += `\n🗑️ WASTAGE REPORT\n`;
    const totalWastage = data.top_wastage.reduce((s, w) => s + (w.cost_lost || 0), 0);
    msg += `Total wastage cost today is Rs.${Math.round(totalWastage)}. Top wastage items:\n`;
    data.top_wastage.forEach(w => {
      msg += `• ${w.ingredient}: Rs.${Math.round(w.cost_lost)} lost — Reason: ${w.reason || 'not specified'}. `;
      msg += `Adjust prep quantities tomorrow based on yesterday's consumption pattern.\n`;
    });
  }

  msg += `\n✅ ACTION ITEMS FOR TODAY\n`;
  msg += `1. Review purchase invoices for spiked categories and compare against standard purchase rates.\n`;
  msg += `2. Check kitchen portion scales and ensure all staff are using standard recipe measurements.\n`;
  msg += `3. Reduce tomorrow's indent for high-wastage items by 10-15% based on today's leftover stock.\n`;
  msg += `4. Brief the kitchen team on yield standards and conduct a spot check on prep methods.\n`;

  const weeklySavings = Math.round(Math.abs(o.variance / 100) * o.total_revenue * 7);
  msg += `\n💰 POTENTIAL SAVINGS\n`;
  msg += `If food cost is brought back to the ${o.target}% target, the daily saving would be approximately Rs.${Math.round(Math.abs(o.variance / 100) * o.total_revenue)}. `;
  msg += `Over a week this translates to Rs.${weeklySavings}, and over a month approximately Rs.${weeklySavings * 4}. `;
  msg += `Focus on the spiked categories first for the fastest impact on profitability.\n`;

  return msg;
}

// ─── API: Generate Report ──────────────────────────────────────
app.post('/api/report/generate', async (req, res) => {
  try {
    const date = req.body.date || getDateStr();

    const consumption = readJSON(`consumption-${date}.json`) || readJSON('sample-consumption.json');
    const revenue = readJSON(`revenue-${date}.json`) || readJSON('sample-revenue.json');
    const wastage = readJSON(`wastage-${date}.json`) || readJSON('sample-wastage.json');
    const targets = readJSON('targets.json');

    consumption.date = date;
    revenue.date = date;
    wastage.date = date;

    const foodCostData = calculateFoodCost(consumption, revenue, wastage, targets);
    const aiAnalysis = await getGeminiAnalysis(foodCostData);

    const report = {
      id: uuidv4(),
      generated_at: new Date().toISOString(),
      date,
      food_cost: foodCostData,
      ai_analysis: aiAnalysis,
      status: foodCostData.has_alerts ? 'alert' : 'normal'
    };

    const reports = readJSON('reports.json') || [];
    reports.unshift(report);
    writeJSON('reports.json', reports.slice(0, 50));

    // ─── n8n / WhatsApp Automation Integration ───
    const n8nUrl = process.env.N8N_WEBHOOK_URL;
    if (n8nUrl) {
      console.log('📡 Forwarding report to n8n for WhatsApp automation...');
      // We send the formatted AI analysis and core report data
      const automationPayload = {
        recipient: process.env.WHATSAPP_PHONE,
        apikey: process.env.TEXTMEBOT_API_KEY,
        message: aiAnalysis, // The full AI analysis formatted for WhatsApp
        data: {
          date: report.date,
          overall_percent: foodCostData.overall.food_cost_percent,
          has_alerts: foodCostData.has_alerts
        }
      };

      fetch(n8nUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(automationPayload)
      }).catch(err => console.error('⚠️ n8n automation failed:', err.message));
    }

    res.json({ success: true, report });
  } catch (error) {
    console.error('Report generation error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ─── API: Get Report ───────────────────────────────────────────
app.get('/api/report/:date', (req, res) => {
  const reports = readJSON('reports.json') || [];
  const report = reports.find(r => r.date === req.params.date);
  if (report) {
    res.json(report);
  } else {
    res.status(404).json({ error: 'Report not found for this date' });
  }
});

app.get('/api/reports/history', (req, res) => {
  const reports = readJSON('reports.json') || [];
  res.json(reports);
});

// ─── API: n8n Webhook Endpoint ─────────────────────────────────
app.post('/api/n8n/trigger', async (req, res) => {
  try {
    const date = req.body.date || getDateStr();
    const consumption = readJSON(`consumption-${date}.json`) || readJSON('sample-consumption.json');
    const revenue = readJSON(`revenue-${date}.json`) || readJSON('sample-revenue.json');
    const wastage = readJSON(`wastage-${date}.json`) || readJSON('sample-wastage.json');
    const targets = readJSON('targets.json');

    consumption.date = date;
    revenue.date = date;
    wastage.date = date;

    const foodCostData = calculateFoodCost(consumption, revenue, wastage, targets);
    const aiAnalysis = await getGeminiAnalysis(foodCostData);

    const report = {
      id: uuidv4(),
      generated_at: new Date().toISOString(),
      date,
      food_cost: foodCostData,
      ai_analysis: aiAnalysis,
      status: foodCostData.has_alerts ? 'alert' : 'normal'
    };

    const reports = readJSON('reports.json') || [];
    reports.unshift(report);
    if (reports.length > 30) reports.length = 30;
    writeJSON('reports.json', reports);

    res.json({
      success: true,
      whatsapp_message: aiAnalysis,
      report_summary: {
        date: report.date,
        overall_percent: foodCostData.overall.food_cost_percent,
        target: foodCostData.overall.target,
        has_alerts: foodCostData.has_alerts,
        spike_categories: foodCostData.spike_categories.map(s => s.category)
      },
      full_report: report
    });
  } catch (error) {
    console.error('n8n trigger error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ─── API: WhatsApp Send (Cloud API) ─────────────────────────────
app.post('/api/whatsapp/send', async (req, res) => {
  try {
    const to = normalizeIndianNumberToE164Digits(req.body?.to || process.env.WHATSAPP_PHONE);
    const message = String(req.body?.message || '').trim();

    if (!to) return res.status(400).json({ success: false, error: 'Missing "to" phone number' });
    if (!message) return res.status(400).json({ success: false, error: 'Missing "message"' });

    const result = await sendWhatsAppText({ to, body: message });
    res.json({ success: true, to, result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ─── API: Dashboard Summary ────────────────────────────────────
app.get('/api/dashboard/:date?', async (req, res) => {
  try {
    const date = getDateStr(req.params.date);
    const consumption = readJSON(`consumption-${date}.json`) || readJSON('sample-consumption.json');
    const revenue = readJSON(`revenue-${date}.json`) || readJSON('sample-revenue.json');
    const wastage = readJSON(`wastage-${date}.json`) || readJSON('sample-wastage.json');
    const targets = readJSON('targets.json');

    consumption.date = date;
    revenue.date = date;
    wastage.date = date;

    const foodCostData = calculateFoodCost(consumption, revenue, wastage, targets);
    const reports = readJSON('reports.json') || [];
    const latestReport = reports.find(r => r.date === date);

    res.json({
      date,
      food_cost: foodCostData,
      latest_ai_analysis: latestReport ? latestReport.ai_analysis : null,
      recent_reports: reports.slice(0, 7)
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: error.message });
  }
});

// ─── Start Server ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🍽️  Food Cost Tracker Agent running on http://localhost:${PORT}`);
  console.log(`📊 Dashboard: http://localhost:${PORT}`);
  console.log(`🔗 n8n Webhook: POST http://localhost:${PORT}/api/n8n/trigger`);
  console.log(`🤖 Gemini AI: ${process.env.GEMINI_API_KEY ? 'Configured ✅' : 'Not configured ⚠️'}\n`);
});