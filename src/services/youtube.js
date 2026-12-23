// YouTube Data API v3 + oEmbed + URL helpers (100% client-side, zero secrets stored in repo)

const STORAGE_KEY_API = 'spotify_yt_api_key';

export function getSavedApiKey() {
  try {
    return localStorage.getItem(STORAGE_KEY_API) || import.meta.env.VITE_YOUTUBE_API_KEY || '';
  } catch {
    return import.meta.env.VITE_YOUTUBE_API_KEY || '';
  }
}

export function saveApiKey(key) {
  try {
    const trimmed = (key || '').trim();
    if (trimmed) {
      localStorage.setItem(STORAGE_KEY_API, trimmed);
    } else {
      localStorage.removeItem(STORAGE_KEY_API);
    }
    return trimmed;
  } catch {
    return '';
  }
}

export function parseYouTubeUrl(input) {
  if (!input || typeof input !== 'string') return null;
  const text = input.trim();

  // Direct 11-char video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(text)) {
    return { type: 'video', videoId: text };
  }

  try {
    const url = new URL(text.startsWith('http') ? text : `https://${text}`);
    const host = url.hostname.replace(/^www\./, '').replace(/^m\./, '');

    if (host === 'youtu.be') {
      const id = url.pathname.slice(1).split('/')[0];
      if (id && id.length === 11) {
        return {
          type: 'video',
          videoId: id,
          playlistId: url.searchParams.get('list') || null,
        };
      }
    }

    if (host === 'youtube.com' || host === 'music.youtube.com') {
      const list = url.searchParams.get('list');
      const v = url.searchParams.get('v');

      if (url.pathname === '/playlist' && list) {
        return { type: 'playlist', playlistId: list };
      }

      if (v && v.length === 11) {
        return { type: 'video', videoId: v, playlistId: list || null };
      }

      const pathMatch = url.pathname.match(/^\/(embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
      if (pathMatch) {
        return { type: 'video', videoId: pathMatch[2] };
      }

      if (list) {
        return { type: 'playlist', playlistId: list };
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function getThumbnail(videoId, quality = 'default') {
  return `https://i.ytimg.com/vi/${videoId}/${quality}.jpg`;
}

export function parseIsoDuration(iso) {
  if (!iso) return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = parseInt(match[1] || '0', 10);
  const minutes = parseInt(match[2] || '0', 10);
  const seconds = parseInt(match[3] || '0', 10);
  return hours * 3600 + minutes * 60 + seconds;
}

export function formatDuration(totalSeconds) {
  const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function decodeHtml(str) {
  if (!str) return '';
  const el = document.createElement('textarea');
  el.innerHTML = str;
  return el.value;
}

export function cleanYouTubeTitle(rawTitle, channelTitle) {
  let title = decodeHtml(rawTitle || 'Untitled Track');
  let artist = decodeHtml(channelTitle || 'YouTube').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').trim();

  // Common pattern: "Artist - Song Title (Official Video)"
  const stripped = title
    .replace(/\s*[\(\[](official\s*(music\s*)?(video|audio|lyric\s*video|lyrics|hd|4k|visualizer|mv)|lyrics?|hd|4k|full\s*song|full\s*video|audio)[\)\]]/gi, '')
    .trim();

  const sepIdx = stripped.indexOf(' - ');
  if (sepIdx > 0 && sepIdx < 45) {
    const maybeArtist = stripped.slice(0, sepIdx).trim();
    const maybeTitle = stripped.slice(sepIdx + 3).trim();
    if (maybeArtist && maybeTitle) {
      artist = maybeArtist;
      title = maybeTitle;
    }
  } else {
    title = stripped || title;
  }

  return { title, artist };
}

// Fetch video metadata without API key using YouTube oEmbed
export async function fetchVideoOEmbed(videoId) {
  const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(
    `https://www.youtube.com/watch?v=${videoId}`
  )}&format=json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('Could not fetch YouTube video details.');
  }
  const data = await res.json();
  const { title, artist } = cleanYouTubeTitle(data.title, data.author_name);
  return {
    id: `yt-${videoId}`,
    videoId,
    title,
    artist,
    album: decodeHtml(data.author_name || 'YouTube'),
    duration: 0,
    cover: getThumbnail(videoId, 'hqdefault'),
    source: 'youtube',
    dateAdded: new Date().toISOString().slice(0, 10),
  };
}

// Persistent device search cache (localStorage, max 25 queries) — saves data & loads instantly even after browser restart!
const SEARCH_CACHE_KEY = 'hanzie_search_cache_v1';
const MAX_CACHED_QUERIES = 25;

function loadSearchCache() {
  try {
    const raw = localStorage.getItem(SEARCH_CACHE_KEY);
    if (!raw) return new Map();
    const obj = JSON.parse(raw);
    return new Map(Object.entries(obj));
  } catch {
    return new Map();
  }
}

function saveSearchCache(map) {
  try {
    // Keep only the most recent MAX_CACHED_QUERIES entries
    const entries = Array.from(map.entries()).slice(-MAX_CACHED_QUERIES);
    localStorage.setItem(SEARCH_CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore storage quota errors
  }
}

const searchCache = loadSearchCache();

// Zero-key live YouTube search (uses local Vite or Vercel /api/yt-search endpoint — NO API key needed!)
export async function searchYouTubeZeroKey(query) {
  const key = query.trim().toLowerCase();
  if (searchCache.has(key)) {
    return searchCache.get(key);
  }
  const res = await fetch(`/api/yt-search?q=${encodeURIComponent(query)}`);
  if (!res.ok) {
    throw new Error('Zero-key search unavailable.');
  }
  const data = await res.json();
  const tracks = (data.tracks || []).map((t) => {
    const { title, artist } = cleanYouTubeTitle(t.title, t.artist);
    return {
      ...t,
      title,
      artist,
      // Use lightweight 120x90 thumbnail to save mobile data
      cover: t.videoId ? getThumbnail(t.videoId, 'default') : t.cover,
    };
  });
  searchCache.set(key, tracks);
  saveSearchCache(searchCache);
  return tracks;
}

// Zero-key YouTube playlist import (NO API key needed!)
export async function importYouTubePlaylistZeroKey(playlistId) {
  const res = await fetch(`/api/yt-playlist?list=${encodeURIComponent(playlistId)}`);
  if (!res.ok) {
    throw new Error('Could not import playlist without API key.');
  }
  const data = await res.json();
  if (!data?.tracks?.length) {
    throw new Error('Playlist is empty or private.');
  }
  return {
    ...data,
    tracks: data.tracks.map((t) => {
      const { title, artist } = cleanYouTubeTitle(t.title, t.artist);
      return { ...t, title, artist };
    }),
  };
}

// Search live YouTube using Data API v3 (requires user API key)
export async function searchYouTubeApi(query, apiKey, maxResults = 16) {
  if (!apiKey) throw new Error('YouTube API key required for live search.');
  const searchUrl =
    `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=${maxResults}` +
    `&q=${encodeURIComponent(query)}&key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(searchUrl);
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `YouTube API error (${res.status})`);
  }
  const data = await res.json();
  const items = data.items || [];
  if (!items.length) return [];

  // Fetch exact durations via videos endpoint
  const ids = items.map((it) => it.id.videoId).filter(Boolean).join(',');
  let durationMap = {};
  if (ids) {
    const detailsUrl =
      `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${ids}` +
      `&key=${encodeURIComponent(apiKey)}`;
    const detailsRes = await fetch(detailsUrl);
    if (detailsRes.ok) {
      const detailsData = await detailsRes.json();
      (detailsData.items || []).forEach((d) => {
        durationMap[d.id] = parseIsoDuration(d.contentDetails?.duration);
      });
    }
  }

  return items.map((item) => {
    const videoId = item.id.videoId;
    const snippet = item.snippet || {};
    const { title, artist } = cleanYouTubeTitle(snippet.title, snippet.channelTitle);
    return {
      id: `yt-${videoId}`,
      videoId,
      title,
      artist,
      album: decodeHtml(snippet.channelTitle || 'YouTube'),
      duration: durationMap[videoId] || 0,
      cover:
        snippet.thumbnails?.high?.url ||
        snippet.thumbnails?.medium?.url ||
        getThumbnail(videoId, 'hqdefault'),
      source: 'youtube',
      dateAdded: new Date().toISOString().slice(0, 10),
    };
  });
}

// Import a full YouTube playlist using Data API v3
export async function importYouTubePlaylistApi(playlistId, apiKey) {
  if (!apiKey) throw new Error('Connect your YouTube API key to import full playlists.');

  const metaUrl =
    `https://www.googleapis.com/youtube/v3/playlists?part=snippet&id=${encodeURIComponent(playlistId)}` +
    `&key=${encodeURIComponent(apiKey)}`;
  const metaRes = await fetch(metaUrl);
  if (!metaRes.ok) {
    const errBody = await metaRes.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Failed to load playlist (${metaRes.status})`);
  }
  const metaData = await metaRes.json();
  const meta = metaData.items?.[0]?.snippet;
  if (!meta) throw new Error('YouTube playlist not found or is private.');

  const itemsUrl =
    `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${encodeURIComponent(
      playlistId
    )}&key=${encodeURIComponent(apiKey)}`;
  const itemsRes = await fetch(itemsUrl);
  if (!itemsRes.ok) {
    const errBody = await itemsRes.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || 'Failed to load playlist items.');
  }
  const itemsData = await itemsRes.json();
  const rawItems = (itemsData.items || []).filter(
    (it) =>
      it.contentDetails?.videoId &&
      it.snippet?.title !== 'Private video' &&
      it.snippet?.title !== 'Deleted video'
  );

  // Get durations
  const ids = rawItems.map((it) => it.contentDetails.videoId).join(',');
  let durationMap = {};
  if (ids) {
    const detailsRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${ids}&key=${encodeURIComponent(apiKey)}`
    );
    if (detailsRes.ok) {
      const detailsData = await detailsRes.json();
      (detailsData.items || []).forEach((d) => {
        durationMap[d.id] = parseIsoDuration(d.contentDetails?.duration);
      });
    }
  }

  const tracks = rawItems.map((it) => {
    const videoId = it.contentDetails.videoId;
    const { title, artist } = cleanYouTubeTitle(
      it.snippet?.title,
      it.snippet?.videoOwnerChannelTitle || it.snippet?.channelTitle
    );
    return {
      id: `yt-${videoId}`,
      videoId,
      title,
      artist,
      album: decodeHtml(meta.title || 'YouTube Playlist'),
      duration: durationMap[videoId] || 0,
      cover:
        it.snippet?.thumbnails?.high?.url ||
        it.snippet?.thumbnails?.medium?.url ||
        getThumbnail(videoId, 'hqdefault'),
      source: 'youtube',
      dateAdded: (it.snippet?.publishedAt || new Date().toISOString()).slice(0, 10),
    };
  });

  return {
    id: `pl-yt-${playlistId}-${Date.now()}`,
    name: decodeHtml(meta.title || 'Imported YouTube Playlist'),
    description: decodeHtml(meta.description || 'Imported from YouTube'),
    cover:
      meta.thumbnails?.high?.url ||
      meta.thumbnails?.medium?.url ||
      tracks[0]?.cover ||
      '',
    owner: decodeHtml(meta.channelTitle || 'YouTube'),
    color: '#1f6f54',
    source: 'youtube',
    tracks,
  };
}

// Validate a YouTube Data API v3 key with a lightweight call
export async function validateYouTubeApiKey(apiKey) {
  const trimmed = (apiKey || '').trim();
  if (!trimmed) return { valid: false, message: 'Please enter an API key.' };
  const url = `https://www.googleapis.com/youtube/v3/videos?part=id&id=dQw4w9WgXcQ&key=${encodeURIComponent(trimmed)}`;
  const res = await fetch(url);
  if (res.ok) return { valid: true, message: 'YouTube Data API connected successfully!' };
  const err = await res.json().catch(() => ({}));
  return {
    valid: false,
    message: err?.error?.message || `Invalid key or quota exceeded (${res.status})`,
  };
}

// Load YouTube IFrame API once
let ytApiPromise = null;
export function loadYouTubeIframeAPI() {
  if (window.YT && window.YT.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const existingCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof existingCallback === 'function') existingCallback();
      resolve(window.YT);
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    document.head.appendChild(tag);
  });

  return ytApiPromise;
}
