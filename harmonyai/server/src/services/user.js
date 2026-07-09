const { runStmt, queryAll, queryOne } = require('../database/init');

function getProfile(userId) {
  const user = queryOne(
    'SELECT id, name, email, avatar_url, created_at FROM users WHERE id = ?',
    [userId]
  );
  if (!user) return { error: 'User not found', status: 404 };

  const followers = queryOne('SELECT COUNT(*) as count FROM user_follows WHERE follows_user_id = ?', [userId]);
  const following = queryOne('SELECT COUNT(*) as count FROM user_follows WHERE user_id = ?', [userId]);
  const likedCount = queryOne('SELECT COUNT(*) as count FROM user_likes WHERE user_id = ?', [userId]);

  return {
    data: {
      ...user,
      followers_count: followers?.count || 0,
      following_count: following?.count || 0,
      liked_songs_count: likedCount?.count || 0,
    },
  };
}

function followUser(userId, targetUserId) {
  if (userId === targetUserId) {
    return { error: 'Cannot follow yourself', status: 400 };
  }
  const target = queryOne('SELECT id FROM users WHERE id = ?', [targetUserId]);
  if (!target) return { error: 'User not found', status: 404 };

  const existing = queryOne(
    'SELECT user_id FROM user_follows WHERE user_id = ? AND follows_user_id = ?',
    [userId, targetUserId]
  );

  if (existing) {
    runStmt('DELETE FROM user_follows WHERE user_id = ? AND follows_user_id = ?', [userId, targetUserId]);
    return { data: { following: false } };
  } else {
    runStmt('INSERT INTO user_follows (user_id, follows_user_id) VALUES (?, ?)', [userId, targetUserId]);
    return { data: { following: true } };
  }
}

function getFollowers(userId) {
  const rows = queryAll(
    `SELECT u.id, u.name, u.avatar_url FROM user_follows f
     JOIN users u ON u.id = f.user_id
     WHERE f.follows_user_id = ?`,
    [userId]
  );
  return { data: rows };
}

function getFollowing(userId) {
  const rows = queryAll(
    `SELECT u.id, u.name, u.avatar_url FROM user_follows f
     JOIN users u ON u.id = f.follows_user_id
     WHERE f.user_id = ?`,
    [userId]
  );
  return { data: rows };
}

function likeSong(userId, songId) {
  const existing = queryOne(
    'SELECT user_id FROM user_likes WHERE user_id = ? AND song_id = ?',
    [userId, songId]
  );

  if (existing) {
    runStmt('DELETE FROM user_likes WHERE user_id = ? AND song_id = ?', [userId, songId]);
    return { data: { liked: false } };
  } else {
    runStmt('INSERT INTO user_likes (user_id, song_id) VALUES (?, ?)', [userId, songId]);
    return { data: { liked: true } };
  }
}

function getLikedSongs(userId) {
  const rows = queryAll(
    `SELECT s.id, s.title, s.duration, s.genre, s.file_url,
            a.name as artist, al.title as album
     FROM user_likes ul
     JOIN songs s ON s.id = ul.song_id
     JOIN artists a ON a.id = s.artist_id
     LEFT JOIN albums al ON al.id = s.album_id
     WHERE ul.user_id = ?
     ORDER BY ul.created_at DESC`,
    [userId]
  );
  return { data: rows };
}

module.exports = { getProfile, followUser, getFollowers, getFollowing, likeSong, getLikedSongs };
