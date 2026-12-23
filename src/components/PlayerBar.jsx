import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Heart,
  Volume2,
  Volume1,
  VolumeX,
  ListMusic,
  Mic2,
  SquarePlay,
  Tv,
  Maximize2,
} from 'lucide-react';
import { formatDuration } from '../services/youtube.js';

export default function PlayerBar({
  currentTrack,
  isPlaying,
  isLiked,
  currentTime,
  duration,
  volume,
  isMuted,
  shuffle,
  repeatMode,
  showRightPanel,
  rightTab,
  showVideoPopup,
  isLyricsView,
  onTogglePlay,
  onPrev,
  onNext,
  onToggleShuffle,
  onCycleRepeat,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleLike,
  onToggleNowPlaying,
  onToggleQueue,
  onToggleLyrics,
  onToggleVideoPopup,
  onToggleFullscreen,
}) {
  const effectiveDuration = duration || currentTrack?.duration || 0;
  const pct = effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;
  const volPct = isMuted ? 0 : Math.round(volume * 100);

  const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <footer className="player-bar">
      {/* Left: Track Info + Like */}
      <div className="player-left">
        {currentTrack ? (
          <>
            <div
              className="player-thumb"
              onClick={onToggleNowPlaying}
              title="Open Now Playing"
            >
              <img src={currentTrack.cover} alt={currentTrack.title} />
            </div>
            <div className="player-track-meta">
              <div className="player-track-title" onClick={onToggleNowPlaying}>
                {currentTrack.title}
              </div>
              <div className="player-track-artist">{currentTrack.artist}</div>
            </div>
            <button
              className={`action-icon-btn ${isLiked ? 'active' : ''}`}
              onClick={() => onToggleLike(currentTrack)}
              title={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
              aria-label="Like song"
            >
              <Heart size={18} fill={isLiked ? '#a855f7' : 'none'} />
            </button>
          </>
        ) : (
          <div className="player-track-meta" style={{ color: '#6a6a6a', fontSize: 13 }}>
            Select a song to start playing
          </div>
        )}
      </div>

      {/* Center: Playback Controls & Progress */}
      <div className="player-center">
        <div className="player-controls">
          <button
            className={`ctrl-btn ${shuffle ? 'active' : ''}`}
            onClick={onToggleShuffle}
            title="Shuffle (Ctrl+S)"
            aria-label="Shuffle"
          >
            <Shuffle size={18} />
          </button>

          <button
            className="ctrl-btn"
            onClick={onPrev}
            title="Previous"
            aria-label="Previous track"
          >
            <SkipBack size={20} fill="currentColor" />
          </button>

          <button
            className="play-pause-circle"
            onClick={onTogglePlay}
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause size={18} fill="#000" />
            ) : (
              <Play size={18} fill="#000" style={{ marginLeft: 2 }} />
            )}
          </button>

          <button
            className="ctrl-btn"
            onClick={onNext}
            title="Next"
            aria-label="Next track"
          >
            <SkipForward size={20} fill="currentColor" />
          </button>

          <button
            className={`ctrl-btn ${repeatMode !== 'off' ? 'active' : ''}`}
            onClick={onCycleRepeat}
            title={`Repeat: ${repeatMode} (Ctrl+R)`}
            aria-label="Repeat"
          >
            {repeatMode === 'one' ? <Repeat1 size={18} /> : <Repeat size={18} />}
          </button>
        </div>

        <div className="progress-row">
          <span className="time-label">{formatDuration(currentTime)}</span>
          <div className="range-wrap">
            <div className="range-track">
              <div className="range-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="range-thumb" style={{ left: `${pct}%` }} />
            <input
              type="range"
              className="range-native"
              min={0}
              max={effectiveDuration || 100}
              step={0.5}
              value={currentTrack?.isLive ? 100 : Math.min(currentTime, effectiveDuration || 100)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Seek progress"
              disabled={!currentTrack || currentTrack.isLive}
            />
          </div>
          <span className="time-label">
            {currentTrack?.isLive ? 'LIVE' : formatDuration(effectiveDuration)}
          </span>
        </div>
      </div>

      {/* Right: Extra Controls & Volume */}
      <div className="player-right">
        <button
          className={`ctrl-btn ${showRightPanel && rightTab === 'now' ? 'active' : ''}`}
          onClick={onToggleNowPlaying}
          title="Now Playing view (Alt+Shift+R)"
          aria-label="Now Playing view"
        >
          <SquarePlay size={18} />
        </button>

        <button
          className={`ctrl-btn ${isLyricsView ? 'active' : ''}`}
          onClick={onToggleLyrics}
          title="Lyrics"
          aria-label="Lyrics"
        >
          <Mic2 size={17} />
        </button>

        <button
          className={`ctrl-btn ${showRightPanel && rightTab === 'queue' ? 'active' : ''}`}
          onClick={onToggleQueue}
          title="Queue (Alt+Shift+Q)"
          aria-label="Queue"
        >
          <ListMusic size={18} />
        </button>

        <button
          className={`ctrl-btn ${showVideoPopup ? 'active' : ''}`}
          onClick={onToggleVideoPopup}
          title={showVideoPopup ? 'Hide YouTube Video' : 'Watch YouTube Video'}
          aria-label="Toggle YouTube Video"
        >
          <Tv size={18} />
        </button>

        <button
          className="ctrl-btn"
          onClick={onToggleMute}
          title={isMuted ? 'Unmute' : 'Mute'}
          aria-label="Toggle Mute"
        >
          <VolumeIcon size={18} />
        </button>

        <div className="volume-wrap">
          <div className="range-wrap">
            <div className="range-track">
              <div className="range-fill" style={{ width: `${volPct}%` }} />
            </div>
            <div className="range-thumb" style={{ left: `${volPct}%` }} />
            <input
              type="range"
              className="range-native"
              min={0}
              max={1}
              step={0.01}
              value={isMuted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label="Volume"
            />
          </div>
        </div>

        <button
          className="ctrl-btn"
          onClick={onToggleFullscreen}
          title="Fullscreen"
          aria-label="Fullscreen"
        >
          <Maximize2 size={16} />
        </button>
      </div>
    </footer>
  );
}
