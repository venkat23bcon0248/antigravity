const express = require('express');
const { authMiddleware, optionalAuth } = require('../middleware/auth');
const playbackService = require('../services/playback');

const router = express.Router();

router.get('/songs/:id/stream', optionalAuth, (req, res) => {
  const result = playbackService.getStreamUrl(Number(req.params.id));
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result.data);
});

router.post('/listen', authMiddleware, (req, res) => {
  const { song_id, duration_listened } = req.body;
  if (!song_id || duration_listened === undefined) {
    return res.status(400).json({ error: 'song_id and duration_listened are required' });
  }

  const result = playbackService.logListenEvent(req.user.id, Number(song_id), Number(duration_listened));
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result.data);
});

module.exports = router;
