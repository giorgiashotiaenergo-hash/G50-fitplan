import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { handleGenerateSplit, handleAIChat } from './api/aiSplitHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.post('/api/ai/generate-split', async (req, res) => {
  try {
    const result = await handleGenerateSplit(req.body);
    res.json(result);
  } catch (err) {
    console.error('AI Split generation error:', err);
    res.status(500).json({ error: err.message || 'AI generation failed' });
  }
});

app.post('/api/ai/chat', async (req, res) => {
  try {
    const result = await handleAIChat(req.body);
    res.json(result);
  } catch (err) {
    console.error('AI Chat error:', err);
    res.status(500).json({ error: err.message || 'AI chat failed' });
  }
});

app.use((req, res, next) => {
  // Prevent browser caching of HTML entry point, manifest, and service worker scripts
  if (
    req.path === '/' ||
    req.path === '/index.html' ||
    req.path === '/sw.js' ||
    req.path === '/sw.mjs' ||
    req.path === '/registerSW.js' ||
    req.path === '/manifest.webmanifest' ||
    req.path === '/version.json' ||
    req.path.endsWith('.html')
  ) {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
  next();
});

app.use(express.static(path.join(__dirname, 'dist')));

app.get('*', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});
