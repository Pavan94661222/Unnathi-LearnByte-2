require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { GoogleGenAI } = require('@google/genai');

const app = express();
const PORT = process.env.PORT || 3004;

app.use(express.json());

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);

function writeJSON(filename, data) {
    const filepath = path.join(DATA_DIR, filename);
    fs.writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf8');
}

// ─── Gemini AI Stock Analysis ──────────────────────────────────
async function analyzeStockData(stockData) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY not set');

    const ai = new GoogleGenAI({ apiKey });
    const prompt = `You are a professional Stock Market Analyst. 
Analyze the following real-time stock data and provide a concise update for a retail investor.

Stock Data: ${JSON.stringify(stockData)}

STRICT OUTPUT FORMAT:
Provide the output in JSON format with these keys:
1. "summary": "A 2-sentence market summary in English",
2. "analysis_en": "Detailed analysis in English",
3. "analysis_kn": "Detailed analysis in Kannada (ಕನ್ನಡ)",
4. "whatsappMessage": "A professional WhatsApp update with emojis, stock prices, percentage changes, and a brief insight in both English and Kannada."

Ensure the tone is objective and informative.
Return ONLY the JSON. No markdown formatting like \`\`\`json.`;

    try {
        console.log('📡 Calling Gemini AI (gemini-3.5-flash) for Stock Analysis...');
        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash",
            contents: prompt
        });

        console.log('✅ Received response from Gemini');
        let text = response.text;
        
        if (!text) {
            console.error('❌ No text in Gemini response');
            throw new Error('Empty response from AI');
        }
        
        // Clean up the response if it contains markdown code blocks
        text = text.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(text);
    } catch (error) {
        console.error('❌ Gemini AI error details:', error);
        throw error;
    }
}

// ─── API Endpoints ──────────────────────────────────────────────
app.post('/api/analyze-stocks', async (req, res) => {
    try {
        const stockData = req.body;
        console.log('📈 Received stock data for analysis...');
        
        const analysis = await analyzeStockData(stockData);
        
        // Log to history
        const record = {
            id: uuidv4(),
            input: stockData,
            output: analysis,
            timestamp: new Date().toISOString()
        };
        
        let history = [];
        const historyPath = path.join(DATA_DIR, 'history.json');
        if (fs.existsSync(historyPath)) {
            history = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
        }
        history.push(record);
        writeJSON('history.json', history);

        res.json({ success: true, data: analysis });
    } catch (error) {
        console.error('API Error:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Health check
app.get('/status', (req, res) => {
    res.json({ status: 'Stock Market Agent is active', port: PORT });
});

app.listen(PORT, () => {
    console.log(`📈 Stock Market Agent service running on http://localhost:${PORT}`);
});
