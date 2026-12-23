import React, { useState } from 'react';
import SpotifyLogo from './SpotifyLogo.jsx';

export default function LoginScreen({ onLogin }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setError('Please enter your name.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid Gmail address.');
      return;
    }

    setError('');
    onLogin({ name: cleanName, email: cleanEmail });
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        background: 'radial-gradient(circle at top, #281542 0%, #09090d 62%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          width: '100%',
          maxWidth: 420,
          background: '#111118',
          borderRadius: 16,
          padding: '44px 36px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 20,
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.72), 0 0 40px rgba(168, 85, 247, 0.14)',
          border: '1px solid rgba(168, 85, 247, 0.24)',
        }}
      >
        <SpotifyLogo size={54} />

        <h1
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 30,
            fontWeight: 800,
            letterSpacing: '-0.6px',
            textAlign: 'center',
            marginBottom: 4,
          }}
        >
          Log in to Hanzie
        </h1>

        <div className="modal-field" style={{ width: '100%' }}>
          <label className="modal-label" htmlFor="login-name">
            Your Name
          </label>
          <input
            id="login-name"
            className="modal-input"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder="Enter your name"
            autoFocus
            required
          />
        </div>

        <div className="modal-field" style={{ width: '100%' }}>
          <label className="modal-label" htmlFor="login-email">
            Gmail Address
          </label>
          <input
            id="login-email"
            className="modal-input"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError('');
            }}
            placeholder="you@gmail.com"
            required
          />
        </div>

        {error && (
          <div className="modal-alert error" style={{ width: '100%' }}>
            {error}
          </div>
        )}

        <button
          type="submit"
          className="primary-green-btn"
          style={{
            width: '100%',
            height: 46,
            fontSize: 15,
            marginTop: 6,
          }}
        >
          Log in
        </button>

        <div
          style={{
            marginTop: 10,
            paddingTop: 16,
            width: '100%',
            borderTop: '1px solid rgba(168, 85, 247, 0.24)',
            textAlign: 'center',
            fontSize: 13.5,
            fontWeight: 500,
            color: '#b3b3b3',
            letterSpacing: '0.4px',
          }}
        >
          Developed by{' '}
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 15,
              fontWeight: 800,
              background: 'linear-gradient(90deg, #c084fc, #f472b6, #38bdf8)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 0 8px rgba(168, 85, 247, 0.45))',
              marginLeft: 2,
            }}
          >
            Abdul Hannan
          </span>
        </div>
      </form>
    </div>
  );
}
