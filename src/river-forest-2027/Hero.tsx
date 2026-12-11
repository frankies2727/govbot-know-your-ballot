import { StateMap } from '../Hero';
import raw from '../data/river-forest-2027/outline.json';
import type { Outline } from '../types';

const COLORS = { fill: ['var(--rf-green)', '#2F7560', 'var(--rf-green)'] as [string, string, string], stroke: 'var(--rf-gold)', pin: 'var(--rf-river)', pinStroke: '#FFFFFF' };

/** River Forest's voting precincts, in forest green, outlined in gold. */
export function RiverForestMap({ at, className }: { at?: { lat: number; lng: number } | null; className?: string }) {
  return <StateMap outline={raw as Outline} name="River Forest’s voting precincts" colors={COLORS} id="rf" at={at} className={className} strokeWidth={1.5} />;
}
