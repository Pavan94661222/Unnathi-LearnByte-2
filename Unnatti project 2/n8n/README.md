# n8n Workflow — Food Cost Daily Tracker Agent

## Quick Setup

### 1. Install & Start n8n
```bash
npx n8n
```
This opens n8n at `http://localhost:5678`

### 2. Import Workflow
1. Open n8n → **Workflows** → **Import from File**
2. Select `food-cost-tracker-workflow.json`
3. The workflow will appear with all nodes pre-configured

### 3. Configure Your API URL
- Click on **"Fetch Food Cost Report"** node
- Update the URL to match your server (default: `http://localhost:3000/api/n8n/trigger`)

### 4. Configure WhatsApp (Optional)
1. Create a **WhatsApp Business API** account at [Meta for Developers](https://developers.facebook.com/)
2. Get your **Phone Number ID** and **Access Token**
3. In n8n, go to **Credentials** → Add **WhatsApp Business Cloud API**
4. Enable the "Send WhatsApp Alert" and "Send WhatsApp Summary" nodes (they're disabled by default)

### 5. Activate Workflow
- Toggle the **Active** switch on the workflow
- It will run daily at **7:00 AM** automatically

## Workflow Flow

```
Schedule (7AM Daily) → Fetch Report from API → Process Data → Check for Spikes
                                                                  ↓
                                                    ┌─── YES: Format Alert → WhatsApp 🚨
                                                    └─── NO:  Format Summary → WhatsApp ✅
```

## Manual Testing
- Click **"Manual Trigger"** node → **Execute Workflow** to test without waiting for schedule
- Make sure your backend server is running (`npm start`)

## Environment Variables (in n8n)
| Variable | Description |
|----------|-------------|
| `WHATSAPP_PHONE` | Owner's phone number with country code |
| `WHATSAPP_PHONE_NUMBER_ID` | From Meta Business Suite |
