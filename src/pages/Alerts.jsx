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
import { db } from '../firebase';
import Header from '../components/Header';
import { formatTimestamp } from '../utils/mediaHelpers';

const TYPES = [
  { key: 'all', label: 'All' },
  { key: 'bus_route', label: 'Routes' },
  { key: 'safety_measure', label: 'Safety' },
  { key: 'lost_found', label: 'Lost & Found' },
  { key: 'bus_request', label: 'Bus Requests' },
  { key: 'general', label: 'Broadcasts' },
];

export default function Alerts() {
  const [notifications, setNotifications] = useState([]);
  const [filterType, setFilterType] = useState('all');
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
        createdBy: 'admin',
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

  const filteredNotifications = notifications.filter(
    (n) => filterType === 'all' || n.type === filterType
  );

  return (
    <>
      <Header title="User Notifications" subtitle="Live alert feed sent to student & driver devices">
        <span className="badge badge-orange">{notifications.length} Sent</span>
      </Header>

      <div className="page-container fade-in">
        <div className="publish-grid">
          <div className="card">
            <div className="feed-toolbar">
              <div className="card-title" style={{ marginBottom: 0 }}>Sent Notifications Log</div>
              <div className="filter-pills">
                {TYPES.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    className={`filter-pill ${filterType === t.key ? 'active' : ''}`}
                    onClick={() => setFilterType(t.key)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredNotifications.length === 0 ? (
              <div className="empty-state" style={{ padding: '44px 20px' }}>
                <div className="empty-icon">🔔</div>
                <div className="empty-title">No Notifications Sent</div>
                <div className="empty-desc">
                  Notifications appear automatically when publishing Route PDFs or Safety Measures, or from Quick Broadcast.
                </div>
              </div>
            ) : (
              <div className="feed-list">
                {filteredNotifications.map((n) => (
                  <div key={n.id} className="feed-card">
                    <div className="feed-card-top">
                      <div>
                        <div className="feed-badges">
                          <span className={`badge ${n.priority === 'Urgent' ? 'badge-red' : n.priority === 'Important' ? 'badge-orange' : 'badge-blue'}`}>
                            {n.priority}
                          </span>
                          <span className="badge badge-blue">
                            {n.type === 'bus_route'
                              ? 'Bus Route'
                              : n.type === 'lost_found'
                                ? 'Lost & Found'
                                : n.type === 'bus_request'
                                  ? 'Bus Request'
                                  : n.type === 'route_pdf'
                                  ? 'Route PDF'
                                  : n.type === 'safety_measure'
                                    ? 'Safety'
                                    : 'Broadcast'}
                          </span>
                          {n.hasImage && <span className="badge badge-green">Image</span>}
                          {n.hasPdf && <span className="badge badge-green">PDF</span>}
                        </div>
                        <div className="feed-title">{n.title}</div>
                      </div>
                      <span className="feed-time">{formatTimestamp(n.createdAt)}</span>
                    </div>

                    <div className="feed-body">{n.body}</div>

                    <div className="feed-media-row">
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        Delivered to mobile Alerts tab
                      </span>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(n.id)}>
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card composer-card">
            <div className="card-title" style={{ marginBottom: 16 }}>Send Quick Broadcast</div>
            <form onSubmit={handleSend} className="form-stack">
              <div className="form-field">
                <label className="form-label">Alert Title</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Bus 42 Delayed 10 mins"
                />
              </div>

              <div className="form-field">
                <label className="form-label">Priority</label>
                <select className="form-select" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="Normal">Normal</option>
                  <option value="Important">Important</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>

              <div className="form-field">
                <label className="form-label">Message</label>
                <textarea
                  required
                  className="form-textarea"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write update for students and drivers..."
                />
              </div>

              {feedback && (
                <div className={`feedback-banner ${feedback.type}`}>{feedback.text}</div>
              )}

              <button
                type="submit"
                disabled={isSending}
                className="btn btn-primary"
                style={{ padding: '12px 16px', fontWeight: 600 }}
              >
                {isSending ? 'Sending...' : 'Send Notification'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
