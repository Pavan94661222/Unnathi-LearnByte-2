# 🏛️ Know Your Constituency (No-Frontend)

A specialized automation service that provides community insights and answers for residents of **Rajarajeshwarinagar (RR Nagar)**, delivered directly to WhatsApp.

## How it works
This agent runs as a background service without a frontend. All interactions are handled via **n8n**.

1. **Trigger**: n8n triggers the process (e.g., via Webhook or Cron).
2. **AI Insight**: n8n sends a query to the agent's backend (`http://localhost:3006/api/ask`).
3. **Gemini 3.5 Flash**: The agent analyzes local constituency data and generates a helpful, bilingual response.
4. **WhatsApp Delivery**: n8n receives the formatted message and sends it to your phone via **TextMeBot**.

## Setup

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Configure Environment**:
   The `.env` file is already configured with your keys and port 3006.

3. **Run the Service**:
   ```bash
   node server.js
   ```

4. **n8n Workflow**:
   - Import [constituency-workflow.json](n8n/constituency-workflow.json) into n8n.
   - Activate the workflow.

## Project Structure
- `server.js`: Backend insight service.
- `data/`: Local constituency database.
- `n8n/`: The automation workflow JSON.
