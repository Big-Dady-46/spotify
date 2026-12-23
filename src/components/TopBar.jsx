import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Home,
  Search,
  X,
  Compass,
  Bell,
  Keyboard,
  Trash2,
  Link2,
  LogOut,
} from 'lucide-react';
import SpotifyLogo, { YouTubeIcon } from './SpotifyLogo.jsx';

function TopBar({
  view,
  searchQuery,
  onSearchChange,
  onSearchFocus,
  onGoHome,
  onGoBrowse,
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  isYoutubeConnected,
  onOpenConnectModal,
  onOpenShortcuts,
  onResetApp,
  user,
  onLogout,
  dataSaver,
  onToggleDataSaver,
  searchInputRef,
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <header className="topbar">
      {/* Left: Brand + History arrows */}
      <div className="topbar-left">
        <button className="brand-btn" onClick={onGoHome} title="Hanzie Home">
          <SpotifyLogo size={34} showText />
        </button>
        <div className="nav-arrows">
          <button
            className="icon-circle-btn"
            onClick={onBack}
            disabled={!canGoBack}
            title="Go back"
            aria-label="Go back"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            className="icon-circle-btn"
            onClick={onForward}
            disabled={!canGoForward}
            title="Go forward"
            aria-label="Go forward"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      {/* Center: Home pill + Global Search bar */}
      <div className="topbar-center">
        <button
          className={`home-pill-btn ${view === 'home' ? 'active' : ''}`}
          onClick={onGoHome}
          title="Home (Alt+Shift+H)"
          aria-label="Home"
        >
          <Home size={22} fill={view === 'home' ? 'currentColor' : 'none'} />
        </button>

        <div className="global-search">
          <Search size={20} color="#b3b3b3" style={{ flexShrink: 0 }} />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onFocus={onSearchFocus}
            placeholder="What do you want to play? (or paste YouTube URL)"
            aria-label="Search songs, artists, or paste YouTube URL"
          />
          {searchQuery && (
            <button
              className="search-clear-btn"
              onClick={() => onSearchChange('')}
              title="Clear search"
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
          <span className="search-divider" />
          <button
            className={`browse-icon-btn ${view === 'search' ? 'active' : ''}`}
            onClick={onGoBrowse}
            title="Browse"
            aria-label="Browse categories"
          >
            <Compass size={20} />
          </button>
        </div>
      </div>

      {/* Right: Connect YouTube + Bell + Profile */}
      <div className="topbar-right" ref={menuRef}>
        <button
          className={`connect-yt-btn ${isYoutubeConnected ? 'connected' : ''}`}
          onClick={onOpenConnectModal}
          title={
            isYoutubeConnected
              ? 'YouTube Data API Connected'
              : 'Link your YouTube API Key or import playlists'
          }
        >
          {isYoutubeConnected ? (
            <>
              <span className="status-dot" />
              YouTube Ready
            </>
          ) : (
            <>
              <YouTubeIcon size={16} />
              Connect YouTube
            </>
          )}
        </button>

        <button
          className="topbar-icon-btn"
          onClick={onOpenShortcuts}
          title="Keyboard Shortcuts (Ctrl+/)"
          aria-label="Keyboard Shortcuts"
        >
          <Bell size={18} />
        </button>

        <button
          className="profile-btn"
          onClick={() => setProfileOpen((v) => !v)}
          title={user?.name || 'Profile & Settings'}
          aria-label="Profile menu"
        >
          <span className="profile-avatar">
            {(user?.name?.[0] || 'U').toUpperCase()}
          </span>
        </button>

        {profileOpen && (
          <div className="dropdown-menu">
            {user && (
              <div
                style={{
                  padding: '10px 12px',
                  borderBottom: '1px solid rgba(255,255,255,0.1)',
                  marginBottom: 4,
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 14, color: '#fff' }}>
                  {user.name}
                </div>
              </div>
            )}
            <button
              className="dropdown-item"
              onClick={() => {
                setProfileOpen(false);
                onToggleDataSaver();
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: dataSaver ? '#a855f7' : '#6a6a6a',
                }}
              />
              Data Saver: {dataSaver ? 'ON' : 'OFF'}
            </button>
            <button
              className="dropdown-item"
              onClick={() => {
                setProfileOpen(false);
                onOpenConnectModal();
              }}
            >
              <Link2 size={15} />
              {isYoutubeConnected ? 'Manage YouTube Link' : 'Connect YouTube API'}
            </button>
            <button
              className="dropdown-item"
              onClick={() => {
                setProfileOpen(false);
                onOpenShortcuts();
              }}
            >
              <Keyboard size={15} />
              Keyboard shortcuts
            </button>
            <button
              className="dropdown-item danger"
              onClick={() => {
                setProfileOpen(false);
                onResetApp();
              }}
            >
              <Trash2 size={15} />
              Reset library data
            </button>
            <button
              className="dropdown-item"
              style={{ borderTop: '1px solid rgba(255,255,255,0.1)', marginTop: 4 }}
              onClick={() => {
                setProfileOpen(false);
                onLogout();
              }}
            >
              <LogOut size={15} />
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

export default React.memo(TopBar);
