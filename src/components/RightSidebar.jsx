import React from 'react';
import { X, Heart, Tv, ExternalLink, Play, Trash2 } from 'lucide-react';
import { formatDuration } from '../services/youtube.js';

function RightSidebar({
  tab,
  onTabChange,
  onClose,
  currentTrack,
  isLiked,
  onToggleLike,
  artistInfo,
  onSelectArtist,
  queue,
  onPlayTrack,
  onRemoveFromQueue,
  showVideoPopup,
  onToggleVideoPopup,
}) {
  return (
    <aside className="right-sidebar">
      <div className="right-header">
        <div className="right-tabs">
          <button
            className={`right-tab-btn ${tab === 'now' ? 'active' : ''}`}
            onClick={() => onTabChange('now')}
          >
            Now Playing
          </button>
          <button
            className={`right-tab-btn ${tab === 'queue' ? 'active' : ''}`}
            onClick={() => onTabChange('queue')}
          >
            Queue
          </button>
        </div>
        <button className="lib-action-btn" onClick={onClose} title="Close panel">
          <X size={18} />
        </button>
      </div>

      <div className="right-body">
        {tab === 'now' ? (
          currentTrack ? (
            <>
              <div className="np-visual-box">
                <img src={currentTrack.cover} alt={currentTrack.title} />
              </div>

              <div className="np-track-info">
                <div style={{ minWidth: 0 }}>
                  <div className="np-title" title={currentTrack.title}>
                    {currentTrack.title}
                  </div>
                  <div className="np-artist" title={currentTrack.artist}>
                    {currentTrack.artist}
                  </div>
                </div>
                <button
                  className={`action-icon-btn ${isLiked ? 'active' : ''}`}
                  onClick={() => onToggleLike(currentTrack)}
                  title={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                >
                  <Heart size={20} fill={isLiked ? '#a855f7' : 'none'} />
                </button>
              </div>

              <div className="np-mode-toggle">
                <button
                  className={`chip ${showVideoPopup ? 'active' : ''}`}
                  style={{ flex: 1, justifyContent: 'center', gap: 6 }}
                  onClick={onToggleVideoPopup}
                >
                  <Tv size={14} />
                  {showVideoPopup ? 'Hide Video' : 'Watch Video'}
                </button>
                <a
                  href={`https://www.youtube.com/watch?v=${currentTrack.videoId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="chip"
                  style={{ gap: 5 }}
                  title="Open on YouTube"
                >
                  <ExternalLink size={14} />
                  YouTube
                </a>
              </div>

              {artistInfo && (
                <div className="np-card">
                  <div className="np-card-header">
                    <span>About the artist</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <img
                      src={artistInfo.image}
                      alt={artistInfo.name}
                      style={{ width: 48, height: 48, borderRadius: '50%' }}
                    />
                    <div>
                      <button
                        style={{ fontWeight: 700, fontSize: 14 }}
                        onClick={() => onSelectArtist(artistInfo.id)}
                      >
                        {artistInfo.name}
                      </button>
                      <div style={{ fontSize: 12, color: '#b3b3b3' }}>
                        {artistInfo.listeners}
                      </div>
                    </div>
                  </div>
                  <p style={{ fontSize: 12, color: '#b3b3b3', lineHeight: 1.5 }}>
                    {artistInfo.bio}
                  </p>
                </div>
              )}

              <div className="np-card">
                <div className="np-card-header">
                  <span>Next in queue</span>
                  <button
                    style={{ fontSize: 12, color: '#b3b3b3', fontWeight: 600 }}
                    onClick={() => onTabChange('queue')}
                  >
                    Open queue
                  </button>
                </div>
                {queue.length > 0 ? (
                  <button
                    className="library-item"
                    style={{ padding: 6 }}
                    onClick={() => onPlayTrack(queue[0], queue)}
                  >
                    <div className="library-cover" style={{ width: 42, height: 42 }}>
                      <img src={queue[0].cover} alt={queue[0].title} />
                    </div>
                    <div className="library-meta">
                      <div className="library-title" style={{ fontSize: 13 }}>
                        {queue[0].title}
                      </div>
                      <div className="library-subtitle">{queue[0].artist}</div>
                    </div>
                  </button>
                ) : (
                  <div style={{ fontSize: 12, color: '#6a6a6a' }}>
                    Queue is empty. Add tracks from any playlist or search.
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="empty-state" style={{ padding: '40px 10px' }}>
              <p>Play any song to see track info, YouTube video toggle, and artist details here.</p>
            </div>
          )
        ) : (
          /* Queue View */
          <>
            {currentTrack && (
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                  Now playing
                </div>
                <div className="library-item active" style={{ cursor: 'default' }}>
                  <div className="library-cover" style={{ width: 44, height: 44 }}>
                    <img src={currentTrack.cover} alt={currentTrack.title} />
                  </div>
                  <div className="library-meta">
                    <div className="library-title playing">{currentTrack.title}</div>
                    <div className="library-subtitle">{currentTrack.artist}</div>
                  </div>
                </div>
              </div>
            )}

            <div>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                Next up ({queue.length})
              </div>
              {queue.length === 0 ? (
                <div style={{ fontSize: 13, color: '#6a6a6a', padding: '12px 0' }}>
                  Your queue is empty. Click a track menu to add songs to your queue.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {queue.map((track, idx) => (
                    <div
                      key={`${track.id}-${idx}`}
                      className="library-item"
                      style={{ padding: 6 }}
                    >
                      <button
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          flex: 1,
                          minWidth: 0,
                          textAlign: 'left',
                        }}
                        onClick={() => onPlayTrack(track, queue.slice(idx + 1))}
                      >
                        <div className="library-cover" style={{ width: 40, height: 40 }}>
                          <img src={track.cover} alt={track.title} />
                        </div>
                        <div className="library-meta">
                          <div className="library-title" style={{ fontSize: 13 }}>
                            {track.title}
                          </div>
                          <div className="library-subtitle">
                            {track.artist}
                            {track.duration ? ` • ${formatDuration(track.duration)}` : ''}
                          </div>
                        </div>
                        <Play size={14} color="#b3b3b3" />
                      </button>
                      <button
                        className="lib-action-btn"
                        style={{ width: 26, height: 26 }}
                        onClick={() => onRemoveFromQueue(idx)}
                        title="Remove from queue"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

export default React.memo(RightSidebar);
