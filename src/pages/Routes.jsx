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
import { db } from '../firebase';
import Header from '../components/Header';
import FileUploadField from '../components/FileUploadField';
import {
  readPdfFile,
  openPdfDocument,
  formatBytes,
  formatTimestamp,
} from '../utils/mediaHelpers';

export default function RoutesPage() {
  const [routes, setRoutes] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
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

  const handleFileSelect = async (file) => {
    setFeedback(null);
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
      setFeedback({ type: 'error', text: 'Please attach a PDF file or paste a PDF link.' });
      return;
    }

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
        createdBy: 'admin',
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
          createdBy: 'admin',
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
          ? 'Route PDF published and users notified!'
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

  const filteredRoutes = routes.filter((r) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (r.routeNumber || '').toLowerCase().includes(q) ||
      (r.title || '').toLowerCase().includes(q) ||
      (r.description || '').toLowerCase().includes(q)
    );
  });

  return (
    <>
      <Header title="Bus Route PDFs" subtitle="Upload route maps and timings directly to the Navigator tab">
        <span className="badge badge-blue">{routes.length} Route{routes.length !== 1 ? 's' : ''}</span>
      </Header>

      <div className="page-container fade-in">
        <div className="publish-grid">
          {/* Published Route PDFs */}
          <div className="card">
            <div className="feed-toolbar">
              <div className="card-title" style={{ marginBottom: 0 }}>Published Route PDFs</div>
              <input
                type="search"
                className="form-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search route or stop..."
                style={{ width: 220, padding: '7px 12px' }}
              />
            </div>

            {filteredRoutes.length === 0 ? (
              <div className="empty-state" style={{ padding: '44px 20px' }}>
                <div className="empty-icon">📄</div>
                <div className="empty-title">
                  {routes.length === 0 ? 'No Route PDFs Published' : 'No matching routes'}
                </div>
                <div className="empty-desc">
                  {routes.length === 0
                    ? 'Use the publisher panel on the right to upload a PDF or share a route link.'
                    : 'Try a different route number or stop keyword.'}
                </div>
              </div>
            ) : (
              <div className="feed-list">
                {filteredRoutes.map((r) => (
                  <div key={r.id} className="feed-card">
                    <div className="feed-card-top">
                      <div>
                        <div className="feed-badges">
                          <span className="badge badge-blue">{r.routeNumber}</span>
                          <span className="badge badge-green">PDF Ready</span>
                        </div>
                        <div className="feed-title">{r.title}</div>
                      </div>
                      <span className="feed-time">{formatTimestamp(r.createdAt)}</span>
                    </div>

                    {r.description && <div className="feed-body">{r.description}</div>}

                    <div className="feed-media-row">
                      <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        📎 {r.fileName || 'route.pdf'}
                        {r.fileSize > 0 ? ` · ${formatBytes(r.fileSize)}` : ''}
                      </span>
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
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Publish Form */}
          <div className="card composer-card">
            <div className="card-title" style={{ marginBottom: 16 }}>Publish Route PDF</div>
            <form onSubmit={handlePublish} className="form-stack">
              <div className="form-field">
                <label className="form-label">Route Number / Code</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={routeNumber}
                  onChange={(e) => setRouteNumber(e.target.value)}
                  placeholder="e.g. Route 42"
                />
              </div>

              <div className="form-field">
                <label className="form-label">Route Title</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Tambaram → Sathyabama Campus"
                />
              </div>

              <div className="form-field">
                <label className="form-label">
                  <span>Stops & Timings</span>
                  <span className="form-label-hint">Optional</span>
                </label>
                <textarea
                  className="form-textarea"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Morning departure, boarding points, bay number..."
                />
              </div>

              <FileUploadField
                label="Route Document"
                hint="PDF up to 650 KB (use Paste Link for larger files)"
                accept="application/pdf,.pdf"
                mode={pdfMode}
                onModeChange={setPdfMode}
                urlValue={pdfUrl}
                onUrlChange={setPdfUrl}
                urlPlaceholder="https://drive.google.com/... or PDF link"
                fileInfo={pdfData ? { name: pdfData.fileName, size: pdfData.fileSize } : null}
                onFileSelect={handleFileSelect}
                onClearFile={() => setPdfData(null)}
                icon="📄"
                dropTitle="Click or drop route PDF here"
              />

              <div
                className="toggle-row"
                onClick={() => setSendNotification((v) => !v)}
                role="switch"
                aria-checked={sendNotification}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSendNotification((v) => !v);
                  }
                }}
              >
                <span className="toggle-text">Notify all users in Alerts tab</span>
                <div className={`ios-switch ${sendNotification ? 'on' : ''}`}>
                  <div className="ios-switch-knob" />
                </div>
              </div>

              {feedback && (
                <div className={`feedback-banner ${feedback.type}`}>{feedback.text}</div>
              )}

              <button
                type="submit"
                disabled={isPublishing}
                className="btn btn-primary"
                style={{ padding: '12px 16px', fontWeight: 600 }}
              >
                {isPublishing ? 'Publishing...' : 'Publish Route PDF'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
