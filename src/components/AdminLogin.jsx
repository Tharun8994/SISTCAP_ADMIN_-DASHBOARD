import { useState } from 'react';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from '../firebase';

export default function AdminLogin({ unauthorizedUser, onRetryCheck }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(err.message || 'Sign-in failed. Check email and password.');
    } finally {
      setLoading(false);
    }
  };

  const copyUid = () => {
    if (!unauthorizedUser?.uid) return;
    navigator.clipboard.writeText(unauthorizedUser.uid);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--bg-system)',
      padding: 24,
    }}>
      <div className="card fade-in" style={{ width: '100%', maxWidth: 440, padding: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
          <div className="sidebar-logo" style={{ width: 42, height: 42, fontSize: 18 }}>S</div>
          <div>
            <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>SISTCAP Admin</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Secure Control Center Sign-In</div>
          </div>
        </div>

        {unauthorizedUser ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="badge badge-orange" style={{ alignSelf: 'flex-start' }}>
              Admin Access Required
            </div>
            <p style={{ fontSize: 14, color: 'var(--text-primary)', lineHeight: 1.5 }}>
              Signed in as <strong>{unauthorizedUser.email}</strong>, but this account is not yet authorized in Firestore <code>admins/{'{uid}'}</code>.
            </p>
            <div style={{
              background: 'var(--bg-system)',
              padding: 12,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-light)',
              fontSize: 12,
              fontFamily: 'monospace',
              wordBreak: 'break-all',
            }}>
              UID: {unauthorizedUser.uid}
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              In Firebase Console → Firestore Database → create collection <strong>admins</strong> → document ID <strong>{unauthorizedUser.uid}</strong> (with field <code>role: "admin"</code>), then click Check Again.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-secondary" onClick={copyUid} type="button" style={{ flex: 1 }}>
                {copied ? 'Copied UID!' : 'Copy UID'}
              </button>
              <button className="btn btn-primary" onClick={onRetryCheck} type="button" style={{ flex: 1 }}>
                Check Again
              </button>
            </div>
            <button className="btn btn-danger" onClick={() => signOut(auth)} type="button">
              Sign Out
            </button>
          </div>
        ) : (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@sistcap.com"
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: '1px solid var(--border-color)',
                  fontSize: 14,
                  fontFamily: 'inherit',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: '1px solid var(--border-color)',
                  fontSize: 14,
                  fontFamily: 'inherit',
                }}
              />
            </div>

            {error && (
              <div style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(255, 59, 48, 0.1)',
                color: '#c91b12',
                fontSize: 13,
              }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary"
              style={{ padding: '12px 16px', marginTop: 4, fontWeight: 600 }}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
