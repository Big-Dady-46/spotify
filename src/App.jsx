import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Play,
  Pause,
  Heart,
  Shuffle,
  Clock,
  MoreHorizontal,
  Edit3,
  Trash2,
  BadgeCheck,
  Search as SearchIcon,
  Link2,
  Home as HomeIcon,
  Library as LibraryIcon,
  Plus,
} from 'lucide-react';
import { YouTubeIcon } from './components/SpotifyLogo.jsx';
import {
  INITIAL_TRACKS,
  INITIAL_PLAYLISTS,
  ARTISTS,
  BROWSE_CATEGORIES,
} from './data/catalog.js';
import {
  getSavedApiKey,
  saveApiKey,
  parseYouTubeUrl,
  fetchVideoOEmbed,
  searchYouTubeApi,
  searchYouTubeZeroKey,
  importYouTubePlaylistApi,
  importYouTubePlaylistZeroKey,
  loadYouTubeIframeAPI,
  formatDuration,
} from './services/youtube.js';
import TopBar from './components/TopBar.jsx';
import LeftSidebar from './components/LeftSidebar.jsx';
import RightSidebar from './components/RightSidebar.jsx';
import PlayerBar from './components/PlayerBar.jsx';
import TrackRow from './components/TrackRow.jsx';
import {
  ConnectYouTubeModal,
  PlaylistModal,
  ShortcutsModal,
} from './components/Modals.jsx';
import LoginScreen from './components/LoginScreen.jsx';

const STORE_KEY = 'spotify_yt_clone_state_v2';
const USER_KEY = 'spotify_yt_user_v1';

function loadUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function App() {
  const [user, setUser] = useState(() => loadUser());
  const persisted = useMemo(() => loadPersistedState(), []);

  // Library & Data State
  const [tracksMap, setTracksMap] = useState(() => {
    const base = {};
    INITIAL_TRACKS.forEach((t) => (base[t.id] = t));
    if (persisted?.customTracks) {
      Object.values(persisted.customTracks).forEach((t) => {
        if (t?.id) base[t.id] = t;
      });
    }
    return base;
  });

  const [playlists, setPlaylists] = useState(
    () => persisted?.playlists || INITIAL_PLAYLISTS
  );
  const [likedIds, setLikedIds] = useState(
    () => persisted?.likedIds || []
  );
  const [recentIds, setRecentIds] = useState(
    () => persisted?.recentIds || []
  );

  // YouTube API Key
  const [apiKey, setApiKey] = useState(() => getSavedApiKey());

  // Navigation & History
  const [history, setHistory] = useState([{ view: 'home', id: null }]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const route = history[historyIdx] || { view: 'home', id: null };

  // UI Toggles
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [rightTab, setRightTab] = useState('now'); // now | queue
  const [showVideoPopup, setShowVideoPopup] = useState(false);
  const [dataSaver, setDataSaver] = useState(() => {
    try {
      const saved = localStorage.getItem('hanzie_data_saver');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [homeFilter, setHomeFilter] = useState('all'); // all | music | live
  const [ambientColor, setAmbientColor] = useState('#3b1f5e');
  const [toastMsg, setToastMsg] = useState('');

  // Modals
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [playlistModal, setPlaylistModal] = useState(null); // null | { mode: 'create' | 'edit', playlist? }
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [playlistMenuOpen, setPlaylistMenuOpen] = useState(false);

  // Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [ytResults, setYtResults] = useState([]);
  const [ytSearching, setYtSearching] = useState(false);
  const [ytSearchError, setYtSearchError] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [urlLoading, setUrlLoading] = useState(false);
  const [inlineQuery, setInlineQuery] = useState('');

  // Player State
  const [currentTrackId, setCurrentTrackId] = useState(null);
  const [playingContextId, setPlayingContextId] = useState(null);
  const [queue, setQueue] = useState([]);
  const [prevStack, setPrevStack] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => persisted?.volume ?? 0.75);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState('off'); // off | all | one

  // Refs
  const ytPlayerRef = useRef(null);
  const ytReadyRef = useRef(false);
  const pendingVideoRef = useRef(null);
  const searchInputRef = useRef(null);
  const toastTimerRef = useRef(null);
  const onEndedRef = useRef(null);
  const mainCanvasRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2800);
  }, []);

  // Persist user library to localStorage
  useEffect(() => {
    const customTracks = {};
    Object.values(tracksMap).forEach((t) => {
      if (t.source === 'youtube') customTracks[t.id] = t;
    });
    try {
      localStorage.setItem(
        STORE_KEY,
        JSON.stringify({
          customTracks,
          playlists,
          likedIds,
          recentIds,
          volume,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [tracksMap, playlists, likedIds, recentIds, volume]);

  const allTracks = useMemo(() => Object.values(tracksMap), [tracksMap]);
  const currentTrack = tracksMap[currentTrackId] || null;
  const likedTracks = useMemo(
    () => likedIds.map((id) => tracksMap[id]).filter(Boolean),
    [likedIds, tracksMap]
  );

  const currentArtistInfo = useMemo(() => {
    if (!currentTrack) return null;
    const primary = currentTrack.artist.split(',')[0].trim().toLowerCase();
    return ARTISTS.find((a) => a.name.toLowerCase().includes(primary)) || null;
  }, [currentTrack]);

  // Navigation helpers
  const navigate = useCallback(
    (view, id = null) => {
      setPlaylistMenuOpen(false);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const last = sliced[sliced.length - 1];
        if (last && last.view === view && last.id === id) return sliced;
        return [...sliced, { view, id }];
      });
      setHistoryIdx((idx) => {
        const current = history[idx];
        if (current && current.view === view && current.id === id) return idx;
        return idx + 1;
      });
      if (mainCanvasRef.current) {
        mainCanvasRef.current.scrollTop = 0;
      }
    },
    [history, historyIdx]
  );

  const goBack = () => {
    if (historyIdx > 0) setHistoryIdx((i) => i - 1);
  };
  const goForward = () => {
    if (historyIdx < history.length - 1) setHistoryIdx((i) => i + 1);
  };

  // Register track into map helper
  const upsertTrack = useCallback((track) => {
    if (!track?.id) return track;
    const normalized = track.source ? track : { ...track, source: 'youtube' };
    setTracksMap((prev) => (prev[normalized.id] ? prev : { ...prev, [normalized.id]: normalized }));
    return normalized;
  }, []);

  // Persist Data Saver preference
  useEffect(() => {
    try {
      localStorage.setItem('hanzie_data_saver', String(dataSaver));
    } catch {
      // ignore
    }
  }, [dataSaver]);

  // Lazy-init YouTube IFrame Player ONLY when user first plays a track (saves initial load data!)
  const ensureYouTubePlayer = useCallback(() => {
    if (ytPlayerRef.current || !user) return;
    loadYouTubeIframeAPI().then((YT) => {
      if (ytPlayerRef.current) return;
      const hostEl = document.getElementById('yt-hidden-player');
      if (!hostEl) return;

      ytPlayerRef.current = new YT.Player('yt-hidden-player', {
        height: '100%',
        width: '100%',
        playerVars: {
          autoplay: 1,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: (ev) => {
            ytReadyRef.current = true;
            ev.target.unMute?.();
            ev.target.setVolume(Math.round(volume * 100));
            if (!showVideoPopup) {
              ev.target.setPlaybackQuality?.(dataSaver ? 'tiny' : 'small');
            }
            if (pendingVideoRef.current) {
              const vid = pendingVideoRef.current;
              pendingVideoRef.current = null;
              ev.target.loadVideoById({
                videoId: vid,
                suggestedQuality: showVideoPopup ? 'default' : dataSaver ? 'tiny' : 'small',
              });
              setIsPlaying(true);
            }
          },
          onStateChange: (ev) => {
            const state = ev.data;
            if (state === YT.PlayerState.PLAYING) {
              setIsPlaying(true);
              if (!showVideoPopup) {
                ev.target.setPlaybackQuality?.(dataSaver ? 'tiny' : 'small');
              }
              const d = ev.target.getDuration?.();
              if (d > 0) setDuration(Math.floor(d));
            } else if (state === YT.PlayerState.PAUSED) {
              setIsPlaying(false);
            } else if (state === YT.PlayerState.ENDED) {
              if (onEndedRef.current) onEndedRef.current();
            }
          },
          onError: () => {
            showToast('This YouTube video cannot be embedded — skipping to next.');
            if (onEndedRef.current) {
              setTimeout(() => onEndedRef.current(), 900);
            }
          },
        },
      });
    });
  }, [user, volume, showVideoPopup, dataSaver, showToast]);

  // Poll current playback time at 1s interval (matches MM:SS display & keeps UI buttery smooth)
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      const p = ytPlayerRef.current;
      if (p && ytReadyRef.current && typeof p.getCurrentTime === 'function') {
        const t = Math.floor(p.getCurrentTime() || 0);
        const d = Math.floor(p.getDuration?.() || 0);
        setCurrentTime((prev) => (prev === t ? prev : t));
        if (d > 0) setDuration((prev) => (prev === d ? prev : d));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isPlaying]);

  // Sync volume & mute to YouTube Player
  useEffect(() => {
    const p = ytPlayerRef.current;
    if (!p || !ytReadyRef.current) return;
    if (isMuted) {
      p.mute?.();
    } else {
      p.unMute?.();
      p.setVolume?.(Math.round(volume * 100));
    }
  }, [volume, isMuted]);

  // Core Play Track Action
  const playTrack = useCallback(
    (track, nextQueue = null, contextId = null) => {
      if (!track) return;
      upsertTrack(track);

      if (currentTrack && currentTrack.id === track.id) {
        // Toggle play/pause on same track (instant UI response)
        const p = ytPlayerRef.current;
        if (p && ytReadyRef.current) {
          if (isPlaying) {
            setIsPlaying(false);
            p.pauseVideo();
          } else {
            setIsPlaying(true);
            p.playVideo();
          }
        }
        return;
      }

      if (currentTrack) {
        setPrevStack((s) => [...s.slice(-25), currentTrack]);
      }

      setCurrentTrackId(track.id);
      setCurrentTime(0);
      setDuration(track.duration || 0);
      setRecentIds((prev) => [track.id, ...prev.filter((id) => id !== track.id)].slice(0, 12));
      if (contextId !== null) setPlayingContextId(contextId);
      if (nextQueue !== null) setQueue(nextQueue);
      if (track.color) setAmbientColor(track.color);

      ensureYouTubePlayer();
      const p = ytPlayerRef.current;
      if (p && ytReadyRef.current) {
        if (!isMuted) p.unMute?.();
        p.loadVideoById({
          videoId: track.videoId,
          suggestedQuality: showVideoPopup ? 'default' : dataSaver ? 'tiny' : 'small',
        });
        setIsPlaying(true);
      } else {
        pendingVideoRef.current = track.videoId;
        setIsPlaying(true);
      }
    },
    [currentTrack, isPlaying, upsertTrack, ensureYouTubePlayer, isMuted, showVideoPopup, dataSaver]
  );

  const togglePlay = useCallback(() => {
    if (!currentTrack) {
      if (allTracks[0]) playTrack(allTracks[0], allTracks.slice(1), 'home');
      return;
    }
    const p = ytPlayerRef.current;
    if (p && ytReadyRef.current) {
      if (isPlaying) {
        setIsPlaying(false);
        p.pauseVideo();
      } else {
        setIsPlaying(true);
        p.playVideo();
      }
    }
  }, [allTracks, currentTrack, isPlaying, playTrack]);

  const playNext = useCallback(() => {
    if (repeatMode === 'one' && currentTrack) {
      const p = ytPlayerRef.current;
      p?.seekTo?.(0, true);
      p?.playVideo?.();
      setCurrentTime(0);
      return;
    }

    if (queue.length > 0) {
      const idx = shuffle ? Math.floor(Math.random() * queue.length) : 0;
      const nextTrack = queue[idx];
      const remaining = queue.filter((_, i) => i !== idx);
      playTrack(nextTrack, remaining);
      return;
    }

    if (repeatMode === 'all' && prevStack.length > 0) {
      const first = prevStack[0];
      const nextQueue = currentTrack
        ? [...prevStack.slice(1), currentTrack]
        : prevStack.slice(1);
      setPrevStack([]);
      playTrack(first, nextQueue);
    } else if (repeatMode === 'all' && currentTrack) {
      ytPlayerRef.current?.seekTo?.(0, true);
      ytPlayerRef.current?.playVideo?.();
      setCurrentTime(0);
    } else {
      setIsPlaying(false);
    }
  }, [repeatMode, currentTrack, queue, shuffle, playTrack, prevStack]);

  // Keep latest playNext in ref for YT player onEnded callback
  useEffect(() => {
    onEndedRef.current = playNext;
  }, [playNext]);

  const playPrev = useCallback(() => {
    if (currentTime > 3) {
      ytPlayerRef.current?.seekTo?.(0, true);
      setCurrentTime(0);
      return;
    }
    if (prevStack.length > 0) {
      const prevTrack = prevStack[prevStack.length - 1];
      setPrevStack((s) => s.slice(0, -1));
      const newQueue = currentTrack ? [currentTrack, ...queue] : queue;
      setCurrentTrackId(prevTrack.id);
      setCurrentTime(0);
      setDuration(prevTrack.duration || 0);
      setQueue(newQueue);
      ytPlayerRef.current?.loadVideoById?.(prevTrack.videoId);
      setIsPlaying(true);
    }
  }, [currentTime, prevStack, currentTrack, queue]);

  // Windows / Bluetooth / Keyboard Media Session API (feels like real desktop Spotify!)
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title || 'Unknown Track',
        artist: currentTrack.artist || 'Hanzie',
        album: currentTrack.album || 'YouTube',
        artwork: currentTrack.cover
          ? [{ src: currentTrack.cover, sizes: '320x180', type: 'image/jpeg' }]
          : [],
      });
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', () => togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => togglePlay());
      navigator.mediaSession.setActionHandler('nexttrack', () => playNext());
      navigator.mediaSession.setActionHandler('previoustrack', () => playPrev());
    } catch {
      // ignore if unsupported
    }
  }, [currentTrack, isPlaying, togglePlay, playNext, playPrev]);

  const handleSeek = (sec) => {
    setCurrentTime(sec);
    ytPlayerRef.current?.seekTo?.(sec, true);
  };

  // Like / Queue / Playlist handlers
  const toggleLike = useCallback(
    (track) => {
      if (!track) return;
      upsertTrack(track);
      setLikedIds((prev) => {
        const exists = prev.includes(track.id);
        showToast(exists ? 'Removed from Liked Songs' : 'Added to Liked Songs');
        return exists ? prev.filter((id) => id !== track.id) : [track.id, ...prev];
      });
    },
    [upsertTrack, showToast]
  );

  const addToQueue = useCallback(
    (track) => {
      upsertTrack(track);
      setQueue((prev) => [...prev, track]);
      showToast(`Added "${track.title}" to queue`);
    },
    [upsertTrack, showToast]
  );

  const removeFromQueue = (idx) => {
    setQueue((prev) => prev.filter((_, i) => i !== idx));
  };

  const addTrackToPlaylist = useCallback(
    (playlistId, track) => {
      upsertTrack(track);
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          if (pl.trackIds.includes(track.id)) {
            showToast(`Already in ${pl.name}`);
            return pl;
          }
          showToast(`Added to ${pl.name}`);
          return {
            ...pl,
            cover: pl.cover || track.cover,
            trackIds: [...pl.trackIds, track.id],
          };
        })
      );
    },
    [upsertTrack, showToast]
  );

  const removeTrackFromPlaylist = (playlistId, trackId) => {
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? { ...pl, trackIds: pl.trackIds.filter((id) => id !== trackId) }
          : pl
      )
    );
    showToast('Removed from playlist');
  };

  const createPlaylist = ({ name, description }) => {
    const newPl = {
      id: `pl-${Date.now()}`,
      name,
      description: description || 'Custom playlist',
      owner: 'You',
      color: '#2d46b9',
      cover: '',
      trackIds: [],
    };
    setPlaylists((prev) => [newPl, ...prev]);
    navigate('playlist', newPl.id);
    showToast(`Created "${name}"`);
  };

  const updatePlaylist = (playlistId, { name, description }) => {
    setPlaylists((prev) =>
      prev.map((pl) => (pl.id === playlistId ? { ...pl, name, description } : pl))
    );
    showToast('Playlist updated');
  };

  const deletePlaylist = (playlistId) => {
    setPlaylists((prev) => prev.filter((pl) => pl.id !== playlistId));
    navigate('home');
    showToast('Playlist deleted');
  };

  // Import any YouTube video or playlist URL
  const handleImportYouTubeUrl = useCallback(
    async (rawUrl) => {
      const parsed = parseYouTubeUrl(rawUrl);
      if (!parsed) {
        throw new Error('Please paste a valid YouTube video or playlist URL.');
      }

      if (parsed.type === 'playlist' && parsed.playlistId) {
        const imported = apiKey
          ? await importYouTubePlaylistApi(parsed.playlistId, apiKey)
          : await importYouTubePlaylistZeroKey(parsed.playlistId);
        const newIds = imported.tracks.map((t) => {
          upsertTrack(t);
          return t.id;
        });
        const newPl = {
          id: imported.id,
          name: imported.name,
          description: imported.description,
          cover: imported.cover,
          owner: imported.owner,
          color: imported.color,
          source: 'youtube',
          trackIds: newIds,
        };
        setPlaylists((prev) => [newPl, ...prev]);
        navigate('playlist', newPl.id);
        showToast(`Imported "${newPl.name}" (${newIds.length} songs)`);
        return;
      }

      if (parsed.type === 'video' && parsed.videoId) {
        const track = await fetchVideoOEmbed(parsed.videoId);
        upsertTrack(track);
        playTrack(track, queue, 'youtube');
        showToast(`Playing "${track.title}" from YouTube`);
      }
    },
    [apiKey, navigate, playTrack, queue, showToast, upsertTrack]
  );

  const handleDirectUrlSubmit = async (e) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setUrlLoading(true);
    try {
      await handleImportYouTubeUrl(urlInput.trim());
      setUrlInput('');
    } catch (err) {
      showToast(err.message || 'Could not load YouTube URL');
    } finally {
      setUrlLoading(false);
    }
  };

  // Debounced live YouTube search when user types in Global Search
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setYtResults([]);
      setYtSearchError('');
      return;
    }

    // Check if user pasted a YouTube URL directly in the global search bar
    const parsed = parseYouTubeUrl(q);
    if (parsed && q.includes('http')) {
      setYtResults([]);
      setYtSearchError('');
      return;
    }

    const handle = setTimeout(async () => {
      setYtSearching(true);
      setYtSearchError('');
      try {
        const items = apiKey
          ? await searchYouTubeApi(q, apiKey, 10)
          : await searchYouTubeZeroKey(q);
        setYtResults(items);
      } catch (err) {
        setYtSearchError(err.message || 'YouTube search failed');
      } finally {
        setYtSearching(false);
      }
    }, 850);

    return () => clearTimeout(handle);
  }, [searchQuery, apiKey]);

  // Spotify Official Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        navigate('search');
        setTimeout(() => searchInputRef.current?.focus(), 40);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === '/' || e.key === '?')) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        navigate('home');
        return;
      }
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setSidebarCollapsed((v) => !v);
        return;
      }
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        setShowRightPanel((v) => !v);
        setRightTab('now');
        return;
      }
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'q') {
        e.preventDefault();
        setShowRightPanel(true);
        setRightTab('queue');
        return;
      }
      if (isInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setShuffle((s) => !s);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, togglePlay]);

  // Reset app library
  const handleResetApp = () => {
    localStorage.removeItem(STORE_KEY);
    setTracksMap({});
    setPlaylists([]);
    setLikedIds([]);
    setRecentIds([]);
    setQueue([]);
    setCurrentTrackId(null);
    setIsPlaying(false);
    navigate('home');
    showToast('Library cleared');
  };

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  // Filtered Local Search Results
  const localSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return allTracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        (t.album || '').toLowerCase().includes(q) ||
        (t.genre || '').toLowerCase().includes(q)
    );
  }, [allTracks, searchQuery]);

  const combinedSearchResults = useMemo(() => {
    if (!ytResults.length) return localSearchResults;
    const seen = new Set(ytResults.map((t) => t.videoId));
    return [...ytResults, ...localSearchResults.filter((t) => !seen.has(t.videoId))];
  }, [ytResults, localSearchResults]);

  const activePlaylist =
    route.view === 'playlist'
      ? playlists.find((p) => p.id === route.id)
      : null;

  const activeArtist =
    route.view === 'artist' ? ARTISTS.find((a) => a.id === route.id) : null;

  // Dynamic ambient header gradient based on active view
  const effectiveGradientColor = useMemo(() => {
    if (route.view === 'liked') return '#4b36a8';
    if (route.view === 'playlist' && activePlaylist?.color) return activePlaylist.color;
    if (route.view === 'artist' && activeArtist?.color) return activeArtist.color;
    if (route.view === 'lyrics' && currentTrack?.color) return currentTrack.color;
    return ambientColor;
  }, [route, activePlaylist, activeArtist, currentTrack, ambientColor]);

  // Quick Picks (8 cards)
  const quickPickPlaylists = playlists.slice(0, 6);
  const recentTracks = recentIds
    .map((id) => tracksMap[id])
    .filter(Boolean)
    .filter((t) => homeFilter === 'all' || (homeFilter === 'live' ? t.isLive : !t.isLive));

  const playPlaylist = (pl) => {
    const list = pl.trackIds.map((id) => tracksMap[id]).filter(Boolean);
    if (!list.length) {
      showToast('This playlist is empty. Add songs below!');
      return;
    }
    if (playingContextId === pl.id && isPlaying) {
      togglePlay();
      return;
    }
    const startIdx = shuffle ? Math.floor(Math.random() * list.length) : 0;
    const rest = list.filter((_, i) => i !== startIdx);
    playTrack(list[startIdx], rest, pl.id);
  };

  const handleLogin = (userData) => {
    setUser(userData);
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(userData));
    } catch {
      // ignore storage errors
    }
  };

  const handleLogout = () => {
    setUser(null);
    setIsPlaying(false);
    try {
      ytPlayerRef.current?.destroy?.();
    } catch {
      // ignore destroy errors
    }
    ytPlayerRef.current = null;
    ytReadyRef.current = false;
    pendingVideoRef.current = null;
    try {
      localStorage.removeItem(USER_KEY);
    } catch {
      // ignore storage errors
    }
  };

  if (!user) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  return (
    <div className="app-shell">
      {/* Persistent Top Global Bar */}
      <TopBar
        view={route.view}
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          if (route.view !== 'search') navigate('search');
        }}
        onSearchFocus={() => {
          if (route.view !== 'search') navigate('search');
        }}
        onGoHome={() => navigate('home')}
        onGoBrowse={() => navigate('search')}
        canGoBack={historyIdx > 0}
        canGoForward={historyIdx < history.length - 1}
        onBack={goBack}
        onForward={goForward}
        isYoutubeConnected={true}
        onOpenConnectModal={() => setConnectModalOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onResetApp={handleResetApp}
        user={user}
        onLogout={handleLogout}
        dataSaver={dataSaver}
        onToggleDataSaver={() => {
          setDataSaver((v) => {
            showToast(!v ? 'Data Saver ON (minimal data)' : 'Data Saver OFF (thumbnails enabled)');
            return !v;
          });
        }}
        searchInputRef={searchInputRef}
      />

      {/* 3-Column Body Shell */}
      <div className="app-body">
        {/* Left Sidebar — Your Library */}
        <LeftSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
          playlists={playlists}
          artists={ARTISTS}
          likedCount={likedTracks.length}
          selectedView={route.view}
          selectedId={route.id}
          playingContextId={playingContextId}
          isPlaying={isPlaying}
          onSelectLiked={() => navigate('liked')}
          onSelectPlaylist={(id) => navigate('playlist', id)}
          onSelectArtist={(id) => navigate('artist', id)}
          onCreatePlaylist={() => setPlaylistModal({ mode: 'create' })}
          onOpenImportModal={() => setConnectModalOpen(true)}
        />

        {/* Center Main Content Canvas */}
        <main className="main-canvas" ref={mainCanvasRef}>
          <div
            className="ambient-gradient"
            style={{
              background: `linear-gradient(180deg, ${effectiveGradientColor}88 0%, #111118 100%)`,
            }}
          />

          {/* HOME VIEW */}
          {route.view === 'home' && (
            <div className="main-inner">
              <div className="home-filters">
                {['all', 'music', 'live'].map((f) => (
                  <button
                    key={f}
                    className={`chip ${homeFilter === f ? 'active' : ''}`}
                    onClick={() => setHomeFilter(f)}
                    style={{ textTransform: 'capitalize' }}
                  >
                    {f === 'live' ? 'Live Radio' : f}
                  </button>
                ))}
              </div>

              <h1 className="greeting-title">{getGreeting()}</h1>

              {/* Quick Picks Grid (only when user has playlists) */}
              {playlists.length > 0 && (
                <div className="quick-picks-grid">
                  <button
                    className="quick-pick-card"
                    onMouseEnter={() => setAmbientColor('#4b36a8')}
                    onClick={() => navigate('liked')}
                  >
                    <div className="quick-pick-cover liked">
                      <Heart size={24} fill="#fff" color="#fff" />
                    </div>
                    <span className="quick-pick-title">Liked Songs</span>
                    <span
                      className={`quick-play-fab ${
                        playingContextId === 'liked' && isPlaying ? 'visible' : ''
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!likedTracks.length) return;
                        playTrack(likedTracks[0], likedTracks.slice(1), 'liked');
                      }}
                    >
                      {playingContextId === 'liked' && isPlaying ? (
                        <Pause size={18} fill="#000" />
                      ) : (
                        <Play size={18} fill="#000" style={{ marginLeft: 2 }} />
                      )}
                    </span>
                  </button>

                  {quickPickPlaylists.slice(0, 7).map((pl) => {
                    const ctxPlaying = playingContextId === pl.id && isPlaying;
                    return (
                      <button
                        key={pl.id}
                        className="quick-pick-card"
                        onMouseEnter={() => setAmbientColor(pl.color || '#1d4b37')}
                        onClick={() => navigate('playlist', pl.id)}
                      >
                        <div className="quick-pick-cover" style={{ background: '#282828' }}>
                          {pl.cover ? (
                            <img src={pl.cover} alt={pl.name} loading="lazy" decoding="async" />
                          ) : (
                            <span style={{ fontSize: 22, color: '#6a6a6a' }}>♪</span>
                          )}
                        </div>
                        <span className="quick-pick-title">{pl.name}</span>
                        <span
                          className={`quick-play-fab ${ctxPlaying ? 'visible' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            playPlaylist(pl);
                          }}
                        >
                          {ctxPlaying ? (
                            <Pause size={18} fill="#000" />
                          ) : (
                            <Play size={18} fill="#000" style={{ marginLeft: 2 }} />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Fresh Clean Empty State when library is empty */}
              {playlists.length === 0 && recentTracks.length === 0 && (
                <div className="empty-state" style={{ padding: '72px 24px' }}>
                  <SearchIcon size={48} color="#a855f7" />
                  <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, color: '#fff' }}>
                    Your Hanzie library is clean & ready
                  </h2>
                  <p style={{ maxWidth: 460 }}>
                    Search any song directly from YouTube (no API key needed), paste a
                    YouTube playlist link, or create your first playlist.
                  </p>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }}>
                    <button
                      className="primary-green-btn"
                      onClick={() => {
                        navigate('search');
                        setTimeout(() => searchInputRef.current?.focus(), 40);
                      }}
                    >
                      Search YouTube
                    </button>
                    <button
                      className="secondary-pill-btn"
                      onClick={() => setConnectModalOpen(true)}
                    >
                      Import YouTube URL / Playlist
                    </button>
                    <button
                      className="secondary-pill-btn"
                      onClick={() => setPlaylistModal({ mode: 'create' })}
                    >
                      Create Playlist
                    </button>
                  </div>
                </div>
              )}

              {/* Shelf: Your Playlists */}
              {playlists.length > 0 && (
                <section className="shelf">
                  <div className="shelf-header">
                    <h2 className="shelf-title">Your Playlists</h2>
                    <button className="shelf-link" onClick={() => navigate('search')}>
                      Browse YouTube
                    </button>
                  </div>
                  <div className="card-grid">
                    {playlists.map((pl) => {
                      const ctxPlaying = playingContextId === pl.id && isPlaying;
                      return (
                        <button
                          key={pl.id}
                          className="media-card"
                          onClick={() => navigate('playlist', pl.id)}
                        >
                          <div className="media-card-art-wrap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {pl.cover ? (
                              <img src={pl.cover} alt={pl.name} loading="lazy" decoding="async" />
                            ) : (
                              <span style={{ fontSize: 42, color: '#6a6a6a' }}>♪</span>
                            )}
                            <span
                              className={`card-play-fab ${ctxPlaying ? 'visible' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                playPlaylist(pl);
                              }}
                            >
                              {ctxPlaying ? (
                                <Pause size={20} fill="#000" />
                              ) : (
                                <Play size={20} fill="#000" style={{ marginLeft: 2 }} />
                              )}
                            </span>
                          </div>
                          <div className="media-card-title">{pl.name}</div>
                          <div className="media-card-subtitle">{pl.description}</div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Shelf: Recently Played */}
              {recentTracks.length > 0 && (
                <section className="shelf">
                  <div className="shelf-header">
                    <h2 className="shelf-title">Recently Played</h2>
                  </div>
                  <div className="card-grid">
                    {recentTracks.slice(0, 6).map((tr, i) => {
                      const active = currentTrack?.id === tr.id && isPlaying;
                      return (
                        <button
                          key={tr.id}
                          className="media-card"
                          onClick={() => playTrack(tr, recentTracks.slice(i + 1), 'recent')}
                        >
                          <div className="media-card-art-wrap">
                            <img src={tr.cover} alt={tr.title} loading="lazy" decoding="async" />
                            <span className={`card-play-fab ${active ? 'visible' : ''}`}>
                              {active ? (
                                <Pause size={20} fill="#000" />
                              ) : (
                                <Play size={20} fill="#000" style={{ marginLeft: 2 }} />
                              )}
                            </span>
                          </div>
                          <div className="media-card-title">{tr.title}</div>
                          <div className="media-card-subtitle">{tr.artist}</div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Shelf: Popular Artists (only if artists exist) */}
              {ARTISTS.length > 0 && (
                <section className="shelf">
                  <div className="shelf-header">
                    <h2 className="shelf-title">Popular artists</h2>
                  </div>
                  <div className="card-grid">
                    {ARTISTS.map((art) => (
                      <button
                        key={art.id}
                        className="media-card"
                        onClick={() => navigate('artist', art.id)}
                      >
                        <div className="media-card-art-wrap round">
                          <img src={art.image} alt={art.name} />
                          <span className="card-play-fab">
                            <Play size={20} fill="#000" style={{ marginLeft: 2 }} />
                          </span>
                        </div>
                        <div className="media-card-title">{art.name}</div>
                        <div className="media-card-subtitle">Artist</div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* SEARCH / BROWSE VIEW */}
          {route.view === 'search' && (
            <div className="main-inner">
              {/* Direct YouTube URL / Playlist Bar */}
              <form className="yt-url-banner" onSubmit={handleDirectUrlSubmit}>
                <YouTubeIcon size={22} />
                <input
                  className="yt-url-input"
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Paste any YouTube song or playlist URL to play instantly..."
                />
                <button
                  type="submit"
                  className="primary-green-btn"
                  disabled={urlLoading}
                >
                  <Link2 size={15} />
                  {urlLoading ? 'Loading...' : 'Play / Import'}
                </button>
              </form>

              {!searchQuery.trim() ? (
                <div className="empty-state" style={{ padding: '72px 24px' }}>
                  <SearchIcon size={44} color="#a855f7" />
                  <h3>Search any song on YouTube</h3>
                  <p>Type a song name, artist, or paste a YouTube link above to start playing.</p>
                </div>
              ) : (
                <>
                  {ytSearching && (
                    <div style={{ color: '#b3b3b3', marginBottom: 14, fontSize: 13 }}>
                      Searching YouTube for "{searchQuery}"...
                    </div>
                  )}
                  {ytSearchError && (
                    <div className="modal-alert error" style={{ marginBottom: 16 }}>
                      {ytSearchError}
                    </div>
                  )}

                  {combinedSearchResults.length === 0 && !ytSearching ? (
                    parseYouTubeUrl(searchQuery.trim()) && searchQuery.includes('http') ? (
                      <div className="empty-state">
                        <YouTubeIcon size={44} />
                        <h3>YouTube link detected</h3>
                        <p>Click below to play this song or import this playlist right now.</p>
                        <button
                          className="primary-green-btn"
                          onClick={async () => {
                            try {
                              await handleImportYouTubeUrl(searchQuery.trim());
                              setSearchQuery('');
                            } catch (err) {
                              showToast(err.message || 'Could not load YouTube link');
                            }
                          }}
                        >
                          <Link2 size={15} />
                          Play / Import from YouTube
                        </button>
                      </div>
                    ) : (
                      <div className="empty-state">
                        <SearchIcon size={40} />
                        <h3>No results found for "{searchQuery}"</h3>
                        <p>Try a different song name, artist, or paste a YouTube URL above.</p>
                      </div>
                    )
                  ) : (
                    <>
                      <div className="search-top-section">
                        {/* Top Result Hero */}
                        <div>
                          <h2 className="shelf-title" style={{ marginBottom: 12 }}>
                            Top result
                          </h2>
                          {combinedSearchResults[0] && (
                            <button
                              className="top-result-card"
                              style={{ width: '100%' }}
                              onClick={() =>
                                playTrack(
                                  combinedSearchResults[0],
                                  combinedSearchResults.slice(1),
                                  'search'
                                )
                              }
                            >
                              <img
                                className="top-result-img"
                                src={combinedSearchResults[0].cover}
                                alt={combinedSearchResults[0].title}
                              />
                              <div className="top-result-title">
                                {combinedSearchResults[0].title}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span className="badge-pill">Song</span>
                                <span style={{ color: '#b3b3b3', fontSize: 14 }}>
                                  {combinedSearchResults[0].artist}
                                </span>
                                {combinedSearchResults[0].source === 'youtube' && (
                                  <span className="badge-yt">YouTube</span>
                                )}
                              </div>
                              <span className="card-play-fab">
                                <Play size={20} fill="#000" style={{ marginLeft: 2 }} />
                              </span>
                            </button>
                          )}
                        </div>

                        {/* Top 4 Songs */}
                        <div>
                          <h2 className="shelf-title" style={{ marginBottom: 12 }}>
                            Songs
                          </h2>
                          <div>
                            {combinedSearchResults.slice(0, 4).map((tr, i) => (
                              <TrackRow
                                key={tr.id}
                                track={tr}
                                index={i}
                                compact
                                isCurrent={currentTrack?.id === tr.id}
                                isPlaying={isPlaying}
                                isLiked={likedIds.includes(tr.id)}
                                playlists={playlists}
                                onPlay={() =>
                                  playTrack(tr, combinedSearchResults.slice(i + 1), 'search')
                                }
                                onToggleLike={toggleLike}
                                onAddToQueue={addToQueue}
                                onAddToPlaylist={addTrackToPlaylist}
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      {combinedSearchResults.length > 4 && (
                        <section className="shelf">
                          <h2 className="shelf-title" style={{ marginBottom: 12 }}>
                            More results
                          </h2>
                          <div className="track-table-header">
                            <span style={{ textAlign: 'center' }}>#</span>
                            <span>Title</span>
                            <span className="col-album">Channel / Album</span>
                            <span className="col-date">Date added</span>
                            <span style={{ textAlign: 'right' }}>
                              <Clock size={14} />
                            </span>
                          </div>
                          {combinedSearchResults.slice(4).map((tr, i) => (
                            <TrackRow
                              key={tr.id}
                              track={tr}
                              index={i + 4}
                              isCurrent={currentTrack?.id === tr.id}
                              isPlaying={isPlaying}
                              isLiked={likedIds.includes(tr.id)}
                              playlists={playlists}
                              onPlay={() =>
                                playTrack(tr, combinedSearchResults.slice(i + 5), 'search')
                              }
                              onToggleLike={toggleLike}
                              onAddToQueue={addToQueue}
                              onAddToPlaylist={addTrackToPlaylist}
                            />
                          ))}
                        </section>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {/* LIKED SONGS VIEW */}
          {route.view === 'liked' && (
            <div className="main-inner">
              <div className="entity-hero">
                <div className="entity-cover liked">
                  <Heart size={76} fill="#fff" color="#fff" />
                </div>
                <div className="entity-meta">
                  <span className="entity-type">Playlist</span>
                  <h1 className="entity-title">Liked Songs</h1>
                  <div className="entity-stats">
                    <strong>You</strong> • {likedTracks.length}{' '}
                    {likedTracks.length === 1 ? 'song' : 'songs'}
                  </div>
                </div>
              </div>

              <div className="entity-action-bar">
                <button
                  className="hero-play-btn"
                  onClick={() => {
                    if (!likedTracks.length) return;
                    if (playingContextId === 'liked' && isPlaying) togglePlay();
                    else playTrack(likedTracks[0], likedTracks.slice(1), 'liked');
                  }}
                >
                  {playingContextId === 'liked' && isPlaying ? (
                    <Pause size={24} fill="#000" />
                  ) : (
                    <Play size={24} fill="#000" style={{ marginLeft: 3 }} />
                  )}
                </button>
                <button
                  className={`action-icon-btn ${shuffle ? 'active' : ''}`}
                  onClick={() => setShuffle((s) => !s)}
                  title="Shuffle"
                >
                  <Shuffle size={24} />
                </button>
              </div>

              {likedTracks.length === 0 ? (
                <div className="empty-state">
                  <Heart size={42} />
                  <h3>Songs you like will appear here</h3>
                  <p>Save songs by tapping the heart icon.</p>
                </div>
              ) : (
                <>
                  <div className="track-table-header">
                    <span style={{ textAlign: 'center' }}>#</span>
                    <span>Title</span>
                    <span className="col-album">Album</span>
                    <span className="col-date">Date added</span>
                    <span style={{ textAlign: 'right' }}>
                      <Clock size={14} />
                    </span>
                  </div>
                  {likedTracks.map((tr, i) => (
                    <TrackRow
                      key={tr.id}
                      track={tr}
                      index={i}
                      isCurrent={currentTrack?.id === tr.id}
                      isPlaying={isPlaying}
                      isLiked
                      playlists={playlists}
                      onPlay={() => playTrack(tr, likedTracks.slice(i + 1), 'liked')}
                      onToggleLike={toggleLike}
                      onAddToQueue={addToQueue}
                      onAddToPlaylist={addTrackToPlaylist}
                      onRemove={toggleLike}
                      removeLabel="Remove from Liked Songs"
                    />
                  ))}
                </>
              )}
            </div>
          )}

          {/* PLAYLIST VIEW */}
          {route.view === 'playlist' && activePlaylist && (() => {
            const plTracks = activePlaylist.trackIds
              .map((id) => tracksMap[id])
              .filter(Boolean);
            const totalSec = plTracks.reduce((sum, t) => sum + (t.duration || 0), 0);
            const isCtxPlaying = playingContextId === activePlaylist.id && isPlaying;
            const inlineFiltered = inlineQuery.trim()
              ? allTracks.filter(
                  (t) =>
                    t.title.toLowerCase().includes(inlineQuery.toLowerCase()) ||
                    t.artist.toLowerCase().includes(inlineQuery.toLowerCase())
                )
              : [];

            return (
              <div className="main-inner">
                <div className="entity-hero">
                  <div className="entity-cover">
                    {activePlaylist.cover ? (
                      <img src={activePlaylist.cover} alt={activePlaylist.name} />
                    ) : (
                      <span style={{ fontSize: 64, color: '#6a6a6a' }}>♪</span>
                    )}
                  </div>
                  <div className="entity-meta">
                    <span className="entity-type">
                      Playlist
                      {activePlaylist.source === 'youtube' && (
                        <span className="badge-yt">YouTube</span>
                      )}
                    </span>
                    <h1 className="entity-title">{activePlaylist.name}</h1>
                    {activePlaylist.description && (
                      <p className="entity-desc">{activePlaylist.description}</p>
                    )}
                    <div className="entity-stats">
                      <strong>{activePlaylist.owner || 'You'}</strong> • {plTracks.length}{' '}
                      songs
                      {totalSec > 0 ? ` • ${formatDuration(totalSec)}` : ''}
                    </div>
                  </div>
                </div>

                <div className="entity-action-bar" style={{ position: 'relative' }}>
                  <button
                    className="hero-play-btn"
                    onClick={() => playPlaylist(activePlaylist)}
                  >
                    {isCtxPlaying ? (
                      <Pause size={24} fill="#000" />
                    ) : (
                      <Play size={24} fill="#000" style={{ marginLeft: 3 }} />
                    )}
                  </button>
                  <button
                    className={`action-icon-btn ${shuffle ? 'active' : ''}`}
                    onClick={() => setShuffle((s) => !s)}
                    title="Shuffle"
                  >
                    <Shuffle size={24} />
                  </button>
                  <div style={{ position: 'relative' }}>
                    <button
                      className="action-icon-btn"
                      onClick={() => setPlaylistMenuOpen((v) => !v)}
                      title="More options"
                    >
                      <MoreHorizontal size={26} />
                    </button>
                    {playlistMenuOpen && (
                      <div className="dropdown-menu" style={{ left: 0, right: 'auto' }}>
                        <button
                          className="dropdown-item"
                          onClick={() => {
                            setPlaylistMenuOpen(false);
                            setPlaylistModal({ mode: 'edit', playlist: activePlaylist });
                          }}
                        >
                          <Edit3 size={14} /> Edit details
                        </button>
                        <button
                          className="dropdown-item danger"
                          onClick={() => {
                            setPlaylistMenuOpen(false);
                            deletePlaylist(activePlaylist.id);
                          }}
                        >
                          <Trash2 size={14} /> Delete playlist
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {plTracks.length > 0 && (
                  <>
                    <div className="track-table-header">
                      <span style={{ textAlign: 'center' }}>#</span>
                      <span>Title</span>
                      <span className="col-album">Album</span>
                      <span className="col-date">Date added</span>
                      <span style={{ textAlign: 'right' }}>
                        <Clock size={14} />
                      </span>
                    </div>
                    {plTracks.map((tr, i) => (
                      <TrackRow
                        key={tr.id}
                        track={tr}
                        index={i}
                        isCurrent={currentTrack?.id === tr.id}
                        isPlaying={isPlaying}
                        isLiked={likedIds.includes(tr.id)}
                        playlists={playlists}
                        onPlay={() =>
                          playTrack(tr, plTracks.slice(i + 1), activePlaylist.id)
                        }
                        onToggleLike={toggleLike}
                        onAddToQueue={addToQueue}
                        onAddToPlaylist={addTrackToPlaylist}
                        onRemove={(t) => removeTrackFromPlaylist(activePlaylist.id, t.id)}
                      />
                    ))}
                  </>
                )}

                {/* Inline Add Songs Finder (just like Spotify) */}
                <div className="inline-add-box">
                  <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 20 }}>
                    Let's find something for your playlist
                  </h3>
                  <input
                    className="inline-search-input"
                    type="text"
                    value={inlineQuery}
                    onChange={(e) => setInlineQuery(e.target.value)}
                    placeholder="Search catalog songs to add..."
                  />
                  {inlineFiltered.length > 0 && (
                    <div style={{ marginTop: 14 }}>
                      {inlineFiltered.slice(0, 6).map((tr) => (
                        <div key={tr.id} className="track-row compact">
                          <div className="track-index">+</div>
                          <div className="track-main">
                            <img className="track-thumb" src={tr.cover} alt={tr.title} />
                            <div className="track-text">
                              <div className="track-name">{tr.title}</div>
                              <div className="track-artist">{tr.artist}</div>
                            </div>
                          </div>
                          <div className="track-right">
                            <button
                              className="secondary-pill-btn"
                              style={{ height: 30, fontSize: 12, padding: '0 14px' }}
                              onClick={() => addTrackToPlaylist(activePlaylist.id, tr)}
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* ARTIST VIEW */}
          {route.view === 'artist' && activeArtist && (() => {
            const artTracks = activeArtist.trackIds
              .map((id) => tracksMap[id])
              .filter(Boolean);
            return (
              <div className="main-inner">
                <div className="entity-hero">
                  <div className="entity-cover artist">
                    <img src={activeArtist.image} alt={activeArtist.name} />
                  </div>
                  <div className="entity-meta">
                    <span className="verified-badge">
                      <BadgeCheck size={20} fill="#3d91f4" color="#fff" />
                      Verified Artist
                    </span>
                    <h1 className="entity-title">{activeArtist.name}</h1>
                    <div className="entity-stats">{activeArtist.listeners}</div>
                  </div>
                </div>

                <div className="entity-action-bar">
                  <button
                    className="hero-play-btn"
                    onClick={() => {
                      if (artTracks[0]) {
                        playTrack(artTracks[0], artTracks.slice(1), activeArtist.id);
                      }
                    }}
                  >
                    <Play size={24} fill="#000" style={{ marginLeft: 3 }} />
                  </button>
                </div>

                <h2 className="shelf-title" style={{ marginBottom: 14 }}>
                  Popular
                </h2>
                {artTracks.map((tr, i) => (
                  <TrackRow
                    key={tr.id}
                    track={tr}
                    index={i}
                    isCurrent={currentTrack?.id === tr.id}
                    isPlaying={isPlaying}
                    isLiked={likedIds.includes(tr.id)}
                    playlists={playlists}
                    onPlay={() => playTrack(tr, artTracks.slice(i + 1), activeArtist.id)}
                    onToggleLike={toggleLike}
                    onAddToQueue={addToQueue}
                    onAddToPlaylist={addTrackToPlaylist}
                  />
                ))}

                <div className="np-card" style={{ marginTop: 28, maxWidth: 680 }}>
                  <h3 style={{ fontSize: 18 }}>About</h3>
                  <p style={{ color: '#b3b3b3', lineHeight: 1.6 }}>{activeArtist.bio}</p>
                </div>
              </div>
            );
          })()}

          {/* MOBILE LIBRARY VIEW (used via Mobile Bottom Nav) */}
          {route.view === 'library' && (
            <div className="main-inner">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <h1 className="greeting-title" style={{ marginBottom: 0 }}>Your Library</h1>
                <button
                  className="primary-green-btn"
                  style={{ height: 34, padding: '0 12px', fontSize: 12 }}
                  onClick={() => setPlaylistModal({ mode: 'create' })}
                >
                  <Plus size={15} />
                  New
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <button className="library-item" onClick={() => navigate('liked')}>
                  <div className="library-cover liked">
                    <Heart size={20} fill="#fff" color="#fff" />
                  </div>
                  <div className="library-meta">
                    <div className="library-title">Liked Songs</div>
                    <div className="library-subtitle">
                      Playlist • {likedTracks.length} songs
                    </div>
                  </div>
                </button>

                {playlists.map((pl) => (
                  <button
                    key={pl.id}
                    className="library-item"
                    onClick={() => navigate('playlist', pl.id)}
                  >
                    <div className="library-cover">
                      {pl.cover ? (
                        <img src={pl.cover} alt={pl.name} loading="lazy" decoding="async" />
                      ) : (
                        <span style={{ fontSize: 18, color: '#6a6a6a' }}>♪</span>
                      )}
                    </div>
                    <div className="library-meta">
                      <div className="library-title">{pl.name}</div>
                      <div className="library-subtitle">
                        Playlist • {pl.trackIds.length} songs
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* FULL-CANVAS LYRICS VIEW */}
          {route.view === 'lyrics' && (
            <div
              className="lyrics-canvas"
              style={{
                background: `linear-gradient(180deg, ${
                  currentTrack?.color || '#334e58'
                } 0%, #121212 100%)`,
              }}
            >
              {currentTrack ? (
                <>
                  <div>
                    <div style={{ fontSize: 13, opacity: 0.75, fontWeight: 700 }}>
                      NOW PLAYING
                    </div>
                    <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 36, marginTop: 4 }}>
                      {currentTrack.title}
                    </h1>
                    <div style={{ fontSize: 18, opacity: 0.85 }}>{currentTrack.artist}</div>
                  </div>

                  <div className="lyrics-line active">
                    Playing live from YouTube — enjoy uninterrupted Hanzie playback.
                  </div>
                  <div className="lyrics-line">
                    Toggle "Watch Video" in the bottom bar to view the official music video.
                  </div>
                  <div className="lyrics-line">
                    Use Space to play/pause, Ctrl+K to search, or paste any YouTube link.
                  </div>

                  <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                    <button
                      className="secondary-pill-btn"
                      onClick={() => setShowVideoPopup((v) => !v)}
                    >
                      {showVideoPopup ? 'Hide Video' : 'Watch YouTube Video'}
                    </button>
                    <a
                      className="primary-green-btn"
                      href={`https://www.google.com/search?q=${encodeURIComponent(
                        `${currentTrack.title} ${currentTrack.artist} lyrics`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Search full lyrics
                    </a>
                  </div>
                </>
              ) : (
                <div className="empty-state">
                  <h3>No track playing</h3>
                </div>
              )}
            </div>
          )}
        </main>

        {/* Right Sidebar — Now Playing & Queue */}
        {showRightPanel && (
          <RightSidebar
            tab={rightTab}
            onTabChange={setRightTab}
            onClose={() => setShowRightPanel(false)}
            currentTrack={currentTrack}
            isLiked={currentTrack ? likedIds.includes(currentTrack.id) : false}
            onToggleLike={toggleLike}
            artistInfo={currentArtistInfo}
            onSelectArtist={(id) => navigate('artist', id)}
            queue={queue}
            onPlayTrack={playTrack}
            onRemoveFromQueue={removeFromQueue}
            showVideoPopup={showVideoPopup}
            onToggleVideoPopup={() => setShowVideoPopup((v) => !v)}
          />
        )}
      </div>

      {/* Persistent Bottom Playback Bar (88px) */}
      <PlayerBar
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        isLiked={currentTrack ? likedIds.includes(currentTrack.id) : false}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        isMuted={isMuted}
        shuffle={shuffle}
        repeatMode={repeatMode}
        showRightPanel={showRightPanel}
        rightTab={rightTab}
        showVideoPopup={showVideoPopup}
        isLyricsView={route.view === 'lyrics'}
        onTogglePlay={togglePlay}
        onPrev={playPrev}
        onNext={playNext}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onCycleRepeat={() =>
          setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
        }
        onSeek={handleSeek}
        onVolumeChange={(v) => {
          setVolume(v);
          if (v > 0 && isMuted) setIsMuted(false);
        }}
        onToggleMute={() => setIsMuted((m) => !m)}
        onToggleLike={toggleLike}
        onToggleNowPlaying={() => {
          if (showRightPanel && rightTab === 'now') setShowRightPanel(false);
          else {
            setShowRightPanel(true);
            setRightTab('now');
          }
        }}
        onToggleQueue={() => {
          if (showRightPanel && rightTab === 'queue') setShowRightPanel(false);
          else {
            setShowRightPanel(true);
            setRightTab('queue');
          }
        }}
        onToggleLyrics={() => {
          if (route.view === 'lyrics') goBack();
          else navigate('lyrics');
        }}
        onToggleVideoPopup={() => setShowVideoPopup((v) => !v)}
        onToggleFullscreen={toggleFullscreen}
      />

      {/* YouTube IFrame Player Host (Hidden Audio Mode OR Mini Video Window) */}
      <div
        className={`yt-player-frame-container ${
          showVideoPopup ? 'visible-video' : ''
        }`}
      >
        <div id="yt-hidden-player" style={{ width: '100%', height: '100%' }} />
      </div>

      {/* Modals */}
      {connectModalOpen && (
        <ConnectYouTubeModal
          apiKey={apiKey}
          onSaveKey={(k) => {
            saveApiKey(k);
            setApiKey(k);
          }}
          onImportUrl={handleImportYouTubeUrl}
          onClose={() => setConnectModalOpen(false)}
        />
      )}

      {playlistModal && (
        <PlaylistModal
          initial={playlistModal.mode === 'edit' ? playlistModal.playlist : null}
          onSave={(data) => {
            if (playlistModal.mode === 'edit') {
              updatePlaylist(playlistModal.playlist.id, data);
            } else {
              createPlaylist(data);
            }
          }}
          onClose={() => setPlaylistModal(null)}
        />
      )}

      {shortcutsOpen && <ShortcutsModal onClose={() => setShortcutsOpen(false)} />}

      {/* Toast Feedback */}
      {toastMsg && <div className="toast">{toastMsg}</div>}

      {/* Mobile Spotify-style Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <button
          className={`mobile-nav-btn ${route.view === 'home' ? 'active' : ''}`}
          onClick={() => navigate('home')}
        >
          <HomeIcon size={21} />
          <span>Home</span>
        </button>
        <button
          className={`mobile-nav-btn ${route.view === 'search' ? 'active' : ''}`}
          onClick={() => navigate('search')}
        >
          <SearchIcon size={21} />
          <span>Search</span>
        </button>
        <button
          className={`mobile-nav-btn ${
            route.view === 'library' || route.view === 'liked' || route.view === 'playlist'
              ? 'active'
              : ''
          }`}
          onClick={() => navigate('library')}
        >
          <LibraryIcon size={21} />
          <span>Library</span>
        </button>
      </nav>

      {/* Subtle Developer Credit Footer */}
      <div className="dev-credit-bar">
        Developed by <span>Abdul Hannan</span>
      </div>
    </div>
  );
}
