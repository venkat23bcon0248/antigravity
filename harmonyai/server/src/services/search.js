const { queryAll } = require('../database/init');

function search(query, type, limit = 20) {
  if (!query || query.trim().length === 0) {
    return { data: { songs: [], artists: [], albums: [], playlists: [] } };
  }

  const pattern = `%${query}%`;
  const results = {};

  if (!type || type === 'song') {
    results.songs = queryAll(
      `SELECT s.id, s.title, s.duration, s.genre, s.file_url,
              a.name as artist, a.id as artist_id,
              al.title as album, al.id as album_id
       FROM songs s
       JOIN artists a ON a.id = s.artist_id
       LEFT JOIN albums al ON al.id = s.album_id
       WHERE s.title LIKE ? OR a.name LIKE ? OR al.title LIKE ?
       LIMIT ?`,
      [pattern, pattern, pattern, limit]
    );
  }

  if (!type || type === 'artist') {
    results.artists = queryAll(
      `SELECT id, name, bio, image_url FROM artists WHERE name LIKE ? LIMIT ?`,
      [pattern, limit]
    );
  }

  if (!type || type === 'album') {
    results.albums = queryAll(
      `SELECT al.id, al.title, al.release_date, al.cover_url,
              a.name as artist, a.id as artist_id
       FROM albums al
       JOIN artists a ON a.id = al.artist_id
       WHERE al.title LIKE ? OR a.name LIKE ?
       LIMIT ?`,
      [pattern, pattern, limit]
    );
  }

  if (!type || type === 'playlist') {
    results.playlists = queryAll(
      `SELECT p.id, p.title, p.description, p.cover_url,
              u.name as owner_name,
              COUNT(ps.song_id) as song_count
       FROM playlists p
       JOIN users u ON u.id = p.owner_user_id
       LEFT JOIN playlist_songs ps ON ps.playlist_id = p.id
       WHERE p.is_public = 1 AND (p.title LIKE ? OR p.description LIKE ?)
       GROUP BY p.id
       LIMIT ?`,
      [pattern, pattern, limit]
    );
  }

  return { data: results };
}

module.exports = { search };
