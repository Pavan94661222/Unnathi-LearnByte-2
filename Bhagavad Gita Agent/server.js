require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { GoogleGenAI } = require('@google/genai');

const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);

function readJSON(filename) {
    const filepath = path.join(DATA_DIR, filename);
    if (!fs.existsSync(filepath)) return null;
    return JSON.parse(fs.readFileSync(filepath, 'utf8'));
}

function writeJSON(filename, data) {
    const filepath = path.join(DATA_DIR, filename);
    fs.writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf8');
}

// ─── Gemini AI Gita Sloka Generation ────────────────────────────
async function generateGitaContent(topic) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY not set');

    const ai = new GoogleGenAI({ apiKey });
    const prompt = `You are a Bhagavad Gita expert. 
Provide a relevant Sanskrit Sloka based on the topic: "${topic || 'Daily Motivation'}".
STRICT OUTPUT FORMAT:
Provide the output in JSON format with these keys:
1. "chapter": Number,
2. "verse": Number,
3. "sloka": "Sanskrit text",
4. "transliteration": "English pronunciation",
5. "english": { "translation": "...", "explanation": "..." },
6. "kannada": { "translation": "...", "explanation": "..." },
7. "whatsappMessage": "A beautiful formatted message with emojis for daily motivation containing both English and Kannada meanings."

Ensure the Kannada translation is accurate and meaningful. 
Return ONLY the JSON. No markdown.`;

    try {
        console.log('📡 Calling Gemini AI for Gita Sloka...');
        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash",
            contents: prompt
        });

        let text = response.text;
        text = text.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(text);
    } catch (error) {
        console.error('❌ Gemini AI error:', error.message);
        throw error;
    }
}

// ─── API Endpoints ──────────────────────────────────────────────
app.post('/api/generate-sloka', async (req, res) => {
    try {
        const slokaData = await generateGitaContent(req.body.topic);
        const recordId = uuidv4();
        const record = { id: recordId, data: slokaData, timestamp: new Date().toISOString() };
        
        let history = readJSON('history.json') || [];
        history.push(record);
        writeJSON('history.json', history);

        // Forward to n8n
        const n8nUrl = process.env.N8N_WEBHOOK_URL;
        if (n8nUrl) {
            fetch(n8nUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    recipient: process.env.WHATSAPP_PHONE,
                    apikey: process.env.TEXTMEBOT_API_KEY,
                    message: slokaData.whatsappMessage 
                })
            }).catch(err => console.error('⚠️ n8n failed:', err.message));
        }

        res.json({ success: true, data: slokaData });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/history', (req, res) => {
    res.json(readJSON('history.json') || []);
});

app.listen(PORT, () => {
    console.log(`🕉️ Bhagavad Gita Agent running on http://localhost:${PORT}`);
});
