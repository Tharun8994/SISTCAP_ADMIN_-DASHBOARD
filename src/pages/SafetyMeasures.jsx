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
import {
  readPdfFile,
  compressImageFile,
  openPdfDocument,
  formatBytes,
} from '../utils/mediaHelpers';

const inputStyle = {
  width: '100%',
  padding: '10px 14px',
  borderRadius: 10,
  border: '1px solid var(--border-color)',
  fontSize: 14,
  fontFamily: 'inherit',
  background: '#fff',
};

const PRIORITY_BADGES = {
  Normal: 'badge-blue',
  Important: 'badge-orange',
  Urgent: 'badge-red',
};

export default function SafetyMeasures() {
  const [items, setItems] = useState([]);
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

  const handleImageChange = async (e) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setImageData(compressed);
    } catch (err) {
      setImageData(null);
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handlePdfChange = async (e) => {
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

    const uid = auth.currentUser?.uid;
    if (!uid) return;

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
        createdBy: uid,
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
          createdBy: uid,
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

  return (
    <>
      <Header title="Safety Measures & Instructions" subtitle="Send safety rules, posters & PDF instructions to users">
        <span className="badge badge-green">{items.length} Active</span>
      </Header>

      <div className="page-container fade-in">
        <div className="content-grid">
          <div className="card">
            <div className="card-title">Published Safety Guidelines</div>
            {items.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">🛡️</div>
                <div className="empty-title">No Safety Measures Yet</div>
                <div className="empty-desc">
                  Add safety instructions, images, or PDFs on the right to notify students and drivers.
                </div>
              </div>
            ) : (
              <div className="zone-list">
                {items.map((item) => {
                  const thumbSrc = item.imageBase64
                    ? `data:image/jpeg;base64,${item.imageBase64}`
                    : item.imageUrl;
                  const hasPdf = Boolean(item.pdfUrl || item.pdfBase64);

                  return (
                    <div key={item.id} className="zone-item" style={{ alignItems: 'flex-start', gap: 14 }}>
                      {thumbSrc && (
                        <img
                          src={thumbSrc}
                          alt={item.title}
                          style={{ width: 68, height: 68, objectFit: 'cover', borderRadius: 10, flexShrink: 0 }}
                        />
                      )}
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                          <span className={`badge ${PRIORITY_BADGES[item.priority] || 'badge-blue'}`}>
                            {item.priority}
                          </span>
                          <span className="badge badge-blue">{item.category}</span>
                        </div>
                        <div className="zone-name" style={{ marginBottom: 4 }}>{item.title}</div>
                        <div className="zone-meta" style={{ whiteSpace: 'pre-line', color: 'var(--text-primary)' }}>
                          {item.instructions}
                        </div>
                      </div>
                      <div className="zone-actions" style={{ flexDirection: 'column' }}>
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
                  );
                })}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">Send Safety Measure / Instruction</div>
            <form onSubmit={handlePublish} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Rainy Day Boarding Guidelines"
                  style={inputStyle}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                    Category
                  </label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)} style={inputStyle}>
                    <option value="General">General</option>
                    <option value="Boarding">Boarding</option>
                    <option value="Emergency">Emergency</option>
                    <option value="Rules">Rules</option>
                  </select>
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
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Instructions
                </label>
                <textarea
                  rows={4}
                  required
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Enter safety steps or instructions for students and drivers..."
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </div>

              {/* Image attachment */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>Safety Image (Optional)</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${imageMode === 'upload' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setImageMode('upload')}
                    >
                      Upload
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${imageMode === 'url' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setImageMode('url')}
                    >
                      URL
                    </button>
                  </div>
                </div>
                {imageMode === 'upload' ? (
                  <div style={{ border: '1px dashed var(--border-color)', borderRadius: 10, padding: 10, background: 'var(--bg-system)' }}>
                    <input type="file" accept="image/*" onChange={handleImageChange} />
                    {imageData?.previewUrl && (
                      <img
                        src={imageData.previewUrl}
                        alt="Preview"
                        style={{ width: '100%', maxHeight: 140, objectFit: 'cover', borderRadius: 8, marginTop: 8 }}
                      />
                    )}
                  </div>
                ) : (
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... image link"
                    style={inputStyle}
                  />
                )}
              </div>

              {/* PDF attachment */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>Instruction PDF (Optional)</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${pdfMode === 'upload' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setPdfMode('upload')}
                    >
                      Upload
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${pdfMode === 'url' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setPdfMode('url')}
                    >
                      URL
                    </button>
                  </div>
                </div>
                {pdfMode === 'upload' ? (
                  <div style={{ border: '1px dashed var(--border-color)', borderRadius: 10, padding: 10, background: 'var(--bg-system)' }}>
                    <input type="file" accept="application/pdf,.pdf" onChange={handlePdfChange} />
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                      {pdfData ? `${pdfData.fileName} (${formatBytes(pdfData.fileSize)})` : 'Up to 650 KB PDF'}
                    </div>
                  </div>
                ) : (
                  <input
                    type="url"
                    value={pdfUrl}
                    onChange={(e) => setPdfUrl(e.target.value)}
                    placeholder="https://... PDF link"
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
                Send notification to all users immediately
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
                {isPublishing ? 'Publishing...' : 'Publish Safety Measure'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
