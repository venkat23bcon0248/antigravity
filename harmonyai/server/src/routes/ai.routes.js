const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const aiService = require('../services/ai');

const router = express.Router();

router.post('/ai/playlist', authMiddleware, async (req, res) => {
  const { prompt, count } = req.body;
  if (!prompt) {
    return res.status(400).json({ error: 'prompt is required' });
  }

  try {
    const result = await aiService.generatePlaylist(prompt, Number(count) || 10);
    res.json(result);
  } catch (err) {
    console.error('[AI] Error:', err.message);
    res.status(500).json({ error: 'Failed to generate playlist' });
  }
});

module.exports = router;
