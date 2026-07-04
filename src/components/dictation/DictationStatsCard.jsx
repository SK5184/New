import React, { useState, useCallback } from 'react';

const styles = {
  card: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '14px 16px',
    background: 'rgba(15, 35, 24, 0.6)',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    border: '1px solid #1a3d28',
    borderRadius: 14,
    cursor: 'default',
    transition: 'transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease',
    flex: '1 1 0',
    minWidth: 0,
  },
  cardHover: {
    transform: 'translateY(-2px)',
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
    borderColor: '#245a38',
  },
  iconWrap: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 38,
    height: 38,
    borderRadius: 10,
    background: 'rgba(74, 222, 128, 0.08)',
    border: '1px solid rgba(74, 222, 128, 0.12)',
    fontSize: 18,
    flexShrink: 0,
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
  },
  valueRow: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 6,
  },
  value: {
    fontSize: 20,
    fontWeight: 700,
    color: '#e8f5e9',
    fontFamily: "'Inter', sans-serif",
    lineHeight: 1.1,
    letterSpacing: '-0.01em',
  },
  label: {
    fontSize: 11,
    fontWeight: 500,
    color: '#8bae96',
    fontFamily: "'Inter', sans-serif",
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    marginTop: 2,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  trendUp: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 2,
    fontSize: 11,
    fontWeight: 600,
    color: '#4ade80',
    fontFamily: "'Inter', sans-serif",
  },
  trendDown: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 2,
    fontSize: 11,
    fontWeight: 600,
    color: '#f87171',
    fontFamily: "'Inter', sans-serif",
  },
  trendNeutral: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 2,
    fontSize: 11,
    fontWeight: 600,
    color: '#8bae96',
    fontFamily: "'Inter', sans-serif",
  },
};

function TrendIndicator({ trend }) {
  if (trend == null || trend === 0) return null;

  const isUp = trend > 0;
  const isNeutral = trend === 0;

  const style = isNeutral
    ? styles.trendNeutral
    : isUp
    ? styles.trendUp
    : styles.trendDown;

  const arrow = isUp ? '↑' : '↓';
  const value = Math.abs(trend);
  const display = Number.isInteger(value) ? value : value.toFixed(1);

  return (
    <span style={style}>
      {arrow}
      {display}%
    </span>
  );
}

export default function DictationStatsCard({
  icon,
  label,
  value,
  trend,
}) {
  const [hovered, setHovered] = useState(false);

  const handleMouseEnter = useCallback(() => setHovered(true), []);
  const handleMouseLeave = useCallback(() => setHovered(false), []);

  return (
    <div
      style={{
        ...styles.card,
        ...(hovered ? styles.cardHover : {}),
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Icon */}
      <div style={styles.iconWrap}>
        {typeof icon === 'string' ? icon : icon}
      </div>

      {/* Content */}
      <div style={styles.content}>
        <div style={styles.valueRow}>
          <span style={styles.value}>{value}</span>
          <TrendIndicator trend={trend} />
        </div>
        <span style={styles.label}>{label}</span>
      </div>
    </div>
  );
}
