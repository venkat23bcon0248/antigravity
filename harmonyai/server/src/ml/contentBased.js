const { queryAll, queryOne } = require('../database/init');

/**
 * Content-Based Filtering
 * Builds feature vectors from song metadata (genre, mood, tempo, energy)
 * and computes cosine similarity against user preference profile.
 */

const GENRE_MAP = {};
const MOOD_MAP = {};
let genreIdx = 0;
let moodIdx = 0;

function getGenreIndex(genre) {
  if (!genre) return -1;
  if (!(genre in GENRE_MAP)) GENRE_MAP[genre] = genreIdx++;
  return GENRE_MAP[genre];
}

function getMoodIndex(mood) {
  if (!mood) return -1;
  if (!(mood in MOOD_MAP)) MOOD_MAP[mood] = moodIdx++;
  return MOOD_MAP[mood];
}

function buildFeatureVector(song) {
  const genres = Object.keys(GENRE_MAP).length || 10;
  const moods = Object.keys(MOOD_MAP).length || 8;
  const vecLength = genres + moods + 2; // +2 for normalized tempo and energy

  const vec = new Float64Array(vecLength);

  const gi = getGenreIndex(song.genre);
  if (gi >= 0 && gi < genres) vec[gi] = 1.0;

  const mi = getMoodIndex(song.mood);
  if (mi >= 0) vec[genres + mi] = 1.0;

  // Normalized tempo (60-200 BPM range)
  vec[genres + moods] = song.tempo ? (song.tempo - 60) / 140 : 0.5;
  // Energy (already 0-1)
  vec[genres + moods + 1] = song.energy || 0.5;

  return vec;
}

function cosineSimilarity(a, b) {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function getUserPreferenceProfile(userId) {
  // Build profile from liked songs and heavily-listened songs
  const likedSongs = queryAll(
    `SELECT s.genre, s.mood, s.tempo, s.energy
     FROM user_likes ul
     JOIN songs s ON s.id = ul.song_id
     WHERE ul.user_id = ?`,
    [userId]
  );

  const listenedSongs = queryAll(
    `SELECT s.genre, s.mood, s.tempo, s.energy, SUM(le.duration_listened) as total
     FROM listen_events le
     JOIN songs s ON s.id = le.song_id
     WHERE le.user_id = ?
     GROUP BY le.song_id
     ORDER BY total DESC
     LIMIT 20`,
    [userId]
  );

  const allSongs = [...likedSongs, ...listenedSongs];
  if (allSongs.length === 0) return null;

  // Average feature vectors
  const vectors = allSongs.map(s => buildFeatureVector(s));
  const avgVec = new Float64Array(vectors[0].length);
  for (const vec of vectors) {
    for (let i = 0; i < vec.length; i++) {
      avgVec[i] += vec[i] / vectors.length;
    }
  }

  return avgVec;
}

function recommend(userId, topN = 20) {
  // Initialize genre/mood maps from all songs
  const allSongs = queryAll('SELECT id, genre, mood, tempo, energy FROM songs');
  for (const s of allSongs) {
    getGenreIndex(s.genre);
    getMoodIndex(s.mood);
  }

  const profile = getUserPreferenceProfile(userId);
  if (!profile) {
    // Cold start: return popular songs
    return queryAll(
      `SELECT s.id as songId, COUNT(le.id) as score
       FROM songs s
       LEFT JOIN listen_events le ON le.song_id = s.id
       GROUP BY s.id
       ORDER BY score DESC
       LIMIT ?`,
      [topN]
    );
  }

  // Score all songs against user profile
  const listened = new Set(
    queryAll('SELECT DISTINCT song_id FROM listen_events WHERE user_id = ?', [userId])
      .map(r => r.song_id)
  );

  const scores = [];
  for (const song of allSongs) {
    if (listened.has(song.id)) continue;
    const vec = buildFeatureVector(song);
    const score = cosineSimilarity(profile, vec);
    scores.push({ songId: song.id, score });
  }

  scores.sort((a, b) => b.score - a.score);
  return scores.slice(0, topN);
}

module.exports = { recommend };
