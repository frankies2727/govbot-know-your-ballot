import raw from '../data/berwyn-2027/blocks.json';

// Berwyn drawn as its city blocks (the Census Bureau's 2020 blocks, scripts/city-maps.mjs
// blocksOf), each in one of eight colours, with the streets between them in navy: a street
// map of the city. Fixed colours, the same in both themes.
const PALETTE = ['#1F6FB2', '#4FA3E0', '#A8DAF5', '#7FD6E6', '#F28A2E', '#F6B26B', '#F8D25C', '#FBE7A6'];
const STREET = '#0B1D33';
interface Blocks { width: number; height: number; bbox: [number, number, number, number]; kx: number; ky: number; outline: string; blocks: string[] }
const map = raw as Blocks;

export function BerwynMap({ at, className = '' }: { at?: { lat: number; lng: number } | null; className?: string }) {
  const { width, height, bbox, kx, ky } = map;
  const pin = at && { x: (at.lng - bbox[0]) * kx, y: (bbox[3] - at.lat) * ky };
  return (
    <svg viewBox={`-20 -20 ${width + 40} ${height + 40}`} className={`kyb-map ${className}`} role="img" aria-label={pin ? 'Street map of Berwyn, with your location marked' : 'Street map of Berwyn'}>
      <path d={map.outline} fill={STREET} stroke={STREET} strokeWidth="10" strokeLinejoin="round" />
      {map.blocks.map((d, i) => d && <path key={i} d={d} fill={PALETTE[i]} stroke={STREET} strokeWidth="1.6" strokeLinejoin="round" />)}
      <path d={map.outline} fill="none" stroke="var(--bw-gold)" strokeWidth="3" strokeLinejoin="round" />
      {pin && (
        <g transform={`translate(${pin.x.toFixed(0)} ${pin.y.toFixed(0)})`}>
          <circle r="34" fill="#E23838" opacity="0.4" className="kyb-pin-ring" />
          <circle r="16" fill="#E23838" stroke="#FFFFFF" strokeWidth="5" />
        </g>
      )}
    </svg>
  );
}
