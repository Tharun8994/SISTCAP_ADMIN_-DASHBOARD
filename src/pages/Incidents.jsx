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

const STATUS_OPTIONS = ['Pending', 'In Review', 'Resolved', 'Closed'];

function statusBadgeClass(status) {
  if (status === 'Resolved') return 'badge-green';
  if (status === 'In Review') return 'badge-blue';
  if (status === 'Closed') return 'badge-purple';
  return 'badge-orange';
}

function getReportImages(report) {
  if (Array.isArray(report?.imagesBase64) && report.imagesBase64.length > 0) {
    return report.imagesBase64.filter((item) => typeof item === 'string' && item.trim().length > 0);
  }
  if (typeof report?.imageBase64 === 'string' && report.imageBase64.trim().length > 0) {
    return [report.imageBase64.trim()];
  }
  return [];
}

export default function Incidents() {
  const [reports, setReports] = useState([]);
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  const [replyText, setReplyText] = useState('');
  const [statusValue, setStatusValue] = useState('In Review');
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [previewSrc, setPreviewSrc] = useState(null);

  useEffect(() => {
    const q = query(collection(db, 'incident_reports'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setReports(items);
        setSelectedId((prev) => {
          if (prev && items.some((i) => i.id === prev)) return prev;
          if (items.length > 0) {
            setReplyText(items[0].adminReply || '');
            setStatusValue(items[0].status || 'Pending');
            return items[0].id;
          }
          return null;
        });
      },
      (err) => setFeedback({ type: 'error', text: err.message })
    );
    return () => unsub();
  }, []);

  const selected = reports.find((r) => r.id === selectedId) || null;

  const selectReport = (report) => {
    setSelectedId(report.id);
    setReplyText(report.adminReply || '');
    setStatusValue(report.status || 'Pending');
    setFeedback(null);
  };

  const filteredReports = reports.filter((r) => {
    if (typeFilter !== 'All' && r.type !== typeFilter) return false;
    if (statusFilter !== 'All' && r.status !== statusFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return [r.title, r.description, r.reporterName, r.reporterRegNo, r.busNumber, r.category]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });

  const pendingCount = reports.filter((r) => r.status === 'Pending' || r.status === 'In Review').length;

  const handleSaveReply = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setFeedback(null);
    setIsSaving(true);

    const trimmedReply = replyText.trim();
    try {
      await updateDoc(doc(db, 'incident_reports', selected.id), {
        status: statusValue,
        adminReply: trimmedReply,
        repliedBy: trimmedReply ? 'Admin' : selected.repliedBy || '',
        repliedAt: trimmedReply ? serverTimestamp() : selected.repliedAt || null,
        updatedAt: serverTimestamp(),
      });
      setFeedback({ type: 'success', text: 'Status & reply saved and synced to student app!' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this incident report / suggestion?')) return;
    try {
      await deleteDoc(doc(db, 'incident_reports', id));
      if (selectedId === id) setSelectedId(null);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const selectedImages = selected ? getReportImages(selected) : [];

  return (
    <>
      <Header
        title="Incidents & Feedback"
        subtitle="Review student complaints, bus issues, compressed Base64 images & reply live"
      >
        <span className="badge badge-orange">{pendingCount} Open</span>
        <span className="badge badge-blue">{reports.length} Total</span>
      </Header>

      <div className="page-container fade-in">
        <div className="publish-grid">
          {/* Left: Cloud-Synced List */}
          <div className="card">
            <div className="feed-toolbar">
              <div className="filter-pills">
                {['All', 'Incident', 'Suggestion'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`filter-pill ${typeFilter === t ? 'active' : ''}`}
                    onClick={() => setTypeFilter(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <input
                type="search"
                className="form-input"
                style={{ width: 220, padding: '7px 12px' }}
                placeholder="Search student, bus, issue..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="filter-pills" style={{ marginBottom: 16 }}>
              {['All', ...STATUS_OPTIONS].map((s) => (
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

            {filteredReports.length === 0 ? (
              <div className="empty-state" style={{ padding: '48px 20px' }}>
                <div className="empty-icon">💬</div>
                <div className="empty-title">No Reports Found</div>
                <div className="empty-desc">
                  Student complaints, incident photos, and suggestions from the mobile Settings tab appear here instantly.
                </div>
              </div>
            ) : (
              <div className="feed-list">
                {filteredReports.map((report) => {
                  const imgs = getReportImages(report);
                  const isActive = selected?.id === report.id;
                  return (
                    <div
                      key={report.id}
                      className="feed-card"
                      onClick={() => selectReport(report)}
                      style={{
                        cursor: 'pointer',
                        borderColor: isActive ? 'var(--system-blue)' : undefined,
                        boxShadow: isActive ? '0 0 0 2px rgba(0,122,255,0.16)' : undefined,
                      }}
                    >
                      <div className="feed-card-top">
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div className="feed-badges">
                            <span className={`badge ${statusBadgeClass(report.status)}`}>
                              {report.status || 'Pending'}
                            </span>
                            <span className={`badge ${report.type === 'Suggestion' ? 'badge-blue' : 'badge-red'}`}>
                              {report.type || 'Incident'}
                            </span>
                            {report.category && (
                              <span className="badge" style={{ background: '#f2f2f7', color: '#3a3a3c' }}>
                                {report.category}
                              </span>
                            )}
                            {report.busNumber && (
                              <span className="badge badge-blue">🚌 {report.busNumber}</span>
                            )}
                          </div>
                          <div className="feed-title">{report.title}</div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                            By <strong>{report.reporterName || 'Student'}</strong>
                            {report.reporterRegNo ? ` · ${report.reporterRegNo}` : ''}
                            {report.reporterDepartment ? ` · ${report.reporterDepartment}` : ''}
                          </div>
                          <div className="feed-body" style={{ marginTop: 8 }}>
                            {String(report.description || '').slice(0, 180)}
                            {String(report.description || '').length > 180 ? '...' : ''}
                          </div>
                        </div>
                        <span className="feed-time">{formatTimestamp(report.createdAt)}</span>
                      </div>

                      {(imgs.length > 0 || report.adminReply) && (
                        <div className="feed-media-row">
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                            {imgs.length > 0 && (
                              <span className="badge badge-blue">🖼️ {imgs.length} Photo{imgs.length > 1 ? 's' : ''}</span>
                            )}
                            {report.adminReply && (
                              <span className="badge badge-green">✉️ Replied</span>
                            )}
                          </div>
                          <span style={{ fontSize: 12, color: 'var(--system-blue)', fontWeight: 600 }}>
                            Inspect & Reply →
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Inspect & Reply Panel */}
          <div className="card composer-card">
            {!selected ? (
              <div className="empty-state" style={{ padding: '44px 16px' }}>
                <div className="empty-icon">🚨</div>
                <div className="empty-title">Select a Report</div>
                <div className="empty-desc">
                  Click any incident or suggestion on the left to inspect attached photos and send a reply.
                </div>
              </div>
            ) : (
              <div className="form-stack">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div>
                    <div className="feed-badges">
                      <span className={`badge ${statusBadgeClass(selected.status)}`}>{selected.status}</span>
                      <span className={`badge ${selected.type === 'Suggestion' ? 'badge-blue' : 'badge-red'}`}>
                        {selected.type}
                      </span>
                    </div>
                    <h2 style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.3 }}>{selected.title}</h2>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger"
                    style={{ padding: '6px 10px', fontSize: 12 }}
                    onClick={() => handleDelete(selected.id)}
                  >
                    Delete
                  </button>
                </div>

                {/* Reporter Profile Snapshot */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: 12,
                    borderRadius: 12,
                    background: '#f5f5f7',
                  }}
                >
                  {selected.reporterPhoto ? (
                    <img
                      src={selected.reporterPhoto}
                      alt={selected.reporterName}
                      style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: '50%',
                        background: '#e5e5ea',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                      }}
                    >
                      {(selected.reporterName || 'S').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>{selected.reporterName || 'Campus User'}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {[selected.reporterRole?.toUpperCase(), selected.reporterRegNo, selected.reporterDepartment]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: 13.5, lineHeight: 1.55, color: '#2c2c2e', whiteSpace: 'pre-line' }}>
                  {selected.description}
                </div>

                {selectedImages.length > 0 && (
                  <div>
                    <div className="form-label" style={{ marginBottom: 8 }}>
                      Attached Evidence ({selectedImages.length})
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8 }}>
                      {selectedImages.map((b64, idx) => {
                        const dataUri = `data:image/jpeg;base64,${b64}`;
                        return (
                          <img
                            key={idx}
                            src={dataUri}
                            alt={`Attachment ${idx + 1}`}
                            onClick={() => setPreviewSrc(dataUri)}
                            style={{
                              width: '100%',
                              height: 110,
                              objectFit: 'cover',
                              borderRadius: 10,
                              cursor: 'pointer',
                              border: '1px solid var(--border-light)',
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                <form className="form-stack" onSubmit={handleSaveReply}>
                  <div className="form-field">
                    <label className="form-label">Update Status</label>
                    <select
                      className="form-select"
                      value={statusValue}
                      onChange={(e) => setStatusValue(e.target.value)}
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label className="form-label">
                      Reply to Student
                      <span className="form-label-hint">Visible live in Student Settings</span>
                    </label>
                    <textarea
                      className="form-textarea"
                      rows={4}
                      placeholder="Write your response or action taken..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                    />
                  </div>

                  {feedback && <div className={`feedback-banner ${feedback.type}`}>{feedback.text}</div>}

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={isSaving}
                    style={{ width: '100%', justifyContent: 'center', padding: '12px 16px' }}
                  >
                    {isSaving ? 'Saving Reply...' : 'Send Reply & Update Status'}
                  </button>
                </form>
              </div>
            )}
          </div>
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
            style={{ maxWidth: '92vw', maxHeight: '88vh', borderRadius: 14, boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }}
          />
        </div>
      )}
    </>
  );
}
