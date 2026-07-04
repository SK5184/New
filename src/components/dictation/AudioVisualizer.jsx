import React, { useRef, useEffect, useCallback } from 'react';

const BAR_COUNT = 40;
const BAR_GAP = 3;
const MIN_BAR_HEIGHT = 4;
const BAR_RADIUS = 2;
const CANVAS_HEIGHT = 80;

// Pre-compute a set of "personality" offsets so each bar dances differently
const BAR_OFFSETS = Array.from({ length: BAR_COUNT }, (_, i) => ({
  phase: (i / BAR_COUNT) * Math.PI * 2,
  speed: 0.8 + Math.random() * 1.4,
  amplitude: 0.5 + Math.random() * 0.5,
}));

export default function AudioVisualizer({ audioLevel = 0, isActive = false }) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const smoothLevelRef = useRef(0);

  const draw = useCallback((timestamp) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    // Resize backing store to match CSS size × DPR
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);
    }

    // Smooth the level to avoid jarring jumps
    const target = isActive ? audioLevel : 0;
    smoothLevelRef.current += (target - smoothLevelRef.current) * 0.15;
    const level = smoothLevelRef.current;

    ctx.clearRect(0, 0, width, height);

    const totalGapWidth = (BAR_COUNT - 1) * BAR_GAP;
    const barWidth = Math.max(2, (width - totalGapWidth) / BAR_COUNT);
    const time = timestamp / 1000;

    for (let i = 0; i < BAR_COUNT; i++) {
      const { phase, speed, amplitude } = BAR_OFFSETS[i];

      // Wave-based height driven by level
      const wave = (Math.sin(time * speed * 3 + phase) + 1) / 2; // 0-1
      const rawHeight =
        MIN_BAR_HEIGHT + level * (height - MIN_BAR_HEIGHT) * wave * amplitude;
      const barHeight = Math.max(MIN_BAR_HEIGHT, Math.min(rawHeight, height - 2));

      const x = i * (barWidth + BAR_GAP);
      const y = height - barHeight;

      // Green gradient per bar — darker at base, brighter at peak
      const grad = ctx.createLinearGradient(x, height, x, y);
      grad.addColorStop(0, '#166534');
      grad.addColorStop(0.5, '#22c55e');
      grad.addColorStop(1, '#4ade80');

      ctx.fillStyle = grad;

      // Draw bar with rounded top
      ctx.beginPath();
      ctx.moveTo(x, height);
      ctx.lineTo(x, y + BAR_RADIUS);
      ctx.arcTo(x, y, x + BAR_RADIUS, y, BAR_RADIUS);
      ctx.arcTo(x + barWidth, y, x + barWidth, y + BAR_RADIUS, BAR_RADIUS);
      ctx.lineTo(x + barWidth, height);
      ctx.closePath();
      ctx.fill();
    }

    animRef.current = requestAnimationFrame(draw);
  }, [audioLevel, isActive]);

  useEffect(() => {
    animRef.current = requestAnimationFrame(draw);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: '100%',
        height: CANVAS_HEIGHT,
        display: 'block',
        borderRadius: 10,
      }}
    />
  );
}
