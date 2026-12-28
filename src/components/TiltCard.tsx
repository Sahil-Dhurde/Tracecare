import React from 'react';

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
  glare?: boolean;
  lift?: number;
  onClick?: () => void;
}

/**
 * Calm flat clinical surface wrapper. Preserves the TiltCard prop API so all
 * pages seamlessly drop the legacy 3D tilt/glare effect.
 */
export const TiltCard: React.FC<TiltCardProps> = ({
  children,
  className = '',
  onClick,
}) => (
  <div
    onClick={onClick}
    className={`relative overflow-hidden ${className}`}
  >
    {children}
  </div>
);
