import React from 'react';

interface ItemArtworkProps {
  visualKey: string;
  className?: string;
}

export const ItemArtwork: React.FC<ItemArtworkProps> = ({ visualKey, className = 'w-12 h-12' }) => {
  switch (visualKey) {
    case 'minigun':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <g transform="rotate(-18 32 32)">
            {/* Carry Handle */}
            <path d="M16,22 L16,15 L30,15 L30,22" fill="none" stroke="#c9a04e" strokeWidth="2.5" strokeLinecap="round" />
            {/* Receiver Housing */}
            <rect x="10" y="22" width="18" height="14" rx="2" fill="#334155" stroke="#94a3b8" strokeWidth="1.2" />
            {/* Ammo Drum */}
            <circle cx="19" cy="42" r="7.5" fill="#c9a04e" stroke="#78561e" strokeWidth="1.4" />
            <circle cx="19" cy="42" r="3" fill="#451a03" />
            {/* 6-Barrel Rotary Assembly */}
            <rect x="28" y="24" width="26" height="2.6" fill="#94a3b8" />
            <rect x="28" y="27.8" width="27" height="2.8" fill="#cbd5e1" />
            <rect x="28" y="31.8" width="26" height="2.6" fill="#64748b" />
            {/* Barrel Clamps */}
            <rect x="38" y="23" width="3" height="12.5" rx="1" fill="#c9a04e" />
            <rect x="50" y="23" width="3" height="12.5" rx="1" fill="#f59e0b" />
            {/* Muzzle Spark */}
            <polygon points="56,29 61,26 59,29 61,32" fill="#fbbf24" />
          </g>
        </svg>
      );

    case 'longsword':
    case 'estoc':
    case 'bastard':
    case 'obsidian':
    case 'seraphina_blade':
    case 'nyxara_blade':
    case 'malakor_blade':
    case 'ignis_blade':
    case 'drakath_blade':
    case 'aurelius_blade':
    case 'santa_blade':
    case 'rotmaw_blade':
    case 'morvath_blade':
    case 'tharok_blade':
    case 'sylvara_blade':
    case 'solaris_blade': {
      const bladeColor =
        visualKey === 'obsidian'
          ? '#334155'
          : visualKey === 'estoc' ||
            visualKey === 'seraphina_blade' ||
            visualKey === 'aurelius_blade' ||
            visualKey === 'santa_blade'
          ? '#f8fafc'
          : visualKey === 'rotmaw_blade'
          ? '#657a49'
          : visualKey === 'morvath_blade'
          ? '#99f6e4'
          : visualKey === 'tharok_blade'
          ? '#475569'
          : visualKey === 'sylvara_blade'
          ? '#10b981'
          : visualKey === 'solaris_blade'
          ? '#fef9c3'
          : visualKey === 'nyxara_blade'
          ? '#6d28d9'
          : visualKey === 'malakor_blade'
          ? '#57534e'
          : visualKey === 'ignis_blade'
          ? '#7c2d12'
          : visualKey === 'drakath_blade'
          ? '#451a22'
          : visualKey === 'bastard'
          ? '#94a3b8'
          : '#cbd5e1';
      const edgeGlow =
        visualKey === 'obsidian'
          ? '#e11d48'
          : visualKey === 'estoc' || visualKey === 'seraphina_blade'
          ? '#60a5fa'
          : visualKey === 'santa_blade'
          ? '#dc2626'
          : visualKey === 'rotmaw_blade'
          ? '#84cc16'
          : visualKey === 'morvath_blade'
          ? '#14b8a6'
          : visualKey === 'tharok_blade'
          ? '#38bdf8'
          : visualKey === 'sylvara_blade'
          ? '#34d399'
          : visualKey === 'solaris_blade'
          ? '#fbbf24'
          : visualKey === 'nyxara_blade'
          ? '#c084fc'
          : visualKey === 'malakor_blade'
          ? '#f59e0b'
          : visualKey === 'ignis_blade'
          ? '#f97316'
          : visualKey === 'drakath_blade' || visualKey === 'aurelius_blade'
          ? '#ef4444'
          : '#e2e8f0';
      const guardColor =
        visualKey === 'nyxara_blade'
          ? '#a855f7'
          : visualKey === 'seraphina_blade'
          ? '#93c5fd'
          : visualKey === 'santa_blade' || visualKey === 'solaris_blade'
          ? '#fbbf24'
          : visualKey === 'rotmaw_blade'
          ? '#a3e635'
          : visualKey === 'morvath_blade'
          ? '#2dd4bf'
          : visualKey === 'tharok_blade'
          ? '#38bdf8'
          : visualKey === 'sylvara_blade'
          ? '#059669'
          : '#c9a04e';
      const bladeW =
        visualKey === 'estoc'
          ? 3.5
          : visualKey === 'seraphina_blade' || visualKey === 'nyxara_blade' || visualKey === 'sylvara_blade'
          ? 5.2
          : visualKey === 'bastard'
          ? 7
          : visualKey === 'obsidian' || visualKey === 'ignis_blade'
          ? 8
          : visualKey === 'malakor_blade' ||
            visualKey === 'drakath_blade' ||
            visualKey === 'aurelius_blade' ||
            visualKey === 'santa_blade' ||
            visualKey === 'rotmaw_blade' ||
            visualKey === 'tharok_blade' ||
            visualKey === 'solaris_blade'
          ? 8.5
          : 5.5;
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`blade-${visualKey}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={edgeGlow} />
              <stop offset="50%" stopColor={bladeColor} />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
          </defs>
          <g transform="rotate(42 32 32)">
            <polygon
              points={`32,4 ${32 + bladeW},16 ${32 + bladeW * 0.85},45 ${32 - bladeW * 0.85},45 ${32 - bladeW},16`}
              fill={`url(#blade-${visualKey})`}
              stroke={edgeGlow}
              strokeWidth="0.9"
            />
            <line x1="32" y1="12" x2="32" y2="42" stroke="#0f172a" strokeWidth="1.2" opacity="0.65" />
            <rect x="20" y="44" width="24" height="3.5" rx="1" fill={guardColor} stroke="#78561e" strokeWidth="0.7" />
            <rect x="30" y="47.5" width="4" height="9" fill="#3f2a1d" />
            <polygon points="32,56 35.5,58.5 32,61 28.5,58.5" fill={guardColor} stroke="#78561e" strokeWidth="0.7" />
          </g>
        </svg>
      );
    }

    case 'buckler':
    case 'nyxara_shield': {
      const body = visualKey === 'nyxara_shield' ? '#312e81' : '#475569';
      const rim = visualKey === 'nyxara_shield' ? '#c084fc' : '#cbd5e1';
      const boss = visualKey === 'nyxara_shield' ? '#a855f7' : '#c9a04e';
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="21" fill={body} stroke={rim} strokeWidth="2.5" />
          <circle cx="32" cy="32" r="15" fill="none" stroke="#1e293b" strokeWidth="1.5" />
          <circle cx="32" cy="32" r="6.5" fill={boss} stroke="#1e293b" strokeWidth="1" />
          <circle cx="30" cy="30" r="2" fill="#f8fafc" opacity="0.7" />
        </svg>
      );
    }

    case 'kite':
    case 'seraphina_shield':
    case 'malakor_shield':
    case 'drakath_shield':
    case 'aurelius_shield':
    case 'santa_shield':
    case 'rotmaw_shield':
    case 'morvath_shield':
    case 'tharok_shield':
    case 'sylvara_shield':
    case 'solaris_shield': {
      const body =
        visualKey === 'aurelius_shield'
          ? '#e2e8f0'
          : visualKey === 'santa_shield'
          ? '#b91c1c'
          : visualKey === 'rotmaw_shield'
          ? '#4b5544'
          : visualKey === 'morvath_shield'
          ? '#0f766e'
          : visualKey === 'tharok_shield'
          ? '#1e3a5f'
          : visualKey === 'sylvara_shield'
          ? '#14532d'
          : visualKey === 'solaris_shield'
          ? '#0f172a'
          : visualKey === 'seraphina_shield'
          ? '#334155'
          : visualKey === 'drakath_shield'
          ? '#28141a'
          : visualKey === 'malakor_shield'
          ? '#1c1917'
          : '#475569';
      const trim =
        visualKey === 'seraphina_shield'
          ? '#93c5fd'
          : visualKey === 'santa_shield'
          ? '#f8fafc'
          : visualKey === 'rotmaw_shield'
          ? '#84cc16'
          : visualKey === 'morvath_shield'
          ? '#2dd4bf'
          : visualKey === 'tharok_shield'
          ? '#38bdf8'
          : visualKey === 'sylvara_shield'
          ? '#34d399'
          : visualKey === 'solaris_shield'
          ? '#fbbf24'
          : visualKey === 'aurelius_shield' || visualKey === 'drakath_shield'
          ? '#d4af5a'
          : visualKey === 'malakor_shield'
          ? '#f59e0b'
          : '#c9a04e';
      const crest =
        visualKey === 'santa_shield' || visualKey === 'solaris_shield'
          ? '#fbbf24'
          : visualKey === 'rotmaw_shield'
          ? '#a3e635'
          : visualKey === 'morvath_shield'
          ? '#99f6e4'
          : visualKey === 'tharok_shield'
          ? '#38bdf8'
          : visualKey === 'sylvara_shield'
          ? '#34d399'
          : visualKey === 'aurelius_shield' || visualKey === 'drakath_shield'
          ? '#dc2626'
          : '#e2e8f0';
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M16,12 L48,12 L46,32 L32,56 L18,32 Z" fill={body} stroke={trim} strokeWidth="2.4" />
          <line x1="32" y1="14" x2="32" y2="53" stroke={trim} strokeWidth="2.2" />
          <line x1="19" y1="26" x2="45" y2="26" stroke={trim} strokeWidth="2.2" />
          <circle cx="32" cy="26" r="4.5" fill={crest} stroke="#78561e" strokeWidth="1" />
        </svg>
      );
    }

    case 'heater':
    case 'vaelen_shield':
    case 'ignis_shield': {
      const body =
        visualKey === 'vaelen_shield'
          ? '#1e293b'
          : visualKey === 'ignis_shield'
          ? '#291510'
          : '#272c38';
      const rim =
        visualKey === 'vaelen_shield'
          ? '#e11d48'
          : visualKey === 'ignis_shield'
          ? '#f97316'
          : '#94a3b8';
      const cross =
        visualKey === 'vaelen_shield'
          ? '#f43f5e'
          : visualKey === 'ignis_shield'
          ? '#fb923c'
          : '#c9a04e';
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M15,14 L49,14 L46,34 L32,52 L18,34 Z" fill={body} stroke={rim} strokeWidth="2.2" />
          <line x1="32" y1="16" x2="32" y2="49" stroke={cross} strokeWidth="2" />
          <line x1="19" y1="27" x2="45" y2="27" stroke={cross} strokeWidth="2" />
          <circle cx="32" cy="27" r="4" fill={cross} />
        </svg>
      );
    }

    case 'night_steel':
    case 'brigandine':
    case 'gilded':
    case 'abyssal':
    case 'vaelen_armor':
    case 'seraphina_armor':
    case 'nyxara_armor':
    case 'ignis_armor':
    case 'drakath_armor':
    case 'aurelius_armor':
    case 'santa_armor':
    case 'rotmaw_armor':
    case 'morvath_armor':
    case 'tharok_armor':
    case 'sylvara_armor':
    case 'solaris_armor': {
      const plate =
        visualKey === 'aurelius_armor'
          ? '#e2e8f0'
          : visualKey === 'santa_armor'
          ? '#b91c1c'
          : visualKey === 'rotmaw_armor'
          ? '#4d5c38'
          : visualKey === 'morvath_armor'
          ? '#1e293b'
          : visualKey === 'tharok_armor'
          ? '#243447'
          : visualKey === 'sylvara_armor'
          ? '#14532d'
          : visualKey === 'solaris_armor'
          ? '#0f172a'
          : visualKey === 'gilded'
          ? '#cbd5e1'
          : visualKey === 'seraphina_armor'
          ? '#94a3b8'
          : visualKey === 'nyxara_armor'
          ? '#2e1065'
          : visualKey === 'vaelen_armor'
          ? '#1e293b'
          : visualKey === 'brigandine'
          ? '#272c36'
          : visualKey === 'ignis_armor'
          ? '#291510'
          : visualKey === 'drakath_armor'
          ? '#28191e'
          : visualKey === 'abyssal'
          ? '#1c181d'
          : '#64748b';
      const trim =
        visualKey === 'abyssal'
          ? '#f59e0b'
          : visualKey === 'santa_armor'
          ? '#f8fafc'
          : visualKey === 'rotmaw_armor'
          ? '#84cc16'
          : visualKey === 'morvath_armor'
          ? '#2dd4bf'
          : visualKey === 'tharok_armor'
          ? '#38bdf8'
          : visualKey === 'sylvara_armor'
          ? '#34d399'
          : visualKey === 'solaris_armor'
          ? '#fbbf24'
          : visualKey === 'aurelius_armor' || visualKey === 'gilded' || visualKey === 'drakath_armor'
          ? '#eab308'
          : visualKey === 'seraphina_armor' || visualKey === 'brigandine'
          ? '#60a5fa'
          : visualKey === 'nyxara_armor'
          ? '#c084fc'
          : visualKey === 'vaelen_armor'
          ? '#e11d48'
          : visualKey === 'ignis_armor'
          ? '#f97316'
          : '#c9a04e';
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M10,24 Q14,14 23,16 L24,26 L11,29 Z" fill={plate} stroke={trim} strokeWidth="1.4" />
          <path d="M54,24 Q50,14 41,16 L40,26 L53,29 Z" fill={plate} stroke={trim} strokeWidth="1.4" />
          <path d="M21,15 L43,15 L45,35 L38,50 L26,50 L19,35 Z" fill={plate} stroke={trim} strokeWidth="1.8" />
          <line x1="32" y1="16" x2="32" y2="48" stroke={trim} strokeWidth="1.3" opacity="0.8" />
          <path d="M22,38 L42,38" stroke="#3f2a1d" strokeWidth="3.5" />
          <rect x="29" y="36" width="6" height="4" fill={trim} />
        </svg>
      );
    }

    case 'yew_bow':
    case 'recurve_bow':
    case 'vaelen_bow':
    case 'seraphina_bow':
    case 'nyxara_bow':
    case 'malakor_bow':
    case 'ignis_bow':
    case 'drakath_bow':
    case 'aurelius_bow':
    case 'santa_bow':
    case 'rotmaw_bow':
    case 'morvath_bow':
    case 'tharok_bow':
    case 'sylvara_bow':
    case 'solaris_bow': {
      const limb =
        visualKey === 'aurelius_bow' || visualKey === 'solaris_bow'
          ? '#e5b857'
          : visualKey === 'santa_bow'
          ? '#f8fafc'
          : visualKey === 'rotmaw_bow'
          ? '#84cc16'
          : visualKey === 'morvath_bow'
          ? '#2dd4bf'
          : visualKey === 'tharok_bow'
          ? '#38bdf8'
          : visualKey === 'sylvara_bow'
          ? '#10b981'
          : visualKey === 'seraphina_bow'
          ? '#cbd5e1'
          : visualKey === 'nyxara_bow'
          ? '#a855f7'
          : visualKey === 'ignis_bow'
          ? '#f97316'
          : visualKey === 'drakath_bow'
          ? '#b91c1c'
          : visualKey === 'vaelen_bow'
          ? '#e11d48'
          : visualKey === 'malakor_bow'
          ? '#d97706'
          : visualKey === 'recurve_bow'
          ? '#94a3b8'
          : '#a16207';
      const tip =
        visualKey === 'nyxara_bow'
          ? '#e9d5ff'
          : visualKey === 'santa_bow' || visualKey === 'tharok_bow'
          ? '#38bdf8'
          : visualKey === 'rotmaw_bow'
          ? '#a3e635'
          : visualKey === 'morvath_bow'
          ? '#99f6e4'
          : visualKey === 'sylvara_bow'
          ? '#6ee7b7'
          : visualKey === 'ignis_bow'
          ? '#fdba74'
          : visualKey === 'drakath_bow'
          ? '#fca5a5'
          : visualKey === 'aurelius_bow' || visualKey === 'solaris_bow'
          ? '#fef08a'
          : '#e2e8f0';
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Bowstring */}
          <line x1="20" y1="10" x2="20" y2="54" stroke="#cbd5e1" strokeWidth="1.2" opacity="0.75" />
          {/* Curved Stave */}
          <path
            d="M20,10 Q46,18 46,32 Q46,46 20,54"
            fill="none"
            stroke={limb}
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          {/* Knocked Arrow */}
          <line x1="16" y1="32" x2="54" y2="32" stroke="#e2e8f0" strokeWidth="2" />
          <polygon points="58,32 50,27.5 50,36.5" fill={tip} />
        </svg>
      );
    }

    case 'signet':
    case 'moonstone':
    case 'blood_band':
    case 'vaelen_ring':
    case 'feather':
    case 'nyxara_ring':
    case 'malakor_ring':
    case 'ignis_ring':
    case 'drakath_ring':
    case 'lionheart_crest':
    case 'santa_ring':
    case 'rotmaw_ring':
    case 'morvath_ring':
    case 'tharok_ring':
    case 'sylvara_ring':
    case 'solaris_ring': {
      const band =
        visualKey === 'moonstone' || visualKey === 'feather'
          ? '#cbd5e1'
          : visualKey === 'santa_ring' || visualKey === 'morvath_ring'
          ? '#f8fafc'
          : visualKey === 'blood_band' || visualKey === 'malakor_ring' || visualKey === 'drakath_ring'
          ? '#b45309'
          : visualKey === 'rotmaw_ring'
          ? '#657a49'
          : visualKey === 'tharok_ring'
          ? '#cd7f32'
          : visualKey === 'sylvara_ring'
          ? '#a16207'
          : visualKey === 'solaris_ring'
          ? '#1e1b4b'
          : visualKey === 'nyxara_ring'
          ? '#7c3aed'
          : visualKey === 'vaelen_ring'
          ? '#475569'
          : visualKey === 'ignis_ring'
          ? '#78350f'
          : visualKey === 'lionheart_crest'
          ? '#e5b857'
          : '#94a3b8';
      const gem =
        visualKey === 'moonstone'
          ? '#bae6fd'
          : visualKey === 'santa_ring' || visualKey === 'tharok_ring'
          ? '#38bdf8'
          : visualKey === 'rotmaw_ring'
          ? '#84cc16'
          : visualKey === 'morvath_ring'
          ? '#2dd4bf'
          : visualKey === 'sylvara_ring'
          ? '#34d399'
          : visualKey === 'solaris_ring'
          ? '#fbbf24'
          : visualKey === 'blood_band' || visualKey === 'vaelen_ring' || visualKey === 'drakath_ring'
          ? '#e11d48'
          : visualKey === 'feather'
          ? '#60a5fa'
          : visualKey === 'nyxara_ring'
          ? '#c084fc'
          : visualKey === 'malakor_ring'
          ? '#f59e0b'
          : visualKey === 'ignis_ring'
          ? '#f97316'
          : visualKey === 'lionheart_crest'
          ? '#dc2626'
          : '#475569';
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="36" rx="15" ry="15" fill="none" stroke={band} strokeWidth="5.5" />
          <polygon points="32,12 39,20 32,27 25,20" fill={gem} stroke="#f8fafc" strokeWidth="1" />
        </svg>
      );
    }

    case 'oil':
    case 'elixir':
    case 'tonic': {
      const liquid = visualKey === 'oil' ? '#f97316' : visualKey === 'elixir' ? '#84cc16' : '#38bdf8';
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="27" y="10" width="10" height="7" rx="1.5" fill="#78561e" />
          <path
            d="M26,17 L38,17 L38,24 L47,36 Q49,49 32,52 Q15,49 17,36 L26,24 Z"
            fill="#1e293b"
            stroke="#94a3b8"
            strokeWidth="1.8"
          />
          <path d="M20,38 Q32,34 44,38 Q45,48 32,50 Q19,48 20,38 Z" fill={liquid} opacity="0.88" />
          <path d="M23,28 L20,35" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
        </svg>
      );
    }

    default:
      return null;
  }
};

export const MushroomCapIcon: React.FC<{ className?: string; active?: boolean }> = ({
  className = 'w-5 h-5',
  active = false,
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <path
      d="M26,33 L38,33 L40,54 C40,56 36,57 32,57 C28,57 24,56 24,54 Z"
      fill={active ? '#fef3c7' : '#e7e5e4'}
      stroke="#44403c"
      strokeWidth="2"
    />
    <path
      d="M10,34 C10,16 20,8 32,8 C44,8 54,16 54,34 C46,37 18,37 10,34 Z"
      fill={active ? '#e11d48' : '#be123c'}
      stroke={active ? '#fda4af' : '#4c0519'}
      strokeWidth="2.2"
    />
    <circle cx="24" cy="21" r="3.8" fill="#fef2f2" opacity="0.92" />
    <circle cx="38" cy="18" r="3" fill="#fef2f2" opacity="0.92" />
    <circle cx="44" cy="27" r="2.6" fill="#fef2f2" opacity="0.88" />
    <circle cx="19" cy="28" r="2.3" fill="#fef2f2" opacity="0.88" />
  </svg>
);
