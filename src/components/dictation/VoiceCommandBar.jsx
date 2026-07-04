import React, { useState, useEffect, useRef } from 'react';

const COMMANDS = [
  { id: 'new-paragraph', label: 'New Paragraph', icon: '¶' },
  { id: 'period', label: 'Period', icon: '.' },
  { id: 'comma', label: 'Comma', icon: ',' },
  { id: 'new-line', label: 'New Line', icon: '↵' },
  { id: 'next-field', label: 'Next Field', icon: '⇥' },
  { id: 'delete-last', label: 'Delete Last', icon: '⌫' },
];

const styles = {
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 14px',
    background: 'rgba(15, 35, 24, 0.6)',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    border: '1px solid #1a3d28',
    borderRadius: 14,
    overflowX: 'auto',
    overflowY: 'hidden',
    whiteSpace: 'nowrap',
    scrollbarWidth: 'none', // Firefox
  },
  label: {
    fontSize: 11,
    fontWeight: 600,
    color: '#4a6e56',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    marginRight: 4,
    flexShrink: 0,
    fontFamily: "'Inter', sans-serif",
  },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '5px 12px',
    borderRadius: 20,
    border: '1px solid #1a3d28',
    background: 'rgba(12, 26, 17, 0.8)',
    color: '#8bae96',
    fontSize: 12,
    fontFamily: "'Inter', sans-serif",
    fontWeight: 500,
    cursor: 'default',
    transition: 'all 0.2s ease',
    flexShrink: 0,
    userSelect: 'none',
  },
  chipActive: {
    background: 'rgba(74, 222, 128, 0.15)',
    borderColor: '#4ade80',
    color: '#4ade80',
    boxShadow: '0 0 12px rgba(74, 222, 128, 0.25)',
  },
  chipIcon: {
    fontSize: 13,
    opacity: 0.7,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: '50%',
    flexShrink: 0,
    transition: 'background 0.2s ease',
  },
};

export default function VoiceCommandBar({ isListening = false, lastCommand = '' }) {
  const [flashId, setFlashId] = useState(null);
  const timerRef = useRef(null);

  // When lastCommand changes, flash the matching chip
  useEffect(() => {
    if (!lastCommand) return;

    // Normalise the command to match chip IDs
    const normalised = lastCommand
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-');

    const match = COMMANDS.find(
      (c) => c.id === normalised || c.label.toLowerCase() === lastCommand.toLowerCase()
    );

    if (match) {
      setFlashId(match.id);

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setFlashId(null), 500);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [lastCommand]);

  return (
    <div
      style={{
        ...styles.bar,
        // hide scrollbar for webkit
        msOverflowStyle: 'none',
      }}
      className="voice-command-bar"
    >
      {/* Status dot */}
      <div
        style={{
          ...styles.dot,
          background: isListening ? '#4ade80' : '#4a6e56',
          boxShadow: isListening ? '0 0 8px rgba(74,222,128,0.5)' : 'none',
        }}
      />

      <span style={styles.label}>Voice Commands</span>

      {COMMANDS.map((cmd) => {
        const isFlashing = flashId === cmd.id;
        return (
          <span
            key={cmd.id}
            style={{
              ...styles.chip,
              ...(isFlashing ? styles.chipActive : {}),
              opacity: isListening ? 1 : 0.5,
            }}
          >
            <span style={styles.chipIcon}>{cmd.icon}</span>
            {cmd.label}
          </span>
        );
      })}

      {/* Inline style tag to hide scrollbar (can't do pseudo-elements inline) */}
      <style>{`
        .voice-command-bar::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  );
}
