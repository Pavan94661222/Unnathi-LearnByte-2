# 📈 Stock Market Agent (No-Frontend)

A specialized agent that provides real-time stock market updates and AI-powered analysis in **English** and **Kannada**, delivered directly to WhatsApp.

## How it works
This agent is designed to be fully automated via **n8n**. It has no frontend; instead, it runs as a background service that n8n communicates with.

1. **n8n Trigger**: A Cron node triggers every hour during market sessions.
2. **Data Fetching**: n8n fetches real-time market data (e.g., Top Gainers/Losers) from a financial API.
3. **AI Analysis**: n8n sends this raw data to this agent's backend (`http://localhost:3004/api/analyze-stocks`).
4. **Gemini 3.5 Flash**: The agent uses Gemini to analyze the data and generate a bilingual update.
5. **WhatsApp Delivery**: n8n receives the formatted message and sends it to your phone via **TextMeBot**.

## Setup

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Configure Environment**:
   The `.env` file is already pre-configured with your keys and port 3004.

3. **Run the Service**:
   ```bash
   node server.js
   ```

4. **n8n Workflow**:
   - Import [stock-workflow.json](n8n/stock-workflow.json) into n8n.
   - Activate the workflow.

## Project Structure
- `server.js`: Backend analysis service.
- `data/`: Storage for analysis history.
- `n8n/`: The automation workflow JSON.
