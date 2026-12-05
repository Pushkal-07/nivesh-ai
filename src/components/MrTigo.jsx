import { useState } from 'react';

/**
 * Mr. Tigo — the Nivesh.ai tiger mascot.
 *
 * A calm, friendly character. His message can always be dismissed, and he
 * never covers important warnings or buttons (he sits beside the content).
 */
export default function MrTigo({ message, size = 'medium', className = '', onDismiss }) {
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  return (
    <div className={`mascot mascot-${size} ${className}`}>
      <img src="/mr-tigo.png" alt="Mr. Tigo, the Nivesh.ai tiger" className="mascot-img" />
      {message ? (
        <div className="mascot-bubble" role="status">
          <button
            type="button"
            className="mascot-close"
            aria-label="Dismiss message"
            onClick={() => {
              setVisible(false);
              onDismiss?.();
            }}
          >
            ×
          </button>
          <p>{message}</p>
        </div>
      ) : null}
    </div>
  );
}
