'use client';

import { useEffect, useRef } from 'react';

type Node = {
  angle: number;
  radius: number;
  speed: number;
  wobble: number;
};

const NODE_COUNT = 9;

function makeNodes(): Node[] {
  return Array.from({ length: NODE_COUNT }, (_, i) => ({
    angle: (i / NODE_COUNT) * Math.PI * 2,
    radius: 0.42 + Math.random() * 0.08,
    speed: 0.0018 + Math.random() * 0.0012,
    wobble: Math.random() * Math.PI * 2,
  }));
}

export function ConstellationAvatar({
  mini = false,
  initials = 'AK',
}: {
  mini?: boolean;
  initials?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const nodesRef = useRef<Node[]>(makeNodes());
  const mouseRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef<number>(0);

  const size = mini ? 34 : 132;

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const rect = wrap.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      mouseRef.current.x = Math.max(-1, Math.min(1, (e.clientX - cx) / rect.width));
      mouseRef.current.y = Math.max(-1, Math.min(1, (e.clientY - cy) / rect.height));
    };
    document.addEventListener('mousemove', onMouseMove);
    return () => document.removeEventListener('mousemove', onMouseMove);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const getIndigo = () =>
      getComputedStyle(document.documentElement).getPropertyValue('--indigo').trim();

    const draw = () => {
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const color = getIndigo();
      const pull = mini ? 0 : size * 0.06;

      const pts = nodesRef.current.map((n) => {
        n.angle += n.speed;
        const r = size * n.radius + Math.sin(n.wobble + n.angle * 3) * size * 0.02;
        return {
          x: cx + Math.cos(n.angle) * r + mouseRef.current.x * pull,
          y: cy + Math.sin(n.angle) * r + mouseRef.current.y * pull,
        };
      });

      ctx.lineWidth = Math.max(0.6, size * 0.006);
      pts.forEach((p, i) => {
        const next = pts[(i + 1) % pts.length];
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(next.x, next.y);
        ctx.stroke();
      });

      ctx.globalAlpha = 1;
      pts.forEach((p) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.2, size * 0.014), 0, Math.PI * 2);
        ctx.fill();
      });

      rafRef.current = requestAnimationFrame(draw);
    };
    draw();

    return () => cancelAnimationFrame(rafRef.current);
  }, [size, mini]);

  return (
    <div
      ref={wrapRef}
      style={{
        width: size,
        height: size,
        position: 'relative',
        transition: 'width .6s cubic-bezier(.65,0,.35,1), height .6s cubic-bezier(.65,0,.35,1)',
      }}
    >
      <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0 }} />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          margin: 'auto',
          width: '64%',
          height: '64%',
          borderRadius: '50%',
          background: 'var(--surface)',
          border: '1px solid var(--hairline)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'var(--font-display)',
          fontWeight: 500,
          fontSize: mini ? 13 : 34,
          color: 'var(--indigo)',
        }}
      >
        {initials}
      </div>
    </div>
  );
}
