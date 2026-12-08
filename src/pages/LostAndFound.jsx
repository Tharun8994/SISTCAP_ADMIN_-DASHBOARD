import { useState, useEffect } from 'react';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  doc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import Header from '../components/Header';
import { formatTimestamp } from '../utils/mediaHelpers';

export default function LostAndFound() {
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState(null);
  const [previewSrc, setPreviewSrc] = useState(null);

  useEffect(() => {
    const q = query(collection(db, 'lost_and_found'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => setErrorMsg(err.message)
    );
    return () => unsub();
  }, []);

  const filtered = items.filter((item) => {
    if (statusFilter !== 'All' && item.status !== statusFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return [item.title, item.note, item.busNumber, item.locationFound, item.uploaderName, item.uploaderRegNo]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });

  const activeCount = items.filter((i) => i.status === 'Available').length;

  const toggleStatus = async (item) => {
    const nextStatus = item.status === 'Available' ? 'Claimed' : 'Available';
    try {
      await updateDoc(doc(db, 'lost_and_found', item.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this Lost & Found item?')) return;
    try {
      await deleteDoc(doc(db, 'lost_and_found', id));
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  return (
    <>
      <Header
        title="Digital Lost & Found"
        subtitle="Student-uploaded Base64 item photos, pickup notes & uploader profiles"
      >
        <span className="badge badge-green">{activeCount} Available</span>
        <span className="badge badge-blue">{items.length} Total</span>
      </Header>

      <div className="page-container fade-in">
        {errorMsg && (
          <div className="feedback-banner error" style={{ marginBottom: 16 }}>
            {errorMsg}
          </div>
        )}

        <div className="card">
          <div className="feed-toolbar">
            <div className="filter-pills">
              {['All', 'Available', 'Claimed'].map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`filter-pill ${statusFilter === s ? 'active' : ''}`}
                  onClick={() => setStatusFilter(s)}
                >
                  {s}
                </button>
              ))}
            </div>
            <input
              type="search"
              className="form-input"
              style={{ width: 260, padding: '7px 12px' }}
              placeholder="Search item, note, finder, bus..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {filtered.length === 0 ? (
            <div className="empty-state" style={{ padding: '48px 20px' }}>
              <div className="empty-icon">📦</div>
              <div className="empty-title">No Lost & Found Items</div>
              <div className="empty-desc">
                Items posted from the Student App Settings → Digital Lost & Found screen appear here live.
              </div>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
                gap: 16,
              }}
            >
              {filtered.map((item) => {
                const imgSrc = item.imageBase64 ? `data:image/jpeg;base64,${item.imageBase64}` : '';
                const isAvailable = item.status === 'Available';
                return (
                  <div key={item.id} className="feed-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {imgSrc && (
                      <img
                        src={imgSrc}
                        alt={item.title}
                        onClick={() => setPreviewSrc(imgSrc)}
                        style={{
                          width: '100%',
                          height: 190,
                          objectFit: 'cover',
                          borderRadius: 10,
                          cursor: 'pointer',
                          border: '1px solid var(--border-light)',
                        }}
                      />
                    )}

                    <div className="feed-card-top">
                      <div className="feed-badges" style={{ marginBottom: 0 }}>
                        <span className={`badge ${isAvailable ? 'badge-green' : 'badge-orange'}`}>
                          {item.status || 'Available'}
                        </span>
                        {item.busNumber && <span className="badge badge-blue">🚌 {item.busNumber}</span>}
                        {item.locationFound && (
                          <span className="badge" style={{ background: '#f2f2f7', color: '#3a3a3c' }}>
                            📍 {item.locationFound}
                          </span>
                        )}
                      </div>
                      <span className="feed-time">{formatTimestamp(item.createdAt)}</span>
                    </div>

                    <div className="feed-title">{item.title}</div>
                    {item.note && (
                      <div
                        style={{
                          fontSize: 13,
                          lineHeight: 1.45,
                          background: '#f5f5f7',
                          padding: '10px 12px',
                          borderRadius: 10,
                          color: '#2c2c2e',
                        }}
                      >
                        {item.note}
                      </div>
                    )}

                    {/* Uploader profile snapshot */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        paddingTop: 8,
                        borderTop: '1px solid var(--border-light)',
                      }}
                    >
                      {item.uploaderPhoto ? (
                        <img
                          src={item.uploaderPhoto}
                          alt={item.uploaderName}
                          style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' }}
                        />
                      ) : (
                        <div
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: '50%',
                            background: '#ebebf0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: 13,
                          }}
                        >
                          {(item.uploaderName || 'U').slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 700 }}>{item.uploaderName || 'Campus User'}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          {[item.uploaderRegNo, item.uploaderDepartment, item.uploaderContact]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 4 }}>
                      <button
                        type="button"
                        className="btn"
                        style={{ flex: 1, justifyContent: 'center', background: '#f2f2f7' }}
                        onClick={() => toggleStatus(item)}
                      >
                        {isAvailable ? 'Mark Claimed' : 'Mark Available'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => handleDelete(item.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {previewSrc && (
        <div
          onClick={() => setPreviewSrc(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <img
            src={previewSrc}
            alt="Full preview"
            style={{ maxWidth: '92vw', maxHeight: '88vh', borderRadius: 14 }}
          />
        </div>
      )}
    </>
  );
}
