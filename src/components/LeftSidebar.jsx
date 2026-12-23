import React, { useState, useRef, useEffect } from 'react';
import {
  Library,
  Plus,
  Search,
  Heart,
  Volume2,
  ListPlus,
} from 'lucide-react';
import { YouTubeIcon } from './SpotifyLogo.jsx';

function LeftSidebar({
  collapsed,
  onToggleCollapse,
  playlists,
  artists,
  likedCount,
  selectedView,
  selectedId,
  playingContextId,
  isPlaying,
  onSelectLiked,
  onSelectPlaylist,
  onSelectArtist,
  onCreatePlaylist,
  onOpenImportModal,
}) {
  const [filter, setFilter] = useState('all'); // all | playlists | artists
  const [libSearchOpen, setLibSearchOpen] = useState(false);
  const [libQuery, setLibQuery] = useState('');
  const [sortBy, setSortBy] = useState('recents');
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const plusRef = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (plusRef.current && !plusRef.current.contains(e.target)) {
        setPlusMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const q = libQuery.trim().toLowerCase();

  const filteredPlaylists = playlists
    .filter((pl) => filter === 'all' || filter === 'playlists')
    .filter((pl) => !q || pl.name.toLowerCase().includes(q) || (pl.owner || '').toLowerCase().includes(q))
    .sort((a, b) => {
      if (sortBy === 'alpha') return a.name.localeCompare(b.name);
      return 0;
    });

  const filteredArtists = artists
    .filter((art) => filter === 'all' || filter === 'artists')
    .filter((art) => !q || art.name.toLowerCase().includes(q))
    .sort((a, b) => {
      if (sortBy === 'alpha') return a.name.localeCompare(b.name);
      return 0;
    });

  return (
    <aside className={`left-sidebar ${collapsed ? 'collapsed' : ''}`}>
      {/* Header */}
      <div className="library-header">
        <button
          className="library-toggle-btn"
          onClick={onToggleCollapse}
          title={collapsed ? 'Expand Your Library (Alt+Shift+L)' : 'Collapse Your Library (Alt+Shift+L)'}
        >
          <Library size={22} />
          {!collapsed && <span>Your Library</span>}
        </button>

        {!collapsed && (
          <div className="library-actions" ref={plusRef}>
            <button
              className="lib-action-btn"
              onClick={() => setPlusMenuOpen((v) => !v)}
              title="Create playlist or import from YouTube"
              aria-label="Create playlist"
            >
              <Plus size={20} />
            </button>

            {plusMenuOpen && (
              <div className="dropdown-menu">
                <button
                  className="dropdown-item"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    onCreatePlaylist();
                  }}
                >
                  <ListPlus size={15} />
                  Create a new playlist
                </button>
                <button
                  className="dropdown-item"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    onOpenImportModal();
                  }}
                >
                  <YouTubeIcon size={15} />
                  Import YouTube playlist / URL
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filter Chips */}
      {!collapsed && (
        <div className="library-chips">
          <button
            className={`chip ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All
          </button>
          <button
            className={`chip ${filter === 'playlists' ? 'active' : ''}`}
            onClick={() => setFilter(filter === 'playlists' ? 'all' : 'playlists')}
          >
            Playlists
          </button>
          <button
            className={`chip ${filter === 'artists' ? 'active' : ''}`}
            onClick={() => setFilter(filter === 'artists' ? 'all' : 'artists')}
          >
            Artists
          </button>
        </div>
      )}

      {/* Search & Sort Row */}
      {!collapsed && (
        <div className="library-tools">
          <div className="lib-search-box">
            <button
              className="lib-action-btn"
              style={{ width: 28, height: 28 }}
              onClick={() => setLibSearchOpen((v) => !v)}
              title="Search in Your Library"
            >
              <Search size={15} />
            </button>
            {libSearchOpen && (
              <input
                className="lib-search-input"
                type="text"
                value={libQuery}
                onChange={(e) => setLibQuery(e.target.value)}
                placeholder="Search library..."
                autoFocus
              />
            )}
          </div>
          <select
            className="lib-sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort library"
          >
            <option value="recents">Recents</option>
            <option value="alpha">Alphabetical</option>
          </select>
        </div>
      )}

      {/* Items List */}
      <div className="library-list">
        {/* Pinned Liked Songs */}
        {(filter === 'all' || filter === 'playlists') &&
          (!q || 'liked songs'.includes(q)) && (
            <button
              className={`library-item ${selectedView === 'liked' ? 'active' : ''}`}
              onClick={onSelectLiked}
              title="Liked Songs"
            >
              <div className="library-cover liked">
                <Heart size={20} fill="#ffffff" color="#ffffff" />
              </div>
              {!collapsed && (
                <div className="library-meta">
                  <div
                    className={`library-title ${
                      playingContextId === 'liked' ? 'playing' : ''
                    }`}
                  >
                    Liked Songs
                  </div>
                  <div className="library-subtitle">
                    Playlist • {likedCount} {likedCount === 1 ? 'song' : 'songs'}
                  </div>
                </div>
              )}
              {!collapsed && playingContextId === 'liked' && isPlaying && (
                <Volume2 size={15} color="#a855f7" />
              )}
            </button>
          )}

        {/* Playlists */}
        {filteredPlaylists.map((pl) => {
          const active = selectedView === 'playlist' && selectedId === pl.id;
          const isCtxPlaying = playingContextId === pl.id && isPlaying;
          return (
            <button
              key={pl.id}
              className={`library-item ${active ? 'active' : ''}`}
              onClick={() => onSelectPlaylist(pl.id)}
              title={pl.name}
            >
              <div className="library-cover">
                {pl.cover ? (
                  <img src={pl.cover} alt={pl.name} />
                ) : (
                  <span style={{ fontSize: 18, fontWeight: 800, color: '#b3b3b3' }}>♪</span>
                )}
              </div>
              {!collapsed && (
                <div className="library-meta">
                  <div className={`library-title ${playingContextId === pl.id ? 'playing' : ''}`}>
                    {pl.name}
                  </div>
                  <div className="library-subtitle">
                    Playlist • {pl.source === 'youtube' ? 'YouTube' : pl.owner || 'YouTube'}
                  </div>
                </div>
              )}
              {!collapsed && isCtxPlaying && <Volume2 size={15} color="#a855f7" />}
            </button>
          );
        })}

        {/* Artists */}
        {filteredArtists.map((art) => {
          const active = selectedView === 'artist' && selectedId === art.id;
          return (
            <button
              key={art.id}
              className={`library-item ${active ? 'active' : ''}`}
              onClick={() => onSelectArtist(art.id)}
              title={art.name}
            >
              <div className="library-cover artist">
                <img src={art.image} alt={art.name} />
              </div>
              {!collapsed && (
                <div className="library-meta">
                  <div className="library-title">{art.name}</div>
                  <div className="library-subtitle">Artist</div>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </aside>
  );
}

export default React.memo(LeftSidebar);
