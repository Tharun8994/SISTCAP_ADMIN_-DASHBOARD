import { useState, useEffect } from 'react';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  doc,
  writeBatch,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import Header from '../components/Header';
import { readPdfFile, openPdfDocument, formatBytes } from '../utils/mediaHelpers';

const inputStyle = {
  width: '100%',
  padding: '10px 14px',
  borderRadius: 10,
  border: '1px solid var(--border-color)',
  fontSize: 14,
  fontFamily: 'inherit',
  background: '#fff',
};

export default function RoutesPage() {
  const [routes, setRoutes] = useState([]);
  const [routeNumber, setRouteNumber] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pdfMode, setPdfMode] = useState('upload');
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfData, setPdfData] = useState(null);
  const [sendNotification, setSendNotification] = useState(true);
  const [isPublishing, setIsPublishing] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const q = query(collection(db, 'route_pdfs'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => setRoutes(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => setFeedback({ type: 'error', text: err.message })
    );
    return () => unsub();
  }, []);

  const handleFileChange = async (e) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readPdfFile(file);
      setPdfData(parsed);
    } catch (err) {
      setPdfData(null);
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const hasUpload = pdfMode === 'upload' && pdfData?.base64;
    const hasUrl = pdfMode === 'url' && pdfUrl.trim().length > 0;
    if (!hasUpload && !hasUrl) {
      setFeedback({ type: 'error', text: 'Please attach a PDF file or provide a PDF URL.' });
      return;
    }

    const uid = auth.currentUser?.uid;
    if (!uid) return;

    setIsPublishing(true);
    try {
      const batch = writeBatch(db);
      const routeRef = doc(collection(db, 'route_pdfs'));

      batch.set(routeRef, {
        routeNumber: routeNumber.trim(),
        title: title.trim(),
        description: description.trim(),
        pdfUrl: hasUrl ? pdfUrl.trim() : '',
        pdfBase64: hasUpload ? pdfData.base64 : '',
        fileName: hasUpload ? pdfData.fileName : `${routeNumber.trim() || 'route'}.pdf`,
        fileSize: hasUpload ? pdfData.fileSize : 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: uid,
      });

      if (sendNotification) {
        const notifRef = doc(collection(db, 'user_notifications'));
        batch.set(notifRef, {
          title: `New Bus Route PDF: ${routeNumber.trim()}`,
          body: `${title.trim()}${description.trim() ? ` — ${description.trim()}` : ''}`,
          type: 'route_pdf',
          priority: 'Important',
          refCollection: 'route_pdfs',
          refId: routeRef.id,
          hasImage: false,
          hasPdf: true,
          createdAt: serverTimestamp(),
          createdBy: uid,
        });
      }

      await batch.commit();
      setRouteNumber('');
      setTitle('');
      setDescription('');
      setPdfUrl('');
      setPdfData(null);
      setFeedback({
        type: 'success',
        text: sendNotification
          ? 'Route PDF published and notification sent to users!'
          : 'Route PDF published!',
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setIsPublishing(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this bus route PDF?')) return;
    try {
      await deleteDoc(doc(db, 'route_pdfs', id));
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  return (
    <>
      <Header title="Bus Route PDFs" subtitle="Upload and publish route schedules to students & drivers">
        <span className="badge badge-blue">{routes.length} Route{routes.length !== 1 ? 's' : ''}</span>
      </Header>

      <div className="page-container fade-in">
        <div className="content-grid">
          <div className="card">
            <div className="card-title">Published Route PDFs</div>
            {routes.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📄</div>
                <div className="empty-title">No Route PDFs Yet</div>
                <div className="empty-desc">
                  Upload a bus route PDF on the right to make it available in the mobile app.
                </div>
              </div>
            ) : (
              <div className="zone-list">
                {routes.map((r) => (
                  <div key={r.id} className="zone-item" style={{ alignItems: 'flex-start', gap: 12 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <span className="badge badge-blue">{r.routeNumber}</span>
                        <span className="zone-name">{r.title}</span>
                      </div>
                      {r.description && (
                        <div className="zone-meta" style={{ marginBottom: 6 }}>{r.description}</div>
                      )}
                      <div className="zone-meta">
                        📎 {r.fileName || 'route.pdf'}
                        {r.fileSize > 0 ? ` (${formatBytes(r.fileSize)})` : ''}
                      </div>
                    </div>
                    <div className="zone-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openPdfDocument(r)}
                      >
                        Open PDF
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(r.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">Publish Route PDF</div>
            <form onSubmit={handlePublish} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Route Number / Code
                </label>
                <input
                  type="text"
                  required
                  value={routeNumber}
                  onChange={(e) => setRouteNumber(e.target.value)}
                  placeholder="e.g. Route 42 / R-12"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Route Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Tambaram → Sathyabama Campus"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Stops / Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Key stops, morning departure time, updated halts..."
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${pdfMode === 'upload' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setPdfMode('upload')}
                  >
                    Upload PDF File
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${pdfMode === 'url' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setPdfMode('url')}
                  >
                    Paste PDF Link
                  </button>
                </div>

                {pdfMode === 'upload' ? (
                  <div style={{
                    border: '1px dashed var(--border-color)',
                    borderRadius: 10,
                    padding: 12,
                    background: 'var(--bg-system)',
                  }}>
                    <input type="file" accept="application/pdf,.pdf" onChange={handleFileChange} />
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                      {pdfData
                        ? `Ready: ${pdfData.fileName} (${formatBytes(pdfData.fileSize)})`
                        : 'Direct upload up to 650 KB (use Paste Link for larger PDFs).'}
                    </div>
                  </div>
                ) : (
                  <input
                    type="url"
                    value={pdfUrl}
                    onChange={(e) => setPdfUrl(e.target.value)}
                    placeholder="https://drive.google.com/... or PDF URL"
                    style={inputStyle}
                  />
                )}
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={sendNotification}
                  onChange={(e) => setSendNotification(e.target.checked)}
                />
                Send push/in-app notification to all users
              </label>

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

              <button type="submit" disabled={isPublishing} className="btn btn-primary" style={{ padding: '12px 16px' }}>
                {isPublishing ? 'Publishing...' : 'Publish Route PDF'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
