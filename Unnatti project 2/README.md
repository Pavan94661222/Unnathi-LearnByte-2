# 🍽️ Food Cost Percentage Daily Tracker Agent

A smart restaurant management tool that calculates daily food cost percentages, detects spikes, and sends actionable alerts via WhatsApp — powered by **n8n**, **Gemini AI**, and a premium web dashboard.

## 🎯 What It Does

Every morning, this agent:
1. **Calculates** yesterday's food cost percentage (ingredients consumed vs revenue)
2. **Breaks down** costs by category (Veg / Non-Veg / Beverages)
3. **Detects spikes** when food cost exceeds target by 3%+
4. **Identifies root causes** (low yield, supplier quality, wastage)
5. **Recommends actions** via Gemini AI analysis
6. **Alerts owner** on WhatsApp with a concise daily report

## 📊 Example Output

```
📊 DAILY FOOD COST REPORT — April 24, 2026

🔢 Overall: 39.2% (Target: 35%) 🔴

📁 Category Breakdown:
• Veg: 28.5% (Target: 30%) ✅
• Non-Veg: 47.3% (Target: 40%) ⚠️
• Beverages: 22.1% (Target: 25%) ✅

🚨 SPIKE ALERT: Non-veg dishes at 47.3% — 7.3% above target

🔍 ROOT CAUSE: Chicken yield low (68% vs 75% expected)
   — Likely supplier quality issue with current batch

✅ ACTION ITEMS:
1. Check Thursday's chicken batch, weigh samples
2. Raise quality issue with Mukesh Poultry today
3. Consider alternate supplier for weekend stock

💰 POTENTIAL SAVINGS: ₹12,000–18,000/week if resolved
```

## 🛠️ Tech Stack

| Component | Technology |
|-----------|-----------|
| Dashboard | HTML/CSS/JS (Premium dark theme) |
| Backend | Node.js / Express |
| AI Analysis | Google Gemini 2.0 Flash |
| Automation | n8n (workflow orchestration) |
| Alerts | WhatsApp Business API |

## 🚀 Quick Start

### 1. Install Dependencies
```bash
cd "Unnatti project 2"
npm install
```

### 2. Configure Environment
```bash
# Edit .env file with your settings
# Gemini API key is pre-configured
```

### 3. Start the Server
```bash
npm start
```
Dashboard opens at: **http://localhost:3000**

### 4. Set Up n8n
```bash
npx n8n
```
Then import `n8n/food-cost-tracker-workflow.json` — see [n8n/README.md](n8n/README.md)

## 📁 Project Structure

```
├── server.js                           # Express API server
├── package.json                        # Dependencies
├── .env                                # Environment config
├── public/
│   ├── index.html                      # Dashboard UI
│   ├── styles.css                      # Premium dark theme
│   └── app.js                          # Frontend logic
├── data/
│   ├── targets.json                    # Food cost targets
│   ├── sample-consumption.json         # Sample kitchen log
│   ├── sample-revenue.json             # Sample POS data
│   ├── sample-wastage.json             # Sample wastage log
│   └── reports.json                    # Generated reports
└── n8n/
    ├── food-cost-tracker-workflow.json  # n8n workflow (importable)
    └── README.md                       # n8n setup guide
```

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/dashboard/:date` | Get dashboard data |
| POST | `/api/report/generate` | Generate AI report |
| GET | `/api/reports/history` | Get past reports |
| POST | `/api/n8n/trigger` | n8n webhook endpoint |
| GET/POST | `/api/consumption/:date` | Consumption CRUD |
| GET/POST | `/api/revenue/:date` | Revenue CRUD |
| GET/POST | `/api/wastage/:date` | Wastage CRUD |
| GET/PUT | `/api/targets` | Target thresholds |

## 💡 Key Insight

> Most restaurateurs discover food cost issues at month-end. A 5% food cost spike discovered **daily** recovers **₹8,000–25,000 weekly** that would otherwise be quietly lost to poor yield or waste.
