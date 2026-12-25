import React, { useRef, useState } from 'react';

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
  glare?: boolean;
  lift?: number;
  onClick?: () => void;
}

export const TiltCard: React.FC<TiltCardProps> = ({
  children,
  className = '',
  intensity = 8,
  glare = true,
  lift = 10,
  onClick,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [style, setStyle] = useState<React.CSSProperties>({
    transformStyle: 'preserve-3d',
  });
  const [glarePos, setGlarePos] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReduced) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * intensity;
    const ry = (px - 0.5) * intensity;
    const sx = (0.5 - px) * 18;
    const sy = (0.5 - py) * 18;

    setStyle({
      transformStyle: 'preserve-3d',
      transform: `perspective(1050px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translate3d(0, -3px, ${lift}px)`,
      boxShadow: `${sx.toFixed(1)}px ${(sy + 18).toFixed(1)}px 38px -14px rgba(35, 45, 114, 0.28), 0 4px 12px -3px rgba(68, 87, 212, 0.14)`,
      transition: 'transform 0.09s ease-out, box-shadow 0.09s ease-out',
      willChange: 'transform',
    });

    if (glare) {
      setGlarePos({ x: px * 100, y: py * 100, active: true });
    }
  };

  const handleLeave = () => {
    setStyle({
      transformStyle: 'preserve-3d',
      transform: 'perspective(1050px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0px)',
      transition: 'transform 0.5s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.5s cubic-bezier(0.22, 1, 0.36, 1)',
    });
    if (glare) {
      setGlarePos((p) => ({ ...p, active: false }));
    }
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={onClick}
      style={style}
      className={`relative overflow-hidden ${className}`}
    >
      {children}
      {glare && !prefersReduced && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
          style={{
            opacity: glarePos.active ? 0.65 : 0,
            background: `radial-gradient(320px circle at ${glarePos.x}% ${glarePos.y}%, rgba(255,255,255,0.52), rgba(192,203,245,0.12) 45%, transparent 70%)`,
          }}
        />
      )}
    </div>
  );
};
