import React from 'react';
import { cn } from '../lib/utils';

interface LogoProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({ className, ...props }) => {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("w-full h-full", className)}
      {...props}
    >
      <defs>
        <linearGradient id="linkAppGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2563EB" /> {/* blue-600 */}
          <stop offset="100%" stopColor="#4F46E5" /> {/* indigo-600 */}
        </linearGradient>
        <linearGradient id="linkAppGrad2" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#EC4899" /> {/* pink-500 */}
          <stop offset="100%" stopColor="#8B5CF6" /> {/* violet-500 */}
        </linearGradient>
        <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity="0.1" />
        </filter>
      </defs>

      <g filter="url(#shadow)">
        {/* Left loop (Professional/Blue) */}
        <path
          d="M 35 30 A 20 20 0 0 0 15 50 A 20 20 0 0 0 35 70 C 50 70 50 30 65 30"
          stroke="url(#linkAppGrad1)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        
        {/* Right loop (Personal/Pink) */}
        <path
          d="M 65 70 A 20 20 0 0 0 85 50 A 20 20 0 0 0 65 30 C 50 30 50 70 35 70"
          stroke="url(#linkAppGrad2)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        
        {/* Central connecting dot */}
        <circle cx="50" cy="50" r="5" fill="#4F46E5" />
      </g>
    </svg>
  );
};
