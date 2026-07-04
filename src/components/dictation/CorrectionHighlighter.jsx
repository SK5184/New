import React, { useState, useCallback } from 'react';

const styles = {
  container: {
    fontFamily: "'Inter', sans-serif",
    fontSize: 14,
    lineHeight: 1.8,
    color: '#e8f5e9',
    position: 'relative',
  },
  correctedSpan: {
    background: 'rgba(250, 204, 21, 0.20)',
    borderBottom: '2px solid #facc15',
    borderRadius: 3,
    padding: '1px 4px',
    cursor: 'pointer',
    position: 'relative',
    transition: 'background 0.2s ease',
  },
  correctedSpanHover: {
    background: 'rgba(250, 204, 21, 0.35)',
  },
  tooltip: {
    position: 'absolute',
    bottom: 'calc(100% + 8px)',
    left: '50%',
    transform: 'translateX(-50%)',
    background: '#0c1a11',
    border: '1px solid #1a3d28',
    borderRadius: 8,
    padding: '8px 12px',
    zIndex: 100,
    whiteSpace: 'nowrap',
    boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  tooltipArrow: {
    position: 'absolute',
    bottom: -5,
    left: '50%',
    transform: 'translateX(-50%) rotate(45deg)',
    width: 10,
    height: 10,
    background: '#0c1a11',
    border: '1px solid #1a3d28',
    borderTop: 'none',
    borderLeft: 'none',
  },
  tooltipLabel: {
    fontSize: 11,
    color: '#8bae96',
    marginRight: 4,
  },
  tooltipOriginal: {
    fontSize: 13,
    color: '#facc15',
    textDecoration: 'line-through',
    fontWeight: 500,
  },
  revertBtn: {
    background: 'rgba(250, 204, 21, 0.15)',
    border: '1px solid rgba(250, 204, 21, 0.3)',
    borderRadius: 4,
    color: '#facc15',
    fontSize: 11,
    padding: '2px 8px',
    cursor: 'pointer',
    fontFamily: "'Inter', sans-serif",
    fontWeight: 500,
    transition: 'background 0.15s ease',
    marginLeft: 4,
  },
};

function CorrectionSpan({ correction, onRevert }) {
  const [hovered, setHovered] = useState(false);

  const handleRevert = useCallback(
    (e) => {
      e.stopPropagation();
      if (onRevert) onRevert(correction);
    },
    [correction, onRevert]
  );

  return (
    <span
      style={{
        ...styles.correctedSpan,
        ...(hovered ? styles.correctedSpanHover : {}),
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={handleRevert}
      role="button"
      tabIndex={0}
      aria-label={`Corrected from "${correction.original}" to "${correction.corrected}". Click to revert.`}
    >
      {correction.corrected}

      {hovered && (
        <span style={styles.tooltip}>
          <span style={styles.tooltipArrow} />
          <span style={styles.tooltipLabel}>was:</span>
          <span style={styles.tooltipOriginal}>{correction.original}</span>
          <button
            style={styles.revertBtn}
            onClick={handleRevert}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(250, 204, 21, 0.30)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(250, 204, 21, 0.15)';
            }}
          >
            Revert
          </button>
        </span>
      )}
    </span>
  );
}

export default function CorrectionHighlighter({
  text = '',
  corrections = [],
  onRevert,
}) {
  if (!text) return null;

  // Build segments: split text around correction positions
  // Sort corrections by position ascending
  const sorted = [...corrections].sort((a, b) => a.position - b.position);

  const segments = [];
  let cursor = 0;

  for (const correction of sorted) {
    const { position, corrected } = correction;

    // Text before this correction
    if (position > cursor) {
      segments.push({
        type: 'text',
        content: text.slice(cursor, position),
      });
    }

    // The corrected segment
    segments.push({
      type: 'correction',
      correction,
    });

    cursor = position + corrected.length;
  }

  // Remaining text after last correction
  if (cursor < text.length) {
    segments.push({
      type: 'text',
      content: text.slice(cursor),
    });
  }

  return (
    <div style={styles.container}>
      {segments.map((seg, i) =>
        seg.type === 'text' ? (
          <span key={i}>{seg.content}</span>
        ) : (
          <CorrectionSpan
            key={`c-${i}`}
            correction={seg.correction}
            onRevert={onRevert}
          />
        )
      )}
    </div>
  );
}
