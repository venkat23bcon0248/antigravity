const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const recService = require('../services/recommendation');

const router = express.Router();

router.get('/recommendations', authMiddleware, (req, res) => {
  const count = Number(req.query.count) || 20;
  const songs = recService.getRecommendations(req.user.id, count);
  res.json({ songs });
});

router.get('/discover-weekly', authMiddleware, (req, res) => {
  const result = recService.getDiscoverWeekly(req.user.id);
  res.json(result);
});

router.get('/popular', (req, res) => {
  const songs = recService.getPopularSongs(Number(req.query.limit) || 20);
  res.json({ songs });
});

router.get('/recently-played', authMiddleware, (req, res) => {
  const songs = recService.getRecentlyPlayed(req.user.id, Number(req.query.limit) || 10);
  res.json({ songs });
});

module.exports = router;
