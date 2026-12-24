import { useEffect, useRef } from 'react';
import type { MonkeySkin } from '../shared/protocol';
import { drawMonkey } from '../game/renderer';

interface SkinPreviewProps {
  skin: MonkeySkin;
  width?: number;
  height?: number;
  className?: string;
  label?: string;
}

export function SkinPreview({ skin, width = 260, height = 260, className = '', label }: SkinPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let raf = 0;
    const start = performance.now();

    const loop = (now: number) => {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, width, height);

      // Subtle overhead lab spotlight cone behind preview monkey
      const grad = ctx.createRadialGradient(width / 2, height * 0.25, 8, width / 2, height * 0.55, width * 0.65);
      grad.addColorStop(0, 'rgba(207, 232, 223, 0.16)');
      grad.addColorStop(0.55, 'rgba(207, 232, 223, 0.05)');
      grad.addColorStop(1, 'rgba(14, 18, 20, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Ground line & contact shadow
      const groundY = height * 0.78;
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(width / 2, groundY, 44, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 164, 56, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(width * 0.15, groundY);
      ctx.lineTo(width * 0.85, groundY);
      ctx.stroke();

      const scale = Math.min(width, height) / 138;
      const cx = width / 2;
      const cy = height * 0.52 + Math.sin(t * 2.4) * 3.5;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      const waveL = Math.sin(t * 2.2) * 10;
      const waveR = Math.cos(t * 2.5) * 12;

      drawMonkey(ctx, {
        x: 0,
        y: 0,
        rot: Math.sin(t * 1.6) * 0.06,
        facing: 1,
        skin,
        leftHand: { x: -46, y: 12 + waveL },
        rightHand: { x: 48, y: -12 + waveR },
        limbs: { head: true, leftArm: true, rightArm: true, torsoIntact: true, legs: true },
        name: label,
        isLocal: Boolean(label),
        time: t,
      });

      ctx.restore();
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [skin, width, height, label]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      className={`block ${className}`}
      aria-label="Vista previa de skin"
    />
  );
}
