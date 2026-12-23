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

  const qWords = q.split(/\s+/).filter(Boolean);
  let matchedWords = 0;
  for (const w of qWords) {
    if (title.includes(w) || channel.includes(w)) matchedWords++;
  }
  if (qWords.length > 0) {
    score += (matchedWords / qWords.length) * 35;
  }
  if (title.includes(q)) score += 20;

  if (isOfficialBadge) score += 25;
  if (channel.endsWith('- topic') || channel.endsWith('vevo')) score += 28;
  if (OFFICIAL_CHANNELS.some((oc) => channel.includes(oc))) score += 18;
  if (title.includes('official audio')) score += 22;
  else if (title.includes('official music video')) score += 20;
  else if (title.includes('official video')) score += 16;
  else if (title.includes('full song')) score += 10;

  if (viewCount > 0) {
    score += Math.min(28, Math.log10(viewCount + 1) * 3.2);
  }

  const d = track.duration || 0;
  if (d >= 80 && d <= 510) {
    score += 14;
  } else if (d > 0 && d < 60) {
    score -= 40;
  } else if (d > 900) {
    score -= 30;
  }

  for (const junk of JUNK_TERMS) {
    if (title.includes(junk) && !q.includes(junk)) {
      score -= 35;
    }
  }

  return score;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json');

  try {
    const q = String(req.query?.q || '').trim();
    if (!q) {
      return res.status(200).json({ tracks: [] });
    }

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
          cover: `https://i.ytimg.com/vi/${v.videoId}/default.jpg`,
          source: 'youtube',
          dateAdded: new Date().toISOString().slice(0, 10),
        };

        const score = scoreMusicTrack(track, q, viewCount, isOfficialBadge);
        candidates.push({ track, score });

        if (candidates.length >= 25) break;
      }
      if (candidates.length >= 25) break;
    }

    candidates.sort((a, b) => b.score - a.score);
    // Low-data: return top 10 clean official tracks (smaller JSON payload & fewer images)
    const tracks = candidates.slice(0, 10).map((c) => c.track);

    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json({ tracks });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Search failed', tracks: [] });
  }
}
