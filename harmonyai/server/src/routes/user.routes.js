const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const userService = require('../services/user');

const router = express.Router();

router.get('/me', authMiddleware, (req, res) => {
  const result = userService.getProfile(req.user.id);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result.data);
});

router.post('/users/:id/follow', authMiddleware, (req, res) => {
  const result = userService.followUser(req.user.id, Number(req.params.id));
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result.data);
});

router.get('/users/:id/followers', (req, res) => {
  const result = userService.getFollowers(Number(req.params.id));
  res.json(result.data);
});

router.get('/users/:id/following', (req, res) => {
  const result = userService.getFollowing(Number(req.params.id));
  res.json(result.data);
});

router.post('/songs/:id/like', authMiddleware, (req, res) => {
  const result = userService.likeSong(req.user.id, Number(req.params.id));
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result.data);
});

router.get('/me/liked', authMiddleware, (req, res) => {
  const result = userService.getLikedSongs(req.user.id);
  res.json(result.data);
});

module.exports = router;
