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
  compressImageFile,
  openPdfDocument,
  formatBytes,
  formatTimestamp,
} from '../utils/mediaHelpers';

const PRIORITY_BADGES = {
  Normal: 'badge-blue',
  Important: 'badge-orange',
  Urgent: 'badge-red',
};

const CATEGORIES = ['All', 'General', 'Boarding', 'Emergency', 'Rules'];

export default function SafetyMeasures() {
  const [items, setItems] = useState([]);
  const [activeFilter, setActiveFilter] = useState('All');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('General');
  const [priority, setPriority] = useState('Important');
  const [instructions, setInstructions] = useState('');
  const [imageMode, setImageMode] = useState('upload');
  const [imageUrl, setImageUrl] = useState('');
  const [imageData, setImageData] = useState(null);
  const [pdfMode, setPdfMode] = useState('upload');
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfData, setPdfData] = useState(null);
  const [sendNotification, setSendNotification] = useState(true);
  const [isPublishing, setIsPublishing] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const q = query(collection(db, 'safety_measures'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => setFeedback({ type: 'error', text: err.message })
    );
    return () => unsub();
  }, []);

  const handleImageSelect = async (file) => {
    setFeedback(null);
    try {
      const compressed = await compressImageFile(file);
      setImageData({ ...compressed, name: file.name });
    } catch (err) {
      setImageData(null);
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handlePdfSelect = async (file) => {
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

    const finalImageUrl = imageMode === 'url' ? imageUrl.trim() : '';
    const finalImageBase64 = imageMode === 'upload' && imageData?.base64 ? imageData.base64 : '';
    const finalPdfUrl = pdfMode === 'url' ? pdfUrl.trim() : '';
    const finalPdfBase64 = pdfMode === 'upload' && pdfData?.base64 ? pdfData.base64 : '';

    setIsPublishing(true);
    try {
      const batch = writeBatch(db);
      const safetyRef = doc(collection(db, 'safety_measures'));

      batch.set(safetyRef, {
        title: title.trim(),
        category,
        priority,
        instructions: instructions.trim(),
        imageUrl: finalImageUrl,
        imageBase64: finalImageBase64,
        pdfUrl: finalPdfUrl,
        pdfBase64: finalPdfBase64,
        fileName: pdfData?.fileName || (finalPdfUrl ? 'safety-instructions.pdf' : ''),
        fileSize: pdfData?.fileSize || 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: 'admin',
      });

      const hasImage = Boolean(finalImageUrl || finalImageBase64);
      const hasPdf = Boolean(finalPdfUrl || finalPdfBase64);

      if (sendNotification) {
        const notifRef = doc(collection(db, 'user_notifications'));
        const snippet = instructions.trim().slice(0, 140);
        batch.set(notifRef, {
          title: `Safety Notice (${category}): ${title.trim()}`,
          body: instructions.trim().length > 140 ? `${snippet}...` : snippet,
          type: 'safety_measure',
          priority,
          refCollection: 'safety_measures',
          refId: safetyRef.id,
          hasImage,
          hasPdf,
          createdAt: serverTimestamp(),
          createdBy: 'admin',
        });
      }

      await batch.commit();
      setTitle('');
      setInstructions('');
      setImageUrl('');
      setImageData(null);
      setPdfUrl('');
      setPdfData(null);
      setFeedback({
        type: 'success',
        text: sendNotification
          ? 'Safety instructions published and users notified!'
          : 'Safety instructions published!',
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setIsPublishing(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this safety instruction?')) return;
    try {
      await deleteDoc(doc(db, 'safety_measures', id));
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const filteredItems = items.filter(
    (item) => activeFilter === 'All' || item.category === activeFilter
  );

  return (
    <>
      <Header title="Safety Measures & Instructions" subtitle="Publish safety rules, posters & instruction PDFs to users">
        <span className="badge badge-green">{items.length} Active</span>
      </Header>

      <div className="page-container fade-in">
        <div className="publish-grid">
          {/* Published Feed */}
          <div className="card">
            <div className="feed-toolbar">
              <div className="card-title" style={{ marginBottom: 0 }}>Published Safety Guidelines</div>
              <div className="filter-pills">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`filter-pill ${activeFilter === cat ? 'active' : ''}`}
                    onClick={() => setActiveFilter(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="empty-state" style={{ padding: '44px 20px' }}>
                <div className="empty-icon">🛡️</div>
                <div className="empty-title">
                  {items.length === 0 ? 'No Safety Measures Published' : `No ${activeFilter} guidelines`}
                </div>
                <div className="empty-desc">
                  Add instructions, a poster image, or a PDF on the right to notify students and drivers.
                </div>
              </div>
            ) : (
              <div className="feed-list">
                {filteredItems.map((item) => {
                  const imgSrc = item.imageBase64
                    ? `data:image/jpeg;base64,${item.imageBase64}`
                    : item.imageUrl;
                  const hasPdf = Boolean(item.pdfUrl || item.pdfBase64);

                  return (
                    <div key={item.id} className="feed-card">
                      <div className="feed-card-top">
                        <div>
                          <div className="feed-badges">
                            <span className={`badge ${PRIORITY_BADGES[item.priority] || 'badge-blue'}`}>
                              {item.priority}
                            </span>
                            <span className="badge badge-blue">{item.category}</span>
                          </div>
                          <div className="feed-title">{item.title}</div>
                        </div>
                        <span className="feed-time">{formatTimestamp(item.createdAt)}</span>
                      </div>

                      <div className="feed-body">{item.instructions}</div>

                      {imgSrc && <img src={imgSrc} alt={item.title} className="feed-image" />}

                      <div className="feed-media-row">
                        <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                          {hasPdf
                            ? `📎 ${item.fileName || 'safety.pdf'}${item.fileSize > 0 ? ` · ${formatBytes(item.fileSize)}` : ''}`
                            : 'Text & visual notice'}
                        </span>
                        <div className="zone-actions">
                          {hasPdf && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openPdfDocument(item)}
                            >
                              Open PDF
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDelete(item.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Composer Card */}
          <div className="card composer-card">
            <div className="card-title" style={{ marginBottom: 16 }}>Send Safety Measure</div>
            <form onSubmit={handlePublish} className="form-stack">
              <div className="form-field">
                <label className="form-label">Title</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Rainy Day Boarding Guidelines"
                />
              </div>

              <div className="form-row-2">
                <div className="form-field">
                  <label className="form-label">Category</label>
                  <select className="form-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="General">General</option>
                    <option value="Boarding">Boarding</option>
                    <option value="Emergency">Emergency</option>
                    <option value="Rules">Rules</option>
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label">Priority</label>
                  <select className="form-select" value={priority} onChange={(e) => setPriority(e.target.value)}>
                    <option value="Normal">Normal</option>
                    <option value="Important">Important</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div className="form-field">
                <label className="form-label">Instructions</label>
                <textarea
                  required
                  className="form-textarea"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Enter safety steps or rules for students and drivers..."
                />
              </div>

              <FileUploadField
                label="Safety Image (Optional)"
                hint="PNG, JPG, WebP · Auto-compressed for fast loading"
                accept="image/*"
                mode={imageMode}
                onModeChange={setImageMode}
                urlValue={imageUrl}
                onUrlChange={setImageUrl}
                urlPlaceholder="https://... image link"
                fileInfo={imageData ? { name: imageData.name || 'Compressed image', size: 0 } : null}
                previewUrl={imageData?.previewUrl}
                onFileSelect={handleImageSelect}
                onClearFile={() => setImageData(null)}
                icon="🖼️"
                dropTitle="Click or drop safety image here"
              />

              <FileUploadField
                label="Instruction PDF (Optional)"
                hint="PDF up to 650 KB (use Paste Link for larger files)"
                accept="application/pdf,.pdf"
                mode={pdfMode}
                onModeChange={setPdfMode}
                urlValue={pdfUrl}
                onUrlChange={setPdfUrl}
                urlPlaceholder="https://... PDF link"
                fileInfo={pdfData ? { name: pdfData.fileName, size: pdfData.fileSize } : null}
                onFileSelect={handlePdfSelect}
                onClearFile={() => setPdfData(null)}
                icon="📄"
                dropTitle="Click or drop instruction PDF here"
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
                <span className="toggle-text">Notify all users immediately</span>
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
                {isPublishing ? 'Publishing...' : 'Publish Safety Measure'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
