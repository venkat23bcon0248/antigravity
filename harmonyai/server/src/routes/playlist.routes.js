const express = require('express');
const { authMiddleware, optionalAuth } = require('../middleware/auth');
const playlistService = require('../services/playlist');

const router = express.Router();

router.post('/playlists', authMiddleware, (req, res) => {
  const { title, description, is_public } = req.body;
  if (!title) return res.status(400).json({ error: 'Title is required' });

  const result = playlistService.createPlaylist(req.user.id, title, description, is_public);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.status(201).json(result.data);
});

router.get('/playlists/public', (req, res) => {
  const result = playlistService.getPublicPlaylists(Number(req.query.limit) || 20);
  res.json(result.data);
});

router.get('/playlists/mine', authMiddleware, (req, res) => {
  const result = playlistService.getUserPlaylists(req.user.id);
  res.json(result.data);
});

router.get('/playlists/:id', optionalAuth, (req, res) => {
  const userId = req.user?.id || null;
  const result = playlistService.getPlaylist(Number(req.params.id), userId);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result.data);
});

router.put('/playlists/:id', authMiddleware, (req, res) => {
  const result = playlistService.updatePlaylist(Number(req.params.id), req.user.id, req.body);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result.data);
});

router.delete('/playlists/:id', authMiddleware, (req, res) => {
  const result = playlistService.deletePlaylist(Number(req.params.id), req.user.id);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result.data);
});

router.post('/playlists/:id/songs', authMiddleware, (req, res) => {
  const { song_id } = req.body;
  if (!song_id) return res.status(400).json({ error: 'song_id is required' });

  const result = playlistService.addSongToPlaylist(Number(req.params.id), req.user.id, Number(song_id));
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.status(201).json(result.data);
});

router.delete('/playlists/:id/songs/:songId', authMiddleware, (req, res) => {
  const result = playlistService.removeSongFromPlaylist(
    Number(req.params.id), req.user.id, Number(req.params.songId)
  );
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result.data);
});

module.exports = router;
