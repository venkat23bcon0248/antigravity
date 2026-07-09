const express = require('express');
const searchService = require('../services/search');

const router = express.Router();

router.get('/search', (req, res) => {
  const { q, type, limit } = req.query;
  const result = searchService.search(q, type, Number(limit) || 20);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result.data);
});

module.exports = router;
