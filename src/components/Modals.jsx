import React, { useState } from 'react';
import { X, CheckCircle2, AlertCircle, Link2 } from 'lucide-react';
import { YouTubeIcon } from './SpotifyLogo.jsx';
import { validateYouTubeApiKey } from '../services/youtube.js';

export function ConnectYouTubeModal({
  apiKey,
  onSaveKey,
  onClose,
  onImportUrl,
}) {
  const [keyInput, setKeyInput] = useState(apiKey || '');
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState(null); // { type: 'success'|'error', msg }
  const [urlInput, setUrlInput] = useState('');
  const [importing, setImporting] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmed = keyInput.trim();
    if (!trimmed) {
      onSaveKey('');
      setStatus({ type: 'success', msg: 'API key cleared. You can still play songs & paste YouTube URLs.' });
      return;
    }
    setTesting(true);
    setStatus(null);
    try {
      const result = await validateYouTubeApiKey(trimmed);
      if (result.valid) {
        onSaveKey(trimmed);
        setStatus({ type: 'success', msg: result.message });
      } else {
        setStatus({ type: 'error', msg: result.message });
      }
    } catch {
      setStatus({ type: 'error', msg: 'Network error while verifying key. Check your internet connection.' });
    } finally {
      setTesting(false);
    }
  };

  const handleImport = async (e) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setImporting(true);
    setStatus(null);
    try {
      await onImportUrl(urlInput.trim());
      setUrlInput('');
      setStatus({ type: 'success', msg: 'Imported from YouTube successfully!' });
    } catch (err) {
      setStatus({ type: 'error', msg: err.message || 'Could not import YouTube link.' });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <YouTubeIcon size={24} />
            <h2 className="modal-title">Connect YouTube</h2>
          </div>
          <button className="lib-action-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <p className="modal-hint" style={{ color: '#c084fc', fontWeight: 600 }}>
          Instant YouTube Mode is already ON — NO API key needed! Search any song in the
          search bar or paste any YouTube video/playlist link below.
        </p>

        <form onSubmit={handleImport} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label className="modal-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Link2 size={14} /> 1-Click Play / Import YouTube URL
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="modal-input"
              style={{ flex: 1 }}
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Paste YouTube video or playlist link..."
              autoFocus
            />
            <button type="submit" className="primary-green-btn" disabled={importing}>
              {importing ? 'Loading...' : 'Play / Import'}
            </button>
          </div>
        </form>

        <details style={{ marginTop: 4 }}>
          <summary style={{ cursor: 'pointer', fontSize: 13, color: '#b3b3b3', fontWeight: 600 }}>
            Advanced (Optional): Add your own YouTube API v3 Key
          </summary>
          <form
            onSubmit={handleSave}
            style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}
          >
            <input
              className="modal-input"
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="AIzaSy... (optional)"
            />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              {apiKey && (
                <button
                  type="button"
                  className="secondary-pill-btn"
                  onClick={() => {
                    setKeyInput('');
                    onSaveKey('');
                    setStatus({ type: 'success', msg: 'API key removed (using Instant Mode).' });
                  }}
                >
                  Remove Key
                </button>
              )}
              <button type="submit" className="secondary-pill-btn" disabled={testing}>
                {testing ? 'Verifying...' : 'Save Key'}
              </button>
            </div>
          </form>
        </details>

        {status && (
          <div className={`modal-alert ${status.type}`} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {status.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{status.msg}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function PlaylistModal({ initial, onSave, onClose }) {
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({ name: name.trim(), description: description.trim() });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="modal-header">
          <h2 className="modal-title">{initial ? 'Edit details' : 'Create playlist'}</h2>
          <button type="button" className="lib-action-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-field">
          <label className="modal-label">Name</label>
          <input
            className="modal-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="My Playlist #1"
            autoFocus
            required
          />
        </div>

        <div className="modal-field">
          <label className="modal-label">Description</label>
          <textarea
            className="modal-input"
            style={{ height: 84, paddingTop: 10, resize: 'none' }}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add an optional description"
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="secondary-pill-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-green-btn">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}

export function ShortcutsModal({ onClose }) {
  const shortcuts = [
    ['Play / Pause', 'Space'],
    ['Search', 'Ctrl + K'],
    ['Home', 'Alt + Shift + H'],
    ['Toggle Your Library', 'Alt + Shift + L'],
    ['Toggle Now Playing Panel', 'Alt + Shift + R'],
    ['Toggle Play Queue', 'Alt + Shift + Q'],
    ['Toggle Shuffle', 'Ctrl + S'],
    ['Cycle Repeat Mode', 'Ctrl + R'],
    ['Keyboard Shortcuts Help', 'Ctrl + /'],
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Keyboard shortcuts</h2>
          <button className="lib-action-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div>
          {shortcuts.map(([label, keys]) => (
            <div className="shortcut-row" key={label}>
              <span style={{ color: '#b3b3b3' }}>{label}</span>
              <span className="kbd">{keys}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
