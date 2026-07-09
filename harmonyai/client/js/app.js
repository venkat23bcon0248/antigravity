/**
 * HarmonyAI — Main Application
 * SPA with view routing, audio player, and UI state management.
 */
(() => {
  // ---- State ----
  const state = {
    user: null,
    currentTrack: null,
    queue: [],
    queueIndex: -1,
    isPlaying: false,
    volume: 0.7,
    shuffle: false,
    repeat: false,
    searchType: '',
    currentView: 'home',
    playlists: [],
  };

  const audio = new Audio();
  audio.volume = state.volume;

  // ---- Helpers ----
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  function formatDuration(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  function toast(message, type = 'info') {
    const container = $('#toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 3000);
  }

  function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good Morning';
    if (h < 18) return 'Good Afternoon';
    return 'Good Evening';
  }

  // Color palette for card art based on hash
  const GRADIENTS = [
    ['#7c3aed', '#ec4899'], ['#3b82f6', '#06b6d4'], ['#f59e0b', '#ef4444'],
    ['#10b981', '#3b82f6'], ['#8b5cf6', '#06b6d4'], ['#ec4899', '#f59e0b'],
    ['#6366f1', '#a855f7'], ['#14b8a6', '#22d3ee'], ['#f43f5e', '#fb923c'],
    ['#84cc16', '#06b6d4'], ['#a855f7', '#ec4899'], ['#0ea5e9', '#8b5cf6'],
  ];

  function getGradient(id) {
    const idx = (typeof id === 'number' ? id : (id?.toString() || '').length) % GRADIENTS.length;
    return GRADIENTS[idx];
  }

  // ---- Auth ----
  function showAuth() {
    $('#auth-screen').classList.remove('hidden');
    $('#main-app').classList.add('hidden');
  }

  function showApp() {
    $('#auth-screen').classList.add('hidden');
    $('#main-app').classList.remove('hidden');
    loadApp();
  }

  // Auth tab switching
  $$('.auth-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      $$('.auth-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const isLogin = tab.dataset.tab === 'login';
      $('#login-form').classList.toggle('hidden', !isLogin);
      $('#register-form').classList.toggle('hidden', isLogin);
      $('#auth-error').classList.add('hidden');
    });
  });

  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await API.login($('#login-email').value, $('#login-password').value);
      API.setToken(data.token);
      state.user = data.user;
      showApp();
    } catch (err) {
      showAuthError(err.message);
    }
  });

  $('#register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await API.register(
        $('#register-name').value,
        $('#register-email').value,
        $('#register-password').value
      );
      API.setToken(data.token);
      state.user = data.user;
      showApp();
    } catch (err) {
      showAuthError(err.message);
    }
  });

  function showAuthError(msg) {
    const el = $('#auth-error');
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  $('#logout-btn').addEventListener('click', () => {
    API.setToken(null);
    state.user = null;
    audio.pause();
    showAuth();
  });

  // ---- Navigation ----
  $$('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      navigateTo(item.dataset.view);
    });
  });

  function navigateTo(view) {
    state.currentView = view;
    $$('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.view === view));
    $$('.view').forEach(v => {
      v.classList.toggle('active', v.id === `view-${view}`);
      v.classList.toggle('hidden', v.id !== `view-${view}`);
    });

    if (view === 'home') loadHome();
    else if (view === 'search') $('#search-input').focus();
    else if (view === 'library') loadLibrary();
    else if (view === 'ai-playlist') { /* ready */ }
  }

  // ---- Load App ----
  async function loadApp() {
    try {
      state.user = await API.getMe();
      $('#user-name').textContent = state.user.name;
      $('#user-avatar').textContent = state.user.name.charAt(0).toUpperCase();
      await loadUserPlaylists();
      navigateTo('home');
    } catch (err) {
      toast('Failed to load profile', 'error');
      API.setToken(null);
      showAuth();
    }
  }

  // ---- Home ----
  async function loadHome() {
    $('#view-home .view-header h2').textContent = getGreeting();

    // Load all sections
    loadRecentlyPlayed();
    loadRecommendations();
    loadPopular();
    loadAllSongs();
  }

  async function loadRecentlyPlayed() {
    const grid = $('#recently-played-grid');
    grid.innerHTML = Array(6).fill('<div class="skeleton skeleton-card"></div>').join('');
    try {
      const data = await API.getRecentlyPlayed(6);
      grid.innerHTML = '';
      if (data.songs.length === 0) {
        grid.innerHTML = '<p style="color:var(--text-muted);grid-column:1/-1;">No recently played tracks yet. Start listening!</p>';
        return;
      }
      data.songs.forEach(song => grid.appendChild(createSongCard(song)));
    } catch { grid.innerHTML = ''; }
  }

  async function loadRecommendations() {
    const grid = $('#recommendations-grid');
    grid.innerHTML = Array(6).fill('<div class="skeleton skeleton-card"></div>').join('');
    try {
      const data = await API.getRecommendations(6);
      grid.innerHTML = '';
      if (data.songs.length === 0) {
        grid.innerHTML = '<p style="color:var(--text-muted);grid-column:1/-1;">Listen to some songs to get personalized recommendations.</p>';
        return;
      }
      data.songs.forEach(song => grid.appendChild(createSongCard(song)));
    } catch { grid.innerHTML = ''; }
  }

  async function loadPopular() {
    const grid = $('#popular-grid');
    grid.innerHTML = Array(6).fill('<div class="skeleton skeleton-card"></div>').join('');
    try {
      const data = await API.getPopular(6);
      grid.innerHTML = '';
      data.songs.forEach(song => grid.appendChild(createSongCard(song)));
    } catch { grid.innerHTML = ''; }
  }

  async function loadAllSongs() {
    const list = $('#all-songs-list');
    list.innerHTML = Array(5).fill('<div class="skeleton skeleton-track"></div>').join('');
    try {
      const data = await API.getSongs(50);
      list.innerHTML = '';
      data.songs.forEach((song, i) => list.appendChild(createTrackItem(song, i + 1, data.songs)));
    } catch { list.innerHTML = ''; }
  }

  // ---- Song Card ----
  function createSongCard(song) {
    const card = document.createElement('div');
    card.className = 'song-card';
    const [c1, c2] = getGradient(song.id);

    card.innerHTML = `
      <div class="song-card-art">
        <div class="art-gradient" style="background:linear-gradient(135deg,${c1},${c2})"></div>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
        <div class="song-card-play">
          <svg viewBox="0 0 24 24"><polygon points="5,3 19,12 5,21"/></svg>
        </div>
      </div>
      <div class="song-card-title">${song.title}</div>
      <div class="song-card-artist">${song.artist}</div>
    `;

    card.addEventListener('click', () => playSong(song));
    return card;
  }

  // ---- Track List Item ----
  function createTrackItem(song, index, contextQueue) {
    const item = document.createElement('div');
    item.className = 'track-item';
    item.dataset.songId = song.id;

    if (state.currentTrack?.id === song.id) item.classList.add('playing');

    item.innerHTML = `
      <div class="track-num">${state.currentTrack?.id === song.id
        ? '<div class="playing-indicator"><span></span><span></span><span></span><span></span></div>'
        : index}</div>
      <div class="track-info">
        <span class="track-name">${song.title}</span>
        <span class="track-artist-name">${song.artist}</span>
      </div>
      <span class="track-album">${song.album || ''}</span>
      <div class="track-actions">
        <button class="btn-icon add-to-playlist-btn" title="Add to playlist">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
      </div>
      <span class="track-duration">${formatDuration(song.duration)}</span>
    `;

    item.addEventListener('click', (e) => {
      if (e.target.closest('.add-to-playlist-btn')) return;
      playSong(song, contextQueue);
    });

    const addBtn = item.querySelector('.add-to-playlist-btn');
    addBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showAddToPlaylistMenu(song, addBtn);
    });

    return item;
  }

  function showAddToPlaylistMenu(song, anchor) {
    // Simple: add to first playlist for now, or show selection
    if (state.playlists.length === 0) {
      toast('Create a playlist first', 'info');
      return;
    }

    // Quick-add to first playlist or use dropdown
    const existing = document.querySelector('.add-menu-popup');
    if (existing) existing.remove();

    const popup = document.createElement('div');
    popup.className = 'add-menu-popup';
    popup.style.cssText = `
      position:fixed;z-index:999;background:var(--bg-elevated);border:1px solid var(--glass-border);
      border-radius:var(--radius-md);padding:8px 0;min-width:200px;box-shadow:var(--shadow-lg);
    `;

    state.playlists.forEach(pl => {
      const opt = document.createElement('button');
      opt.style.cssText = `
        display:block;width:100%;padding:8px 16px;text-align:left;font-size:0.85rem;
        color:var(--text-secondary);transition:all 0.15s;cursor:pointer;border:none;background:none;
        font-family:inherit;
      `;
      opt.textContent = pl.title;
      opt.addEventListener('mouseenter', () => { opt.style.background = 'var(--bg-hover)'; opt.style.color = 'var(--text-primary)'; });
      opt.addEventListener('mouseleave', () => { opt.style.background = 'none'; opt.style.color = 'var(--text-secondary)'; });
      opt.addEventListener('click', async () => {
        popup.remove();
        try {
          await API.addSongToPlaylist(pl.id, song.id);
          toast(`Added to ${pl.title}`, 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
      });
      popup.appendChild(opt);
    });

    const rect = anchor.getBoundingClientRect();
    popup.style.left = `${rect.left}px`;
    popup.style.top = `${rect.bottom + 4}px`;
    document.body.appendChild(popup);

    setTimeout(() => {
      document.addEventListener('click', () => popup.remove(), { once: true });
    }, 10);
  }

  // ---- Player ----
  function playSong(song, queue = null) {
    state.currentTrack = song;
    if (queue) {
      state.queue = queue;
      state.queueIndex = queue.findIndex(s => s.id === song.id);
    }

    $('#player-title').textContent = song.title;
    $('#player-artist').textContent = song.artist;
    $('#player-time-total').textContent = formatDuration(song.duration);
    $('#player-progress-fill').style.width = '0%';

    // Update art colors
    const [c1, c2] = getGradient(song.id);
    $('#player-art').innerHTML = `
      <svg viewBox="0 0 56 56" fill="none">
        <rect width="56" height="56" rx="10" fill="url(#pa-${song.id})"/>
        <circle cx="28" cy="28" r="12" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>
        <circle cx="28" cy="28" r="4" fill="rgba(255,255,255,0.5)"/>
        <defs><linearGradient id="pa-${song.id}" x1="0" y1="0" x2="56" y2="56"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs>
      </svg>
    `;

    // Mark current track in any visible track lists
    $$('.track-item').forEach(item => {
      const isPlaying = Number(item.dataset.songId) === song.id;
      item.classList.toggle('playing', isPlaying);
      const numEl = item.querySelector('.track-num');
      if (isPlaying) {
        numEl.innerHTML = '<div class="playing-indicator"><span></span><span></span><span></span><span></span></div>';
      }
    });

    // Start playback simulation (no real audio without HLS.js + real segments)
    state.isPlaying = true;
    updatePlayButton();
    startProgressSimulation(song.duration);

    // Log listen event (fire and forget)
    API.logListen(song.id, Math.min(song.duration, 30)).catch(() => {});
  }

  let progressInterval = null;
  let simulatedTime = 0;

  function startProgressSimulation(duration) {
    clearInterval(progressInterval);
    simulatedTime = 0;
    progressInterval = setInterval(() => {
      if (!state.isPlaying) return;
      simulatedTime += 1;
      const pct = (simulatedTime / duration) * 100;
      $('#player-progress-fill').style.width = `${Math.min(pct, 100)}%`;
      $('#player-time-current').textContent = formatDuration(simulatedTime);

      if (simulatedTime >= duration) {
        clearInterval(progressInterval);
        playNext();
      }
    }, 1000);
  }

  function updatePlayButton() {
    const btn = $('#player-play');
    if (state.isPlaying) {
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
    } else {
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21"/></svg>';
    }
  }

  $('#player-play').addEventListener('click', () => {
    state.isPlaying = !state.isPlaying;
    updatePlayButton();
  });

  $('#player-next').addEventListener('click', playNext);
  $('#player-prev').addEventListener('click', playPrev);

  function playNext() {
    if (state.queue.length === 0) return;
    if (state.shuffle) {
      state.queueIndex = Math.floor(Math.random() * state.queue.length);
    } else {
      state.queueIndex = (state.queueIndex + 1) % state.queue.length;
    }
    playSong(state.queue[state.queueIndex], state.queue);
  }

  function playPrev() {
    if (state.queue.length === 0) return;
    if (simulatedTime > 3) {
      // Restart current track
      simulatedTime = 0;
      return;
    }
    state.queueIndex = (state.queueIndex - 1 + state.queue.length) % state.queue.length;
    playSong(state.queue[state.queueIndex], state.queue);
  }

  $('#player-shuffle').addEventListener('click', () => {
    state.shuffle = !state.shuffle;
    $('#player-shuffle').classList.toggle('active', state.shuffle);
  });

  $('#player-repeat').addEventListener('click', () => {
    state.repeat = !state.repeat;
    $('#player-repeat').classList.toggle('active', state.repeat);
  });

  // Progress bar click
  $('#player-progress-bar').addEventListener('click', (e) => {
    if (!state.currentTrack) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    simulatedTime = Math.floor(pct * state.currentTrack.duration);
  });

  // Volume
  $('#volume-bar').addEventListener('click', (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    state.volume = Math.max(0, Math.min(1, pct));
    audio.volume = state.volume;
    $('#volume-fill').style.width = `${state.volume * 100}%`;
  });

  // Like button
  $('#player-like-btn').addEventListener('click', async () => {
    if (!state.currentTrack) return;
    try {
      const result = await API.likeSong(state.currentTrack.id);
      $('#player-like-btn').classList.toggle('liked', result.liked);
      toast(result.liked ? 'Added to Liked Songs' : 'Removed from Liked Songs', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // ---- Search ----
  let searchTimeout = null;
  $('#search-input').addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => performSearch(e.target.value), 300);
  });

  $$('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      $$('.filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.searchType = chip.dataset.type;
      performSearch($('#search-input').value);
    });
  });

  async function performSearch(query) {
    const container = $('#search-results');
    if (!query || query.length < 2) {
      container.innerHTML = '<p style="color:var(--text-muted);padding:20px;">Type to search songs, artists, albums, and playlists...</p>';
      return;
    }

    try {
      const results = await API.search(query, state.searchType);

      container.innerHTML = '';

      if (results.songs?.length > 0) {
        const section = document.createElement('div');
        section.className = 'search-results-section';
        section.innerHTML = '<h4>Songs</h4>';
        const list = document.createElement('div');
        list.className = 'track-list';
        results.songs.forEach((song, i) => list.appendChild(createTrackItem(song, i + 1, results.songs)));
        section.appendChild(list);
        container.appendChild(section);
      }

      if (results.artists?.length > 0) {
        const section = document.createElement('div');
        section.className = 'search-results-section';
        section.innerHTML = '<h4>Artists</h4>';
        const grid = document.createElement('div');
        grid.className = 'card-grid';
        results.artists.forEach(artist => {
          const card = document.createElement('div');
          card.className = 'song-card';
          const [c1, c2] = getGradient(artist.id + 100);
          card.innerHTML = `
            <div class="song-card-art" style="border-radius:50%">
              <div class="art-gradient" style="background:linear-gradient(135deg,${c1},${c2})"></div>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            </div>
            <div class="song-card-title">${artist.name}</div>
            <div class="song-card-artist">Artist</div>
          `;
          grid.appendChild(card);
        });
        section.appendChild(grid);
        container.appendChild(section);
      }

      if (results.albums?.length > 0) {
        const section = document.createElement('div');
        section.className = 'search-results-section';
        section.innerHTML = '<h4>Albums</h4>';
        const grid = document.createElement('div');
        grid.className = 'card-grid';
        results.albums.forEach(album => {
          const card = document.createElement('div');
          card.className = 'song-card';
          const [c1, c2] = getGradient(album.id + 200);
          card.innerHTML = `
            <div class="song-card-art">
              <div class="art-gradient" style="background:linear-gradient(135deg,${c1},${c2})"></div>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="12" r="3"/></svg>
            </div>
            <div class="song-card-title">${album.title}</div>
            <div class="song-card-artist">${album.artist}</div>
          `;
          grid.appendChild(card);
        });
        section.appendChild(grid);
        container.appendChild(section);
      }

      if (results.playlists?.length > 0) {
        const section = document.createElement('div');
        section.className = 'search-results-section';
        section.innerHTML = '<h4>Playlists</h4>';
        results.playlists.forEach(pl => {
          const card = document.createElement('div');
          card.className = 'library-playlist-card';
          card.innerHTML = `
            <div class="library-playlist-art">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
            </div>
            <div class="library-playlist-info">
              <h4>${pl.title}</h4>
              <p>${pl.song_count} songs · by ${pl.owner_name}</p>
            </div>
          `;
          card.addEventListener('click', () => loadPlaylistView(pl.id));
          section.appendChild(card);
        });
        container.appendChild(section);
      }

      if (container.children.length === 0) {
        container.innerHTML = '<p style="color:var(--text-muted);padding:20px;">No results found</p>';
      }
    } catch (err) {
      container.innerHTML = `<p style="color:var(--accent-red);padding:20px;">${err.message}</p>`;
    }
  }

  // ---- Library ----
  async function loadLibrary() {
    const activeTab = document.querySelector('.lib-tab.active')?.dataset.lib || 'playlists';
    loadLibraryTab(activeTab);
  }

  $$('.lib-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      $$('.lib-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      loadLibraryTab(tab.dataset.lib);
    });
  });

  async function loadLibraryTab(tab) {
    const container = $('#library-content');
    container.innerHTML = '<div class="skeleton skeleton-track"></div>'.repeat(5);

    try {
      if (tab === 'playlists') {
        const playlists = await API.getMyPlaylists();
        container.innerHTML = '';
        if (playlists.length === 0) {
          container.innerHTML = '<p style="color:var(--text-muted);padding:20px;">No playlists yet. Create one!</p>';
          return;
        }
        playlists.forEach(pl => {
          const card = document.createElement('div');
          card.className = 'library-playlist-card';
          const [c1, c2] = getGradient(pl.id);
          card.innerHTML = `
            <div class="library-playlist-art" style="background:linear-gradient(135deg,${c1},${c2})">
              <svg viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
            </div>
            <div class="library-playlist-info">
              <h4>${pl.title}</h4>
              <p>${pl.song_count || 0} songs ${pl.is_public ? '· Public' : '· Private'}</p>
            </div>
          `;
          card.addEventListener('click', () => loadPlaylistView(pl.id));
          container.appendChild(card);
        });
      } else if (tab === 'liked') {
        const songs = await API.getLikedSongs();
        container.innerHTML = '';
        if (songs.length === 0) {
          container.innerHTML = '<p style="color:var(--text-muted);padding:20px;">No liked songs yet.</p>';
          return;
        }
        const list = document.createElement('div');
        list.className = 'track-list';
        songs.forEach((song, i) => list.appendChild(createTrackItem(song, i + 1, songs)));
        container.appendChild(list);
      }
    } catch (err) {
      container.innerHTML = `<p style="color:var(--accent-red);padding:20px;">${err.message}</p>`;
    }
  }

  // ---- Playlist View ----
  async function loadPlaylistView(playlistId) {
    navigateTo('playlist');

    const header = $('#playlist-header');
    const tracks = $('#playlist-tracks');
    header.innerHTML = '<div class="skeleton" style="width:200px;height:200px"></div>';
    tracks.innerHTML = '<div class="skeleton skeleton-track"></div>'.repeat(5);

    try {
      const pl = await API.getPlaylist(playlistId);
      const [c1, c2] = getGradient(pl.id);

      header.innerHTML = `
        <div class="playlist-cover">
          <div class="cover-gradient" style="background:linear-gradient(135deg,${c1},${c2})"></div>
          <svg viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
        </div>
        <div class="playlist-meta">
          <span class="playlist-type">Playlist</span>
          <h2>${pl.title}</h2>
          ${pl.description ? `<p class="playlist-desc">${pl.description}</p>` : ''}
          <div class="playlist-stats">
            <span>${pl.owner?.name || 'Unknown'}</span>
            <span class="dot"></span>
            <span>${pl.song_count} songs</span>
            <span class="dot"></span>
            <span>${formatDuration(pl.total_duration)}</span>
          </div>
          <div class="playlist-actions">
            <button class="btn-play-large" id="play-playlist-btn">
              <svg viewBox="0 0 24 24"><polygon points="5,3 19,12 5,21"/></svg>
            </button>
          </div>
        </div>
      `;

      tracks.innerHTML = '';
      pl.songs.forEach((song, i) => {
        tracks.appendChild(createTrackItem(song, i + 1, pl.songs));
      });

      // Play all button
      document.getElementById('play-playlist-btn')?.addEventListener('click', () => {
        if (pl.songs.length > 0) playSong(pl.songs[0], pl.songs);
      });
    } catch (err) {
      header.innerHTML = `<p style="color:var(--accent-red)">${err.message}</p>`;
      tracks.innerHTML = '';
    }
  }

  // ---- Sidebar Playlists ----
  async function loadUserPlaylists() {
    try {
      state.playlists = await API.getMyPlaylists();
      renderSidebarPlaylists();
    } catch { /* silent */ }
  }

  function renderSidebarPlaylists() {
    const container = $('#sidebar-playlist-list');
    container.innerHTML = '';
    state.playlists.forEach(pl => {
      const item = document.createElement('div');
      item.className = 'playlist-list-item';
      item.innerHTML = `
        <div class="pl-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
        </div>
        <span>${pl.title}</span>
      `;
      item.addEventListener('click', () => loadPlaylistView(pl.id));
      container.appendChild(item);
    });
  }

  // ---- Create Playlist Modal ----
  $('#create-playlist-btn').addEventListener('click', () => {
    $('#create-playlist-modal').classList.remove('hidden');
  });

  $('#cancel-create-playlist').addEventListener('click', () => {
    $('#create-playlist-modal').classList.add('hidden');
  });

  $('#create-playlist-modal .modal-overlay').addEventListener('click', () => {
    $('#create-playlist-modal').classList.add('hidden');
  });

  $('#create-playlist-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await API.createPlaylist(
        $('#new-playlist-title').value,
        $('#new-playlist-desc').value,
        $('#new-playlist-public').checked
      );
      $('#create-playlist-modal').classList.add('hidden');
      $('#new-playlist-title').value = '';
      $('#new-playlist-desc').value = '';
      $('#new-playlist-public').checked = false;
      await loadUserPlaylists();
      toast('Playlist created!', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // ---- AI Playlist ----
  $('#ai-generate-btn').addEventListener('click', generateAiPlaylist);

  $$('.ai-tag').forEach(tag => {
    tag.addEventListener('click', () => {
      $('#ai-prompt').value = tag.dataset.prompt;
      generateAiPlaylist();
    });
  });

  async function generateAiPlaylist() {
    const prompt = $('#ai-prompt').value.trim();
    if (!prompt) { toast('Enter a prompt first', 'info'); return; }

    $('#ai-loading').classList.remove('hidden');
    $('#ai-results').classList.add('hidden');

    try {
      const result = await API.generateAiPlaylist(prompt, 10);
      const trackList = $('#ai-track-list');
      trackList.innerHTML = '';

      $('#ai-results-title').textContent = result.source === 'llm'
        ? `AI Generated: "${prompt.slice(0, 40)}${prompt.length > 40 ? '...' : ''}"`
        : `Matched Songs: "${prompt.slice(0, 40)}${prompt.length > 40 ? '...' : ''}"`;

      result.songs.forEach((song, i) => {
        const item = document.createElement('div');
        item.className = 'track-item';
        item.innerHTML = `
          <div class="track-num">${i + 1}</div>
          <div class="track-info">
            <span class="track-name">${song.title}</span>
            <span class="track-artist-name">${song.artist}</span>
          </div>
          <span class="track-album">${song.album || ''}</span>
          <div class="track-actions"></div>
          <span class="track-duration"></span>
        `;
        if (song.id) {
          item.style.cursor = 'pointer';
          item.addEventListener('click', () => playSong(song, result.songs.filter(s => s.id)));
        }
        trackList.appendChild(item);
      });

      // Save button
      document.getElementById('ai-save-btn').onclick = async () => {
        try {
          const pl = await API.createPlaylist(`AI: ${prompt.slice(0, 30)}`, prompt, true);
          for (const song of result.songs) {
            if (song.id) await API.addSongToPlaylist(pl.id, song.id);
          }
          await loadUserPlaylists();
          toast('Saved to library!', 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
      };

      $('#ai-loading').classList.add('hidden');
      $('#ai-results').classList.remove('hidden');
    } catch (err) {
      $('#ai-loading').classList.add('hidden');
      toast(err.message, 'error');
    }
  }

  // ---- Init ----
  if (API.getToken()) {
    showApp();
  } else {
    showAuth();
  }
})();
