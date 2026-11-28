export function EquipCareIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 42" fill="none" className={className} aria-hidden="true">
      <path
        d="M20 2.5L5.5 8.5V19.2C5.5 29.1 11.7 37.8 20 40C28.3 37.8 34.5 29.1 34.5 19.2V8.5L20 2.5Z"
        fill="#FFFFFF"
        stroke="#172524"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M25.6 23.8L18.2 16.4C18.6 15.1 18.3 13.6 17.2 12.5C16.1 11.4 14.5 11.1 13.1 11.6L15.6 14.1L14.2 15.5L11.7 13C11.2 14.4 11.5 16 12.6 17.1C13.7 18.2 15.2 18.5 16.5 18.1L23.9 25.5C24.4 26 25.2 26 25.7 25.5C26.1 25 26.1 24.2 25.6 23.8Z"
        fill="#11958F"
        stroke="#11958F"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const iconCls = size === 'lg' ? 'w-11 h-11' : size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const textCls = size === 'lg' ? 'text-[26px]' : size === 'sm' ? 'text-[18px]' : 'text-[20px]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <EquipCareIcon className={iconCls} />
      <span className={`font-display font-extrabold tracking-tight leading-none ${textCls}`}>
        <span className="text-[#172524]">Equip</span>
        <span className="text-[#11958F]">Care</span>
      </span>
    </div>
  );
}

export function WatermarkShield() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center lg:pl-56 pt-12 overflow-hidden">
      <svg viewBox="0 0 240 260" fill="none" className="w-[300px] h-[300px] sm:w-[460px] sm:h-[460px] opacity-[0.045]" aria-hidden="true">
        <path
          d="M120 12L26 50V118C26 182 66 236 120 250C174 236 214 182 214 118V50L120 12Z"
          stroke="#172524"
          strokeWidth="16"
          strokeLinejoin="round"
        />
        <path
          d="M158 148L108 98C111 89 109 79 101 71C93 63 82 61 73 64L91 82L81 92L63 74C60 83 62 94 70 102C78 110 88 112 97 109L147 159C150 162 155 162 158 159C161 156 161 151 158 148Z"
          fill="#11958F"
        />
      </svg>
    </div>
  );
}

export function MetallicGear3D({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 220" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="gearBody" x1="30" y1="20" x2="190" y2="200" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DCE2E6" />
          <stop offset="45%" stopColor="#9DA7AE" />
          <stop offset="100%" stopColor="#5D676E" />
        </linearGradient>
        <linearGradient id="gearRing" x1="65" y1="65" x2="155" y2="155" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F3F6F8" />
          <stop offset="50%" stopColor="#A9B3BA" />
          <stop offset="100%" stopColor="#4F585F" />
        </linearGradient>
        <filter id="gearShadow" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="4" dy="10" stdDeviation="8" floodColor="#1D2B2A" floodOpacity="0.22" />
        </filter>
      </defs>
      <g filter="url(#gearShadow)" transform="rotate(-12 110 110)">
        <path
          d="M96 18H124L129 40C136 42 143 45 149 49L168 37L187 56L175 75C179 81 182 88 184 95L206 100V128L184 133C182 140 179 147 175 153L187 172L168 191L149 179C143 183 136 186 129 188L124 210H96L91 188C84 186 77 183 71 179L52 191L33 172L45 153C41 147 38 140 36 133L14 128V100L36 95C38 88 41 81 45 75L33 56L52 37L71 49C77 45 84 42 91 40L96 18Z"
          fill="url(#gearBody)"
          stroke="#7A848B"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="110" cy="114" r="56" fill="#778188" opacity="0.35" />
        <circle cx="110" cy="114" r="42" fill="url(#gearRing)" stroke="#E6ECEF" strokeWidth="2" />
        <circle cx="110" cy="114" r="22" fill="#E3ECEB" stroke="#6B757C" strokeWidth="3" />
      </g>
    </svg>
  );
}

export function GoogleIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5c1.6 0 3.1.6 4.2 1.7l3.1-3.1C17.4 1.8 14.9 1 12 1 7.4 1 3.4 3.6 1.5 7.4l3.7 2.8C6.1 7.2 8.8 5 12 5z"
      />
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
      />
      <path
        fill="#FBBC05"
        d="M5.2 14.8c-.2-.8-.4-1.8-.4-2.8s.2-2 .4-2.8L1.5 6.4C.5 8.1 0 10 0 12s.5 3.9 1.5 5.6l3.7-2.8z"
      />
      <path
        fill="#34A853"
        d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.2 0-5.9-2.2-6.8-5.1l-3.7 2.8C3.4 20.4 7.4 23 12 23z"
      />
    </svg>
  );
}
