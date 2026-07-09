const { runStmt, queryAll, queryOne } = require('../database/init');

function createPlaylist(userId, title, description, isPublic) {
  const result = runStmt(
    'INSERT INTO playlists (owner_user_id, title, description, is_public) VALUES (?, ?, ?, ?)',
    [userId, title, description || null, isPublic ? 1 : 0]
  );
  return {
    data: {
      id: result.lastInsertRowid,
      owner_user_id: userId,
      title,
      description,
      is_public: !!isPublic,
    },
  };
}

function getPlaylist(playlistId, userId) {
  const playlist = queryOne(
    'SELECT id, owner_user_id, title, description, is_public, cover_url, created_at FROM playlists WHERE id = ?',
    [playlistId]
  );
  if (!playlist) return { error: 'Playlist not found', status: 404 };

  if (!playlist.is_public && playlist.owner_user_id !== userId) {
    return { error: 'Playlist is private', status: 403 };
  }

  const songs = queryAll(
    `SELECT ps.order_index, s.id, s.title, s.duration, s.genre, s.file_url,
            a.name as artist, al.title as album
     FROM playlist_songs ps
     JOIN songs s ON s.id = ps.song_id
     JOIN artists a ON a.id = s.artist_id
     LEFT JOIN albums al ON al.id = s.album_id
     WHERE ps.playlist_id = ?
     ORDER BY ps.order_index ASC`,
    [playlistId]
  );

  const owner = queryOne('SELECT id, name FROM users WHERE id = ?', [playlist.owner_user_id]);

  return {
    data: {
      ...playlist,
      is_public: !!playlist.is_public,
      owner: owner || null,
      songs,
      song_count: songs.length,
      total_duration: songs.reduce((sum, s) => sum + s.duration, 0),
    },
  };
}

function getUserPlaylists(userId) {
  const playlists = queryAll(
    `SELECT p.id, p.title, p.description, p.is_public, p.cover_url, p.created_at,
            COUNT(ps.song_id) as song_count
     FROM playlists p
     LEFT JOIN playlist_songs ps ON ps.playlist_id = p.id
     WHERE p.owner_user_id = ?
     GROUP BY p.id
     ORDER BY p.created_at DESC`,
    [userId]
  );
  return { data: playlists.map(p => ({ ...p, is_public: !!p.is_public })) };
}

function getPublicPlaylists(limit = 20) {
  const playlists = queryAll(
    `SELECT p.id, p.title, p.description, p.cover_url, p.created_at,
            u.name as owner_name,
            COUNT(ps.song_id) as song_count
     FROM playlists p
     JOIN users u ON u.id = p.owner_user_id
     LEFT JOIN playlist_songs ps ON ps.playlist_id = p.id
     WHERE p.is_public = 1
     GROUP BY p.id
     ORDER BY p.created_at DESC
     LIMIT ?`,
    [limit]
  );
  return { data: playlists };
}

function updatePlaylist(playlistId, userId, updates) {
  const playlist = queryOne('SELECT owner_user_id FROM playlists WHERE id = ?', [playlistId]);
  if (!playlist) return { error: 'Playlist not found', status: 404 };
  if (playlist.owner_user_id !== userId) return { error: 'Not authorized', status: 403 };

  const fields = [];
  const params = [];
  if (updates.title !== undefined) { fields.push('title = ?'); params.push(updates.title); }
  if (updates.description !== undefined) { fields.push('description = ?'); params.push(updates.description); }
  if (updates.is_public !== undefined) { fields.push('is_public = ?'); params.push(updates.is_public ? 1 : 0); }

  if (fields.length === 0) return { error: 'No fields to update', status: 400 };

  params.push(playlistId);
  runStmt(`UPDATE playlists SET ${fields.join(', ')} WHERE id = ?`, params);

  return getPlaylist(playlistId, userId);
}

function deletePlaylist(playlistId, userId) {
  const playlist = queryOne('SELECT owner_user_id FROM playlists WHERE id = ?', [playlistId]);
  if (!playlist) return { error: 'Playlist not found', status: 404 };
  if (playlist.owner_user_id !== userId) return { error: 'Not authorized', status: 403 };

  runStmt('DELETE FROM playlists WHERE id = ?', [playlistId]);
  return { data: { deleted: true } };
}

function addSongToPlaylist(playlistId, userId, songId) {
  const playlist = queryOne('SELECT owner_user_id FROM playlists WHERE id = ?', [playlistId]);
  if (!playlist) return { error: 'Playlist not found', status: 404 };
  if (playlist.owner_user_id !== userId) return { error: 'Not authorized', status: 403 };

  const song = queryOne('SELECT id FROM songs WHERE id = ?', [songId]);
  if (!song) return { error: 'Song not found', status: 404 };

  const existing = queryOne(
    'SELECT playlist_id FROM playlist_songs WHERE playlist_id = ? AND song_id = ?',
    [playlistId, songId]
  );
  if (existing) return { error: 'Song already in playlist', status: 409 };

  const maxOrder = queryOne(
    'SELECT MAX(order_index) as max_idx FROM playlist_songs WHERE playlist_id = ?',
    [playlistId]
  );
  const nextOrder = (maxOrder?.max_idx ?? -1) + 1;

  runStmt('INSERT INTO playlist_songs (playlist_id, song_id, order_index) VALUES (?, ?, ?)',
    [playlistId, songId, nextOrder]);

  return { data: { playlist_id: playlistId, song_id: songId, order_index: nextOrder } };
}

function removeSongFromPlaylist(playlistId, userId, songId) {
  const playlist = queryOne('SELECT owner_user_id FROM playlists WHERE id = ?', [playlistId]);
  if (!playlist) return { error: 'Playlist not found', status: 404 };
  if (playlist.owner_user_id !== userId) return { error: 'Not authorized', status: 403 };

  runStmt('DELETE FROM playlist_songs WHERE playlist_id = ? AND song_id = ?', [playlistId, songId]);
  return { data: { removed: true } };
}

module.exports = {
  createPlaylist, getPlaylist, getUserPlaylists, getPublicPlaylists,
  updatePlaylist, deletePlaylist, addSongToPlaylist, removeSongFromPlaylist,
};
