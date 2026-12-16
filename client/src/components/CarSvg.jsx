import React from 'react';

export function CarSideSvg({ carId = 'apex', className = 'w-full h-auto' }) {
  if (carId === 'vector') {
    return (
      <svg viewBox="0 0 420 140" className={className} aria-label="02 VECTOR R">
        <ellipse cx="210" cy="126" rx="165" ry="9" fill="#000000" opacity="0.45" />
        {/* Wedge supercar body */}
        <path
          d="M28 104 L140 62 L250 56 L362 62 L386 92 L378 112 L38 112 Z"
          fill="#F8FAFC"
        />
        {/* Canopy */}
        <path d="M128 66 L205 52 L285 56 L262 74 L118 76 Z" fill="#0F1115" />
        {/* Yellow racing accent */}
        <polygon points="195,86 245,86 225,112 175,112" fill="#FACC15" />
        {/* Headlight */}
        <polygon points="32,102 68,94 64,104 34,106" fill="#0F1115" />
        {/* Wheels */}
        <g>
          <circle cx="105" cy="110" r="22" fill="#111318" />
          <circle cx="105" cy="110" r="14" fill="#E2E8F0" />
          <circle cx="105" cy="110" r="4" fill="#0F1115" />
          <path d="M93 110 H117 M105 98 V122 M96 101 L114 119 M114 101 L96 119" stroke="#0F1115" strokeWidth="2.5" />
        </g>
        <g>
          <circle cx="315" cy="110" r="22" fill="#111318" />
          <circle cx="315" cy="110" r="14" fill="#E2E8F0" />
          <circle cx="315" cy="110" r="4" fill="#0F1115" />
          <path d="M303 110 H327 M315 98 V122 M306 101 L324 119 M324 101 L306 119" stroke="#0F1115" strokeWidth="2.5" />
        </g>
      </svg>
    );
  }

  if (carId === 'rally') {
    return (
      <svg viewBox="0 0 420 140" className={className} aria-label="03 RALLY X">
        <ellipse cx="210" cy="126" rx="155" ry="9" fill="#000000" opacity="0.45" />
        {/* Roof rack */}
        <rect x="145" y="28" width="120" height="7" rx="2" fill="#64748B" />
        {/* Boxy rally body */}
        <path
          d="M52 72 L105 70 L132 38 L295 38 L335 72 L365 76 L372 108 L46 108 Z"
          fill="#262B36"
          stroke="#475569"
          strokeWidth="3"
        />
        {/* Windows */}
        <polygon points="138,44 205,44 205,70 116,70" fill="#0F1115" />
        <polygon points="214,44 286,44 316,70 214,70" fill="#0F1115" />
        {/* Yellow rally stripe + number plate */}
        <rect x="48" y="88" width="322" height="12" fill="#FACC15" />
        <rect x="200" y="74" width="38" height="28" rx="2" fill="#F8FAFC" />
        {/* Headlights */}
        <circle cx="52" cy="84" r="6" fill="#F8FAFC" />
        <circle cx="64" cy="84" r="5" fill="#E2E8F0" />
        {/* Wheels */}
        <g>
          <circle cx="110" cy="108" r="22" fill="#0F1115" />
          <circle cx="110" cy="108" r="14" fill="#64748B" />
          <circle cx="110" cy="108" r="6" fill="#E2E8F0" />
        </g>
        <g>
          <circle cx="310" cy="108" r="22" fill="#0F1115" />
          <circle cx="310" cy="108" r="14" fill="#64748B" />
          <circle cx="310" cy="108" r="6" fill="#E2E8F0" />
        </g>
      </svg>
    );
  }

  // Default: 01 APEX GT
  return (
    <svg viewBox="0 0 420 140" className={className} aria-label="01 APEX GT">
      <ellipse cx="210" cy="126" rx="165" ry="9" fill="#000000" opacity="0.45" />
      {/* Rear wing */}
      <polygon points="325,44 398,38 398,46 325,52" fill="#FACC15" />
      <rect x="355" y="48" width="6" height="22" fill="#FACC15" />
      {/* Coupe body */}
      <path
        d="M28 100 L125 70 L165 44 L270 44 L335 72 L382 76 L392 102 L380 112 L38 112 Z"
        fill="#FACC15"
      />
      {/* Windows */}
      <polygon points="145,68 172,49 216,49 216,68" fill="#0F1115" />
      <polygon points="224,49 266,49 312,68 224,68" fill="#0F1115" />
      {/* Headlight */}
      <polygon points="34,95 66,90 62,99 32,102" fill="#FEF9C3" />
      {/* Wheels */}
      <g>
        <circle cx="106" cy="109" r="22" fill="#111318" />
        <circle cx="106" cy="109" r="14" fill="#E2E8F0" />
        <circle cx="106" cy="109" r="4" fill="#0F1115" />
        <path d="M94 109 H118 M106 97 V121 M97 100 L115 118 M115 100 L97 118" stroke="#0F1115" strokeWidth="2.5" />
      </g>
      <g>
        <circle cx="316" cy="109" r="22" fill="#111318" />
        <circle cx="316" cy="109" r="14" fill="#E2E8F0" />
        <circle cx="316" cy="109" r="4" fill="#0F1115" />
        <path d="M304 109 H328 M316 97 V121 M307 100 L325 118 M325 100 L307 118" stroke="#0F1115" strokeWidth="2.5" />
      </g>
    </svg>
  );
}

export function CarRearSvg({ color = '#FACC15', isGhost = false, className = 'w-20 h-12' }) {
  return (
    <svg
      viewBox="0 0 120 68"
      className={className}
      style={{ opacity: isGhost ? 0.5 : 1 }}
      aria-hidden="true"
    >
      <ellipse cx="60" cy="61" rx="48" ry="5" fill="#000000" opacity="0.55" />
      {/* Tires */}
      <rect x="10" y="42" width="18" height="20" rx="3" fill="#0B0D12" />
      <rect x="92" y="42" width="18" height="20" rx="3" fill="#0B0D12" />
      {/* Main body */}
      <path d="M12 34 L24 22 H96 L108 34 V52 H12 Z" fill={color} />
      {/* Rear cabin & glass */}
      <path d="M26 22 L34 8 H86 L94 22 Z" fill={color} />
      <path d="M34 11 H86 L90 22 H30 Z" fill="#111827" />
      {/* Spoiler */}
      <rect x="18" y="20" width="84" height="4" rx="1" fill="#0F1115" />
      {/* Tail lights */}
      <rect x="15" y="34" width="18" height="7" rx="1" fill="#F43F5E" />
      <rect x="87" y="34" width="18" height="7" rx="1" fill="#F43F5E" />
      {/* Center plate */}
      <rect x="46" y="36" width="28" height="9" rx="1" fill="#0F1115" />
      {/* Exhausts */}
      <circle cx="28" cy="50" r="3" fill="#64748B" />
      <circle cx="92" cy="50" r="3" fill="#64748B" />
    </svg>
  );
}
