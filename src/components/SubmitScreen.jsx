import { useEffect, useRef, useState } from 'react';
import { SAMPLES } from '../data/samples.js';
import { useHeadingFocus } from '../hooks.js';

const MAX_IMAGE_SIZE = 3 * 1024 * 1024; // 3 MB
const MIN_TEXT_LENGTH = 10;

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('The image could not be read.'));
    reader.readAsDataURL(file);
  });
}

export default function SubmitScreen({
  initialTab = 'message',
  prefill = '',
  onAnalyse,
  onBack,
}) {
  const headingRef = useHeadingFocus();
  const [tab, setTab] = useState(initialTab);
  const [text, setText] = useState(prefill);
  const [image, setImage] = useState(null); // { file, url }
  const [imageError, setImageError] = useState('');
  const fileRef = useRef(null);

  // Release object URLs to avoid memory leaks.
  useEffect(() => {
    return () => {
      if (image?.url) URL.revokeObjectURL(image.url);
    };
  }, [image?.url]);

  function handleFile(file) {
    if (!file) return;
    const typeOk = ['image/jpeg', 'image/png'].includes(file.type);
    const extensionOk = /\.(jpe?g|png)$/i.test(file.name);
    if (!typeOk && !extensionOk) {
      setImageError('Please choose a JPG or PNG image.');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setImageError('This image is larger than 3 MB. Please choose a smaller image.');
      return;
    }
    setImageError('');
    setImage((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return { file, url: URL.createObjectURL(file) };
    });
  }

  function removeImage() {
    setImage((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setImageError('');
    if (fileRef.current) fileRef.current.value = '';
  }

  function loadSample(sample) {
    setTab('message');
    setText(sample.text);
  }

  async function handleAnalyseImage() {
    if (!image) return;
    try {
      const base64 = await readFileAsBase64(image.file);
      onAnalyse({
        image: { base64, mimeType: image.file.type || 'image/png' },
      });
    } catch {
      setImageError('The image could not be read. Please try another one.');
    }
  }

  const trimmed = text.trim();
  const textReady = trimmed.length >= MIN_TEXT_LENGTH;

  return (
    <main className="container">
      <button type="button" className="btn btn-ghost back-link" onClick={onBack}>
        ← Back to home
      </button>

      <section className="card">
        <h1 ref={headingRef} tabIndex={-1} className="screen-title">
          Check an investment offer
        </h1>
        <p className="muted">
          Paste the offer you received, or upload a picture of it. Our AI reads it and shows you a
          simple safety report.
        </p>

        <div className="tabs" role="tablist" aria-label="Choose how to share the offer">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'message'}
            className="tab"
            onClick={() => setTab('message')}
          >
            Paste a message
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'image'}
            className="tab"
            onClick={() => setTab('image')}
          >
            Upload a screenshot
          </button>
        </div>

        {tab === 'message' ? (
          <div role="tabpanel" className="tab-panel">
            <label htmlFor="offer-text" className="field-label">
              Investment message
            </label>
            <textarea
              id="offer-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Paste the investment message you received here..."
              rows={8}
            />
            <div className="row row-between">
              <span className="char-count" aria-live="polite">
                {text.length} characters
              </span>
              <button type="button" className="btn btn-ghost small" onClick={() => setText('')}>
                Clear
              </button>
            </div>
            {trimmed.length > 0 && !textReady && (
              <p className="hint" role="note">
                Please paste the full message (at least {MIN_TEXT_LENGTH} characters) so we can check
                it properly.
              </p>
            )}
            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={!textReady}
              onClick={() => onAnalyse({ text: trimmed })}
            >
              Analyse Offer
            </button>
          </div>
        ) : (
          <div role="tabpanel" className="tab-panel">
            <p className="muted">Choose a JPG or PNG image (up to 3 MB).</p>

            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,.jpg,.jpeg,.png"
              className="visually-hidden"
              onChange={(event) => {
                handleFile(event.target.files?.[0]);
                event.target.value = '';
              }}
            />

            {!image ? (
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => fileRef.current?.click()}
              >
                Choose image
              </button>
            ) : (
              <div className="image-preview-wrap">
                <img src={image.url} alt="Preview of the selected screenshot" className="preview" />
                <p className="muted small-text">{image.file.name}</p>
                <div className="row gap">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => fileRef.current?.click()}
                  >
                    Replace image
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={removeImage}>
                    Remove image
                  </button>
                </div>
              </div>
            )}

            {imageError && (
              <p className="error" role="alert">
                {imageError}
              </p>
            )}

            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={!image}
              onClick={handleAnalyseImage}
            >
              Analyse screenshot
            </button>

            <p className="hint">
              Your screenshot is sent to our AI service so it can read the offer text. We do not
              store your image.
            </p>
            <button type="button" className="btn btn-ghost small" onClick={() => setTab('message')}>
              Paste the message text instead
            </button>
          </div>
        )}
      </section>

      <section className="card samples-card">
        <p className="samples-title">Load a sample offer:</p>
        <div className="sample-list">
          {SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              className="sample-chip"
              onClick={() => loadSample(sample)}
            >
              <strong>{sample.name}</strong>
              <span>{sample.tag}</span>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
