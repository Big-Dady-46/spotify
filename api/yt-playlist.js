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

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json');

  try {
    const listId = String(req.query?.list || '').trim();
    if (!listId) {
      return res.status(400).json({ error: 'Missing playlist ID' });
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

    return res.status(200).json({
      id: `pl-yt-${listId}-${Date.now()}`,
      name: playlistTitle,
      description: playlistDesc,
      owner: 'YouTube',
      color: '#6d28d9',
      source: 'youtube',
      cover: tracks[0]?.cover || '',
      tracks,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Playlist import failed' });
  }
}
