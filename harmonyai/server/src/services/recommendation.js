const { queryAll, queryOne } = require('../database/init');
const collaborative = require('../ml/collaborative');
const contentBased = require('../ml/contentBased');

/**
 * Hybrid Recommendation Service
 * Blends Collaborative Filtering (70%) and Content-Based Filtering (30%)
 */

function getRecommendations(userId, count = 20) {
  let cfScores = [];
  let cbfScores = [];

  try {
    cfScores = collaborative.recommend(userId, count * 2);
  } catch (err) {
    console.error('[REC] CF error:', err.message);
  }

  try {
    cbfScores = contentBased.recommend(userId, count * 2);
  } catch (err) {
    console.error('[REC] CBF error:', err.message);
  }

  // Normalize scores to 0-1
  const normalize = (scores) => {
    if (scores.length === 0) return scores;
    const max = Math.max(...scores.map(s => s.score));
    const min = Math.min(...scores.map(s => s.score));
    const range = max - min || 1;
    return scores.map(s => ({ ...s, score: (s.score - min) / range }));
  };

  cfScores = normalize(cfScores);
  cbfScores = normalize(cbfScores);

  // Blend: 70% CF + 30% CBF
  const blended = {};
  for (const s of cfScores) {
    blended[s.songId] = (blended[s.songId] || 0) + s.score * 0.7;
  }
  for (const s of cbfScores) {
    blended[s.songId] = (blended[s.songId] || 0) + s.score * 0.3;
  }

  // Sort and fetch full song data
  const sorted = Object.entries(blended)
    .sort(([, a], [, b]) => b - a)
    .slice(0, count)
    .map(([songId]) => Number(songId));

  if (sorted.length === 0) {
    // Fallback: popular songs
    return getPopularSongs(count);
  }

  const songs = [];
  for (const songId of sorted) {
    const song = queryOne(
      `SELECT s.id, s.title, s.duration, s.genre, s.file_url, s.mood,
              a.name as artist, al.title as album
       FROM songs s
       JOIN artists a ON a.id = s.artist_id
       LEFT JOIN albums al ON al.id = s.album_id
       WHERE s.id = ?`,
      [songId]
    );
    if (song) songs.push(song);
  }

  return songs;
}

function getPopularSongs(limit = 20) {
  return queryAll(
    `SELECT s.id, s.title, s.duration, s.genre, s.file_url,
            a.name as artist, al.title as album,
            COUNT(le.id) as play_count
     FROM songs s
     JOIN artists a ON a.id = s.artist_id
     LEFT JOIN albums al ON al.id = s.album_id
     LEFT JOIN listen_events le ON le.song_id = s.id
     GROUP BY s.id
     ORDER BY play_count DESC
     LIMIT ?`,
    [limit]
  );
}

function getDiscoverWeekly(userId) {
  return {
    title: 'Discover Weekly',
    description: 'Your personalized mix of fresh tracks',
    songs: getRecommendations(userId, 30),
  };
}

function getRecentlyPlayed(userId, limit = 10) {
  return queryAll(
    `SELECT DISTINCT s.id, s.title, s.duration, s.genre, s.file_url,
            a.name as artist, al.title as album,
            MAX(le.timestamp) as last_played
     FROM listen_events le
     JOIN songs s ON s.id = le.song_id
     JOIN artists a ON a.id = s.artist_id
     LEFT JOIN albums al ON al.id = s.album_id
     WHERE le.user_id = ?
     GROUP BY s.id
     ORDER BY last_played DESC
     LIMIT ?`,
    [userId, limit]
  );
}

module.exports = { getRecommendations, getPopularSongs, getDiscoverWeekly, getRecentlyPlayed };
