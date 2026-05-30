# 🕉️ Bhagavad Gita Agent

A spiritual motivation tool that provides Bhagavad Gita slokas with translations and explanations in both **Kannada** and **English**, sent directly to your WhatsApp.

## Features
- **Personalized Wisdom**: Enter a topic or mood to get a relevant sloka.
- **Bilingual Support**: Full translation and explanation in Kannada and English.
- **WhatsApp Integration**: Sends a beautifully formatted motivational message to your phone.
- **n8n Automation**: Integrated with n8n for reliable message delivery via TextMeBot.

## Setup

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Configure Environment**:
   Update the `.env` file with your details:
   ```env
   PORT=3002
   GEMINI_API_KEY=your_key
   WHATSAPP_PHONE=919380365439
   TEXTMEBOT_API_KEY=8dN8Eaco11N8
   N8N_WEBHOOK_URL=http://localhost:5678/webhook-test/gita-agent
   ```

3. **Run the Project**:
   ```bash
   node server.js
   ```
   Available at `http://localhost:3002`.

## n8n Workflow
The workflow JSON is located in `n8n/gita-workflow.json`.
1. Import this into n8n.
2. Ensure it is set to **Execute** when testing.
3. The webhook path is `/gita-agent`.

## Project Structure
- `server.js`: Node.js/Express backend with Gemini 3.5 Flash integration.
- `public/`: Beautifully designed frontend for getting wisdom.
- `data/`: Local storage for sloka history.
- `n8n/`: n8n workflow for WhatsApp delivery.
