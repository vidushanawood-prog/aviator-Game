interface AviatorPlaneProps {
  spinningFast: boolean;
}

/**
 * Custom Aviator crimson propeller aircraft modeled after the iconic Spribe Aviator plane.
 */
export function AviatorPlane({ spinningFast }: AviatorPlaneProps) {
  return (
    <svg
      width="86"
      height="46"
      viewBox="0 0 86 46"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="block overflow-visible"
    >
      <defs>
        <linearGradient id="aviator-body" x1="12" y1="10" x2="72" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="35%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#9F1239" />
        </linearGradient>
        <linearGradient id="aviator-wing" x1="28" y1="12" x2="58" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F43F5E" />
          <stop offset="100%" stopColor="#881337" />
        </linearGradient>
        <linearGradient id="aviator-glass" x1="42" y1="11" x2="56" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <radialGradient id="aviator-prop-blur" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.65)" />
          <stop offset="70%" stopColor="rgba(248,113,113,0.22)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </radialGradient>
      </defs>

      {/* Engine exhaust glow at tail */}
      {spinningFast && (
        <ellipse cx="7" cy="24" rx="7" ry="3.2" fill="rgba(251, 113, 133, 0.55)" />
      )}

      {/* Tail Vertical Stabilizer */}
      <path
        d="M8 22L4 7C4 5.8 5.2 5 6.4 5.4L18 14L15 23L8 22Z"
        fill="url(#aviator-wing)"
        stroke="#FDA4AF"
        strokeWidth="0.7"
      />
      {/* Tail Horizontal Fin */}
      <path d="M9 21L2 24.5L13 25.5Z" fill="#BE123C" />

      {/* Back Top Wing (Biplane silhouette) */}
      <path
        d="M32 10L56 7C58.5 6.8 60 8.5 58.8 10.6L53 16H30L32 10Z"
        fill="url(#aviator-wing)"
        stroke="#FDA4AF"
        strokeWidth="0.6"
      />

      {/* Landing Gear Strut & Wheel */}
      <path d="M52 29L56 39M48 31L54 39" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="56" cy="40" r="4.2" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.4" />
      <circle cx="56" cy="40" r="1.5" fill="#E2E8F0" />
      {/* Tail Wheel */}
      <path d="M13 27L11 32" stroke="#94A3B8" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="10.5" cy="32.5" r="1.8" fill="#334155" stroke="#94A3B8" strokeWidth="0.9" />

      {/* Main Fuselage */}
      <path
        d="M11 21.5C22 18 46 14 68 17.5C73.5 18.4 76.5 21 76.5 23.5C76.5 26.2 72.8 29 66.5 29.8C47 32 23 28.8 11 25.2C9.4 24.7 9.4 22 11 21.5Z"
        fill="url(#aviator-body)"
        stroke="#FECDD3"
        strokeWidth="0.8"
      />

      {/* Crisp White/Silver Aviator Racing Stripe */}
      <path
        d="M14 23.4C29 22.8 49 21.5 69 22.5"
        stroke="#FFFFFF"
        strokeOpacity="0.88"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Cockpit Windshield Canopy */}
      <path
        d="M41 16.5C44 12.2 52 12 56.5 16.2L41 16.5Z"
        fill="url(#aviator-glass)"
        stroke="#E0F2FE"
        strokeWidth="0.7"
      />

      {/* Front Lower Wing & Strut */}
      <path d="M38 14L40 25M51 14L52 25" stroke="#FDA4AF" strokeWidth="1.2" />
      <path
        d="M32 24.5L58 23C60.5 22.9 62 24.8 60.5 26.8L54 30.5L28 29.5L32 24.5Z"
        fill="url(#aviator-wing)"
        stroke="#FDA4AF"
        strokeWidth="0.7"
      />

      {/* Nose Spinner Cone */}
      <path
        d="M74 19.8C77.5 20.6 80 22 80 23.5C80 25 77.5 26.4 74 27.2V19.8Z"
        fill="#E2E8F0"
      />

      {/* Spinning Propeller Blur Disc */}
      <ellipse
        cx="79.5"
        cy="23.5"
        rx={spinningFast ? 3.5 : 2}
        ry={spinningFast ? 15.5 : 13}
        fill="url(#aviator-prop-blur)"
      />

      {/* Animated Propeller Blades */}
      <g className={spinningFast ? 'aviator-prop-fast' : 'aviator-prop-idle'}>
        <rect x="78.3" y="8" width="2.4" height="31" rx="1.2" fill="#F8FAFC" fillOpacity="0.92" />
        <rect x="78.6" y="8" width="1.8" height="4" rx="0.9" fill="#E11D48" />
        <rect x="78.6" y="35" width="1.8" height="4" rx="0.9" fill="#E11D48" />
      </g>
    </svg>
  );
}
