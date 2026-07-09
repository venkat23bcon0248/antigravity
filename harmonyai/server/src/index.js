const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');
const config = require('./config');
const { initDb } = require('./database/init');
const { apiLimiter } = require('./middleware/rateLimit');

const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const playlistRoutes = require('./routes/playlist.routes');
const playbackRoutes = require('./routes/playback.routes');
const searchRoutes = require('./routes/search.routes');
const recommendationRoutes = require('./routes/recommendation.routes');
const aiRoutes = require('./routes/ai.routes');

const app = express();

// Middleware
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/api', apiLimiter);

// Ensure storage directories exist
for (const dir of [config.storage.audio, config.storage.hls]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Static files
app.use('/hls', express.static(config.storage.hls, {
  setHeaders: (res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Cache-Control', 'no-cache');
  },
}));

// Serve client SPA
const clientDir = path.join(__dirname, '../../client');
app.use(express.static(clientDir));

// API Routes
app.use('/api', authRoutes);
app.use('/api', userRoutes);
app.use('/api', playlistRoutes);
app.use('/api', playbackRoutes);
app.use('/api', searchRoutes);
app.use('/api', recommendationRoutes);
app.use('/api', aiRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Songs listing (for browsing)
app.get('/api/songs', (req, res) => {
  const { queryAll } = require('./database/init');
  const limit = Number(req.query.limit) || 50;
  const offset = Number(req.query.offset) || 0;
  const songs = queryAll(
    `SELECT s.id, s.title, s.duration, s.genre, s.file_url, s.mood,
            a.name as artist, a.id as artist_id,
            al.title as album, al.id as album_id
     FROM songs s
     JOIN artists a ON a.id = s.artist_id
     LEFT JOIN albums al ON al.id = s.album_id
     ORDER BY s.id
     LIMIT ? OFFSET ?`,
    [limit, offset]
  );
  res.json({ songs });
});

// Artists listing
app.get('/api/artists', (req, res) => {
  const { queryAll } = require('./database/init');
  const artists = queryAll(
    `SELECT a.id, a.name, a.bio, a.image_url,
            COUNT(s.id) as song_count
     FROM artists a
     LEFT JOIN songs s ON s.artist_id = a.id
     GROUP BY a.id
     ORDER BY a.name`
  );
  res.json({ artists });
});

// Artist detail with songs
app.get('/api/artists/:id', (req, res) => {
  const { queryAll, queryOne } = require('./database/init');
  const artist = queryOne('SELECT id, name, bio, image_url FROM artists WHERE id = ?', [Number(req.params.id)]);
  if (!artist) return res.status(404).json({ error: 'Artist not found' });

  const songs = queryAll(
    `SELECT s.id, s.title, s.duration, s.genre, s.file_url,
            al.title as album
     FROM songs s
     LEFT JOIN albums al ON al.id = s.album_id
     WHERE s.artist_id = ?
     ORDER BY s.title`,
    [Number(req.params.id)]
  );

  const albums = queryAll(
    `SELECT id, title, release_date, cover_url FROM albums WHERE artist_id = ? ORDER BY release_date DESC`,
    [Number(req.params.id)]
  );

  res.json({ ...artist, songs, albums });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(clientDir, 'index.html'));
});

// Start server
async function start() {
  await initDb();

  // Auto-seed if database is empty
  const { queryOne } = require('./database/init');
  const userCount = queryOne('SELECT COUNT(*) as count FROM users');
  if (!userCount || userCount.count === 0) {
    console.log('[SERVER] Empty database detected, running seeder...');
    const { seed } = require('./database/seed');
    await seed();
  }

  app.listen(config.port, config.host, () => {
    console.log(`\n  ♫ HarmonyAI Server running at http://localhost:${config.port}\n`);
  });
}

start().catch(err => {
  console.error('[SERVER] Fatal error:', err);
  process.exit(1);
});

module.exports = app;
