import { useRef, useState } from 'react';
import { formatBytes } from '../utils/mediaHelpers';

export default function FileUploadField({
  label,
  hint,
  accept,
  mode,
  onModeChange,
  urlValue,
  onUrlChange,
  urlPlaceholder,
  fileInfo,
  previewUrl,
  onFileSelect,
  onClearFile,
  icon = '📎',
  dropTitle = 'Click or drop file here',
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) onFileSelect(file);
  };

  return (
    <div className="form-field">
      <div className="form-label">
        <span>{label}</span>
        <div className="segmented-control" role="tablist">
          <button
            type="button"
            className={`segmented-btn ${mode === 'upload' ? 'active' : ''}`}
            onClick={() => onModeChange('upload')}
          >
            Upload File
          </button>
          <button
            type="button"
            className={`segmented-btn ${mode === 'url' ? 'active' : ''}`}
            onClick={() => onModeChange('url')}
          >
            Paste Link
          </button>
        </div>
      </div>

      {mode === 'upload' ? (
        fileInfo ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Preview"
                style={{
                  width: '100%',
                  maxHeight: 150,
                  objectFit: 'cover',
                  borderRadius: 10,
                  border: '1px solid var(--border-light)',
                }}
              />
            )}
            <div className="file-chip">
              <span style={{ fontSize: 18 }}>{icon}</span>
              <div className="file-chip-meta">
                <div className="file-chip-name">{fileInfo.name}</div>
                {fileInfo.size > 0 && (
                  <div className="file-chip-size">{formatBytes(fileInfo.size)}</div>
                )}
              </div>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  if (inputRef.current) inputRef.current.value = '';
                  onClearFile();
                }}
              >
                Remove
              </button>
            </div>
          </div>
        ) : (
          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
          >
            <input
              ref={inputRef}
              type="file"
              accept={accept}
              className="dropzone-input"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onFileSelect(file);
              }}
            />
            <div className="dropzone-icon">{icon}</div>
            <div className="dropzone-title">{dropTitle}</div>
            {hint && <div className="dropzone-sub">{hint}</div>}
          </div>
        )
      ) : (
        <input
          type="url"
          className="form-input"
          value={urlValue}
          onChange={(e) => onUrlChange(e.target.value)}
          placeholder={urlPlaceholder}
        />
      )}
    </div>
  );
}
