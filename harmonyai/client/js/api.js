/**
 * HarmonyAI API Client
 * Handles all HTTP requests with JWT token management.
 */
const API = (() => {
  const BASE = '/api';
  let token = localStorage.getItem('harmonyai_token');

  function setToken(t) {
    token = t;
    if (t) localStorage.setItem('harmonyai_token', t);
    else localStorage.removeItem('harmonyai_token');
  }

  function getToken() { return token; }

  async function request(method, path, body = null) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const opts = { method, headers };
    if (body) opts.body = JSON.stringify(body);

    const res = await fetch(`${BASE}${path}`, opts);
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  return {
    setToken,
    getToken,

    // Auth
    register: (name, email, password) => request('POST', '/register', { name, email, password }),
    login: (email, password) => request('POST', '/login', { email, password }),
    getMe: () => request('GET', '/me'),

    // Songs
    getSongs: (limit = 50, offset = 0) => request('GET', `/songs?limit=${limit}&offset=${offset}`),
    getStreamUrl: (songId) => request('GET', `/songs/${songId}/stream`),
    likeSong: (songId) => request('POST', `/songs/${songId}/like`),

    // Search
    search: (q, type = '', limit = 20) => request('GET', `/search?q=${encodeURIComponent(q)}&type=${type}&limit=${limit}`),

    // Playlists
    createPlaylist: (title, description, isPublic) => request('POST', '/playlists', { title, description, is_public: isPublic }),
    getPlaylist: (id) => request('GET', `/playlists/${id}`),
    getMyPlaylists: () => request('GET', '/playlists/mine'),
    getPublicPlaylists: () => request('GET', '/playlists/public'),
    updatePlaylist: (id, data) => request('PUT', `/playlists/${id}`, data),
    deletePlaylist: (id) => request('DELETE', `/playlists/${id}`),
    addSongToPlaylist: (playlistId, songId) => request('POST', `/playlists/${playlistId}/songs`, { song_id: songId }),
    removeSongFromPlaylist: (playlistId, songId) => request('DELETE', `/playlists/${playlistId}/songs/${songId}`),

    // Listen
    logListen: (songId, duration) => request('POST', '/listen', { song_id: songId, duration_listened: duration }),

    // Recommendations
    getRecommendations: (count = 20) => request('GET', `/recommendations?count=${count}`),
    getDiscoverWeekly: () => request('GET', '/discover-weekly'),
    getPopular: (limit = 20) => request('GET', `/popular?limit=${limit}`),
    getRecentlyPlayed: (limit = 10) => request('GET', `/recently-played?limit=${limit}`),

    // AI
    generateAiPlaylist: (prompt, count = 10) => request('POST', '/ai/playlist', { prompt, count }),

    // Artists
    getArtists: () => request('GET', '/artists'),
    getArtist: (id) => request('GET', `/artists/${id}`),

    // Users
    followUser: (id) => request('POST', `/users/${id}/follow`),
    getLikedSongs: () => request('GET', '/me/liked'),
  };
})();
