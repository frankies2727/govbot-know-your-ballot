import { StateMap } from '../Hero';
import raw from '../data/berwyn-2027/outline.json';
import type { Outline } from '../types';

const COLORS = { fill: ['var(--bw-brick)', '#A0463F', 'var(--bw-brick)'] as [string, string, string], stroke: 'var(--bw-gold)', pin: 'var(--bw-teal)', pinStroke: '#FFFFFF' };

/** Berwyn (its voting precincts once Cook County's GIS gives them), in bungalow brick, outlined in gold. */
export function BerwynMap({ at, className }: { at?: { lat: number; lng: number } | null; className?: string }) {
  return <StateMap outline={raw as Outline} name="Map of Berwyn" colors={COLORS} id="bw" at={at} className={className} strokeWidth={1.5} />;
}
