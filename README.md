# Hanzie – Web Player (Powered by YouTube)

A pixel-accurate Spotify Desktop / Web Player clone built with **React + Vite** and powered directly by **YouTube** (IFrame Player API + YouTube Data API v3 + oEmbed).

## Features

- **Authentic Spotify Encore Dark UI**:
  - Layered charcoal panels (`#000000` shell, `#121212` panels, `#181818` cards, `#1ed760` brand green)
  - Official typography fallbacks (`Archivo` & `Figtree`)
  - Dynamic ambient gradient headers reacting to playlists & quick-pick hover
  - Persistent 88px bottom player bar with seek, volume, shuffle, repeat (`off` / `all` / `one`), equalizer animation, lyrics toggle & mini YouTube video toggle
  - Collapsible **Your Library** sidebar (`Alt+Shift+L`) with filter chips, search, sort & `+` create/import menu
  - Right **Now Playing / Queue** panel (`Alt+Shift+R` / `Alt+Shift+Q`)
- **YouTube Integration ("Connect YouTube")**:
  - **Plays real music directly from YouTube** out of the box with a curated starter catalog
  - **Instant YouTube URL Paste (no API key needed)**: Paste any `youtube.com/watch?v=...` or `youtu.be/...` link in Search or the Connect modal to play immediately
  - **Link Your YouTube Data API v3 Key**: Click **Connect YouTube** in the top bar to enable live YouTube search & full YouTube playlist import (saved only in your browser `localStorage` — never committed to git!)
- **Keyboard Shortcuts** (`Ctrl+/`): `Space`, `Ctrl+K`, `Ctrl+S`, `Ctrl+R`, `Alt+Shift+H`, `Alt+Shift+L`, `Alt+Shift+R`, `Alt+Shift+Q`.

## Getting Started

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Optional `.env`

Copy `.env.example` to `.env` if you want a default local API key:

```env
VITE_YOUTUBE_API_KEY=your_api_key_here
```

> **Note**: `.env` is ignored by `.gitignore` so your API key is safe when pushing to GitHub.
