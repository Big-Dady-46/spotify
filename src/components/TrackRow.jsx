import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Heart, MoreHorizontal, ListPlus, Plus, ExternalLink, Trash2 } from 'lucide-react';
import { formatDuration } from '../services/youtube.js';

function TrackRow({
  track,
  index,
  compact = false,
  isCurrent,
  isPlaying,
  isLiked,
  playlists = [],
  onPlay,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onRemove,
  removeLabel = 'Remove from playlist',
  dataSaver = true,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [menuOpen]);

  return (
    <div
      className={`track-row ${compact ? 'compact' : ''}`}
      onDoubleClick={onPlay}
    >
      {/* Index / Equalizer / Hover Play */}
      <div className="track-index">
        {isCurrent && isPlaying ? (
          <div className="eq-bars" aria-label="Playing">
            <span />
            <span />
            <span />
          </div>
        ) : (
          <span className="row-num" style={{ color: isCurrent ? '#a855f7' : undefined }}>
            {index + 1}
          </span>
        )}
        <button
          className="row-play-icon"
          onClick={onPlay}
          aria-label={isCurrent && isPlaying ? 'Pause' : 'Play'}
        >
          {isCurrent && isPlaying ? (
            <Pause size={14} fill="currentColor" />
          ) : (
            <Play size={14} fill="currentColor" />
          )}
        </button>
      </div>

      {/* Cover + Title + Artist */}
      <div className="track-main">
        {dataSaver ? (
          <div
            className="track-thumb"
            style={{
              background: 'linear-gradient(135deg, #2b1d45, #181826)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#c084fc',
              fontSize: 16,
              fontWeight: 700,
            }}
            aria-hidden="true"
          >
            ♪
          </div>
        ) : (
          <img className="track-thumb" src={track.cover} alt={track.title} loading="lazy" decoding="async" />
        )}
        <div className="track-text">
          <div className={`track-name ${isCurrent ? 'playing' : ''}`}>
            {track.title}{' '}
            {track.isLive && (
              <span className="badge-yt" style={{ marginLeft: 4 }}>
                LIVE
              </span>
            )}
          </div>
          <div className="track-artist">{track.artist}</div>
        </div>
      </div>

      {/* Album & Date */}
      {!compact && <div className="track-album">{track.album || 'YouTube'}</div>}
      {!compact && <div className="track-date">{track.dateAdded || '—'}</div>}

      {/* Like + Duration + Context Menu */}
      <div className="track-right" ref={menuRef}>
        <button
          className={`track-like-btn ${isLiked ? 'liked' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleLike(track);
          }}
          title={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
        >
          <Heart size={15} fill={isLiked ? '#a855f7' : 'none'} />
        </button>

        <span style={{ minWidth: 36, textAlign: 'right' }}>
          {track.isLive ? 'LIVE' : track.duration ? formatDuration(track.duration) : '—:—'}
        </span>

        <button
          className="action-icon-btn"
          style={{ width: 22, height: 22 }}
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen((v) => !v);
          }}
          title="More options"
        >
          <MoreHorizontal size={16} />
        </button>

        {menuOpen && (
          <div className="dropdown-menu" style={{ top: '100%', right: 8 }}>
            <button
              className="dropdown-item"
              onClick={() => {
                setMenuOpen(false);
                onAddToQueue(track);
              }}
            >
              <ListPlus size={14} />
              Add to queue
            </button>

            {playlists.length > 0 && (
              <div
                style={{
                  borderTop: '1px solid rgba(255,255,255,0.08)',
                  borderBottom: '1px solid rgba(255,255,255,0.08)',
                  margin: '4px 0',
                  padding: '4px 0',
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    color: '#b3b3b3',
                    padding: '4px 12px',
                    fontWeight: 700,
                  }}
                >
                  Add to playlist
                </div>
                {playlists.slice(0, 6).map((pl) => (
                  <button
                    key={pl.id}
                    className="dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onAddToPlaylist(pl.id, track);
                    }}
                  >
                    <Plus size={13} />
                    {pl.name}
                  </button>
                ))}
              </div>
            )}

            <a
              className="dropdown-item"
              href={`https://www.youtube.com/watch?v=${track.videoId}`}
              target="_blank"
              rel="noreferrer"
              onClick={() => setMenuOpen(false)}
            >
              <ExternalLink size={14} />
              Open on YouTube
            </a>

            {onRemove && (
              <button
                className="dropdown-item danger"
                onClick={() => {
                  setMenuOpen(false);
                  onRemove(track);
                }}
              >
                <Trash2 size={14} />
                {removeLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default React.memo(TrackRow);
