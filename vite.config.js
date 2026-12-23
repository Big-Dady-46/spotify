import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function extractYtInitialData(html) {
  const marker = 'var ytInitialData = ';
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  const start = idx + marker.length;
  const end = html.indexOf(';</script>', start);
  if (end === -1) return null;
  try {
    return JSON.parse(html.slice(start, end));
  } catch {
    return null;
  }
}

function parseLengthText(text) {
  if (!text) return 0;
  const parts = String(text).split(':').map((n) => parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function parseViewCount(text) {
  if (!text) return 0;
  const cleaned = String(text).replace(/[^\d]/g, '');
  const n = parseInt(cleaned, 10);
  return Number.isNaN(n) ? 0 : n;
}

const JUNK_TERMS = [
  'reaction',
  'reacts to',
  'review',
  'karaoke',
  'tutorial',
  'lesson',
  'guitar tab',
  'piano cover',
  'slowed',
  'reverb',
  '8d audio',
  'nightcore',
  'sped up',
  'whatsapp status',
  'status video',
  'ringtone',
  '1 hour',
  '2 hour',
  '10 hours',
  'jukebox',
  'nonstop',
  'mashup',
  'interview',
  'podcast',
  'making of',
  'behind the scenes',
  'teaser',
  'trailer',
  'shorts',
  'edit audio',
  'tiktok',
];

const OFFICIAL_CHANNELS = [
  't-series',
  'sony music',
  'zee music',
  'coke studio',
  'yrf',
  'vevo',
  '- topic',
  'universal music',
  'warner music',
  'atlantic records',
  'republic records',
  'speed records',
  'saregama',
  'tips official',
  'desi music factory',
  'white hill music',
  'geet mp3',
];

function scoreMusicTrack(track, rawQuery, viewCount, isOfficialBadge) {
  const q = rawQuery.toLowerCase().trim();
  const title = (track.title || '').toLowerCase();
  const channel = (track.artist || '').toLowerCase();
  let score = 0;

  // 1. Query relevance
  const qWords = q.split(/\s+/).filter(Boolean);
  let matchedWords = 0;
  for (const w of qWords) {
    if (title.includes(w) || channel.includes(w)) matchedWords++;
  }
  if (qWords.length > 0) {
    score += (matchedWords / qWords.length) * 35;
  }
  if (title.includes(q)) score += 20;

  // 2. Official / Artist signals (Spotify-like priority)
  if (isOfficialBadge) score += 25;
  if (channel.endsWith('- topic') || channel.endsWith('vevo')) score += 28;
  if (OFFICIAL_CHANNELS.some((oc) => channel.includes(oc))) score += 18;
  if (title.includes('official audio')) score += 22;
  else if (title.includes('official music video')) score += 20;
  else if (title.includes('official video')) score += 16;
  else if (title.includes('full song')) score += 10;

  // 3. Popularity / Trending (log scale view count)
  if (viewCount > 0) {
    score += Math.min(28, Math.log10(viewCount + 1) * 3.2);
  }

  // 4. Ideal song duration (1:20 to 8:30)
  const d = track.duration || 0;
  if (d >= 80 && d <= 510) {
    score += 14;
  } else if (d > 0 && d < 60) {
    score -= 40; // Shorts / snippets
  } else if (d > 900) {
    score -= 30; // Compilations / 1-hour loops
  }

  // 5. Penalize non-song junk unless user explicitly typed it
  for (const junk of JUNK_TERMS) {
    if (title.includes(junk) && !q.includes(junk)) {
      score -= 35;
    }
  }

  return score;
}

function attachZeroKeyMiddleware(server) {
  // Zero-Key Smart Spotify-Style Music Search: GET /api/yt-search?q=...
  server.middlewares.use('/api/yt-search', async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost');
          const q = (url.searchParams.get('q') || '').trim();
          if (!q) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ tracks: [] }));
            return;
          }

          // Fetch real YouTube search results (slightly wider pool so we can rank top official music tracks)
          const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
          const upstream = await fetch(ytUrl, {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
              'Accept-Language': 'en-US,en;q=0.9',
            },
          });

          if (!upstream.ok) {
            throw new Error(`YouTube responded with ${upstream.status}`);
          }

          const html = await upstream.text();
          const data = extractYtInitialData(html);
          const sections =
            data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
              ?.sectionListRenderer?.contents || [];

          const candidates = [];
          const seen = new Set();

          for (const sec of sections) {
            const items = sec?.itemSectionRenderer?.contents || [];
            for (const item of items) {
              const v = item?.videoRenderer;
              if (!v?.videoId || seen.has(v.videoId)) continue;
              seen.add(v.videoId);

              const title =
                v.title?.runs?.map((r) => r.text).join('') ||
                v.title?.simpleText ||
                'Untitled';
              const channel =
                v.ownerText?.runs?.[0]?.text ||
                v.longBylineText?.runs?.[0]?.text ||
                'YouTube';
              const lengthText = v.lengthText?.simpleText || '';
              const isLive =
                !lengthText &&
                Boolean(
                  v.badges?.some((b) =>
                    String(b?.metadataBadgeRenderer?.label || '')
                      .toLowerCase()
                      .includes('live')
                  )
                );
              const isOfficialBadge = Boolean(
                v.ownerBadges?.some((b) => {
                  const style = String(b?.metadataBadgeRenderer?.style || '');
                  const tip = String(b?.metadataBadgeRenderer?.tooltip || '').toLowerCase();
                  return (
                    style.includes('VERIFIED') ||
                    style.includes('OFFICIAL') ||
                    tip.includes('official artist') ||
                    tip.includes('verified')
                  );
                })
              );

              const viewText =
                v.viewCountText?.simpleText ||
                v.shortViewCountText?.simpleText ||
                '';
              const viewCount = parseViewCount(viewText);

              const track = {
                id: `yt-${v.videoId}`,
                videoId: v.videoId,
                title,
                artist: channel,
                album: channel.replace(/\s*-\s*Topic$/i, '').trim(),
                duration: parseLengthText(lengthText),
                isLive,
                viewCount,
                cover: `https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`,
                source: 'youtube',
                dateAdded: new Date().toISOString().slice(0, 10),
              };

              const score = scoreMusicTrack(track, q, viewCount, isOfficialBadge);
              candidates.push({ track, score });

              if (candidates.length >= 25) break;
            }
            if (candidates.length >= 25) break;
          }

          // Sort by Spotify-style official + trending score!
          candidates.sort((a, b) => b.score - a.score);

          const tracks = candidates.slice(0, 16).map((c) => c.track);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ tracks }));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err.message || 'Search failed', tracks: [] }));
        }
      });

      // Zero-Key YouTube Playlist Import: GET /api/yt-playlist?list=...
      server.middlewares.use('/api/yt-playlist', async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost');
          const listId = (url.searchParams.get('list') || '').trim();
          if (!listId) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Missing playlist ID' }));
            return;
          }

          const ytUrl = `https://www.youtube.com/playlist?list=${encodeURIComponent(listId)}`;
          const upstream = await fetch(ytUrl, {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
              'Accept-Language': 'en-US,en;q=0.9',
            },
          });
          if (!upstream.ok) {
            throw new Error(`YouTube responded with ${upstream.status}`);
          }

          const html = await upstream.text();
          const data = extractYtInitialData(html);

          const playlistTitle =
            data?.metadata?.playlistMetadataRenderer?.title ||
            'Imported YouTube Playlist';
          const playlistDesc =
            data?.metadata?.playlistMetadataRenderer?.description ||
            'Imported directly from YouTube';

          const videoItems =
            data?.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer
              ?.content?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer
              ?.contents?.[0]?.playlistVideoListRenderer?.contents || [];

          const tracks = [];
          for (const item of videoItems) {
            const v = item?.playlistVideoRenderer;
            if (!v?.videoId) continue;
            const title =
              v.title?.runs?.map((r) => r.text).join('') ||
              v.title?.simpleText ||
              'Untitled';
            const channel = v.shortBylineText?.runs?.[0]?.text || 'YouTube';
            const duration = Number(v.lengthSeconds || 0);

            tracks.push({
              id: `yt-${v.videoId}`,
              videoId: v.videoId,
              title,
              artist: channel,
              album: playlistTitle,
              duration,
              cover: `https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`,
              source: 'youtube',
              dateAdded: new Date().toISOString().slice(0, 10),
            });
          }

          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              id: `pl-yt-${listId}-${Date.now()}`,
              name: playlistTitle,
              description: playlistDesc,
              owner: 'YouTube',
              color: '#1f6f54',
              source: 'youtube',
              cover: tracks[0]?.cover || '',
              tracks,
            })
          );
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err.message || 'Playlist import failed' }));
        }
      });
}

function youtubeZeroKeyPlugin() {
  return {
    name: 'youtube-zero-key-api',
    configureServer(server) {
      attachZeroKeyMiddleware(server);
    },
    configurePreviewServer(server) {
      attachZeroKeyMiddleware(server);
    },
  };
}

export default defineConfig({
  plugins: [react(), youtubeZeroKeyPlugin()],
  server: {
    port: 5173,
    open: false,
  },
});
