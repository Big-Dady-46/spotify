import React from 'react';

export default function SpotifyLogo({ size = 32, showText = false }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        aria-label="Hanzie"
      >
        <defs>
          <linearGradient id="hanzieShapeGrad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#a855f7" />
            <stop offset="52%" stopColor="#ec4899" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
        </defs>
        {/* Single clean iconic Gemini-style 4-point smooth shape */}
        <path
          d="M16 1C16.8 9.6 22.4 15.2 31 16C22.4 16.8 16.8 22.4 16 31C15.2 22.4 9.6 16.8 1 16C9.6 15.2 15.2 9.6 16 1Z"
          fill="url(#hanzieShapeGrad)"
        />
      </svg>
      {showText && (
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 21,
            fontWeight: 800,
            letterSpacing: '-0.5px',
            background: 'linear-gradient(90deg, #ffffff 0%, #d8b4fe 55%, #f9a8d4 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}
        >
          Hanzie
        </span>
      )}
    </span>
  );
}

export function YouTubeIcon({ size = 18, color = '#FF0000' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect x="2" y="4.5" width="20" height="15" rx="4" fill={color} />
      <path d="M10 9L15.5 12L10 15V9Z" fill="#FFFFFF" />
    </svg>
  );
}
