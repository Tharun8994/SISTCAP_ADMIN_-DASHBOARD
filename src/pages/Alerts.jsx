import { useState, useEffect } from 'react';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import Header from '../components/Header';

const inputStyle = {
  width: '100%',
  padding: '10px 14px',
  borderRadius: 10,
  border: '1px solid var(--border-color)',
  fontSize: 14,
  fontFamily: 'inherit',
  background: '#fff',
};

export default function Alerts() {
  const [notifications, setNotifications] = useState([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState('Normal');
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const q = query(collection(db, 'user_notifications'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => setNotifications(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => setFeedback({ type: 'error', text: err.message })
    );
    return () => unsub();
  }, []);

  const handleSend = async (e) => {
    e.preventDefault();
    setFeedback(null);
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    setIsSending(true);
    try {
      await addDoc(collection(db, 'user_notifications'), {
        title: title.trim(),
        body: body.trim(),
        type: 'general',
        priority,
        refCollection: '',
        refId: '',
        hasImage: false,
        hasPdf: false,
        createdAt: serverTimestamp(),
        createdBy: uid,
      });
      setTitle('');
      setBody('');
      setFeedback({ type: 'success', text: 'Notification sent to all app users!' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setIsSending(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteDoc(doc(db, 'user_notifications', id));
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  return (
    <>
      <Header title="User Notifications" subtitle="Live alerts sent to students & drivers">
        <span className="badge badge-orange">{notifications.length} Sent</span>
      </Header>

      <div className="page-container fade-in">
        <div className="content-grid">
          <div className="card">
            <div className="card-title">Sent Notifications Log</div>
            {notifications.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">🔔</div>
                <div className="empty-title">No Notifications Sent Yet</div>
                <div className="empty-desc">
                  Notifications appear automatically when you publish Route PDFs or Safety Measures, or send one manually.
                </div>
              </div>
            ) : (
              <div className="zone-list">
                {notifications.map((n) => (
                  <div key={n.id} className="zone-item" style={{ alignItems: 'flex-start', gap: 12 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                        <span className={`badge ${n.priority === 'Urgent' ? 'badge-red' : n.priority === 'Important' ? 'badge-orange' : 'badge-blue'}`}>
                          {n.priority}
                        </span>
                        <span className="badge badge-blue">
                          {n.type === 'route_pdf' ? 'Route PDF' : n.type === 'safety_measure' ? 'Safety' : 'General'}
                        </span>
                        {n.hasImage && <span className="badge badge-green">Image</span>}
                        {n.hasPdf && <span className="badge badge-green">PDF</span>}
                      </div>
                      <div className="zone-name">{n.title}</div>
                      <div className="zone-meta" style={{ color: 'var(--text-primary)', marginTop: 4 }}>{n.body}</div>
                    </div>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(n.id)}>
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">Send Quick Broadcast</div>
            <form onSubmit={handleSend} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Alert Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Bus 42 Delayed 10 mins"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Priority
                </label>
                <select value={priority} onChange={(e) => setPriority(e.target.value)} style={inputStyle}>
                  <option value="Normal">Normal</option>
                  <option value="Important">Important</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Message
                </label>
                <textarea
                  rows={4}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write update for students and drivers..."
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </div>

              {feedback && (
                <div style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  fontSize: 13,
                  background: feedback.type === 'error' ? 'rgba(255,59,48,0.1)' : 'rgba(52,199,89,0.15)',
                  color: feedback.type === 'error' ? '#c91b12' : '#248a3d',
                }}>
                  {feedback.text}
                </div>
              )}

              <button type="submit" disabled={isSending} className="btn btn-primary" style={{ padding: '12px 16px' }}>
                {isSending ? 'Sending...' : 'Send Notification'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
