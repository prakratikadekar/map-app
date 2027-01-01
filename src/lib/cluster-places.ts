import type { Place } from '@/types/place';

/**
 * Groups saved places that would overlap on screen into a single "cluster" bubble with a
 * count — the Apple Maps behavior. expo-maps has no built-in clustering, so this runs in JS.
 *
 * Overlap is judged by the box each marker is actually *drawn* in (a pin sits above its
 * spot, a count bubble is centered on it), so a pin touching a bubble always joins it.
 *
 * Groups are built hierarchically, from the most zoomed-in level outwards: every zoom
 * level starts from the groups of the level just inside it and only merges further. That
 * guarantees consistency while zooming — zooming in only ever *splits* bubbles, so a pin
 * that's visible on its own at one zoom stays visible at every closer zoom, and never
 * gets swallowed into a different bubble. (Same idea as the supercluster library.)
 *
 * The whole hierarchy is computed once per set of places; each zoom is then a lookup.
 * With a personal app's handful-to-hundreds of places, that's negligible.
 */

export type MapItem =
  | { kind: 'place'; place: Place }
  | {
      kind: 'cluster';
      id: string;
      places: Place[];
      latitude: number;
      longitude: number;
      /** Zoom level at which this cluster first splits apart (for tap-to-expand). */
      expandZoom: number;
    };

/**
 * Below this zoom (roughly "a whole metro area or wider"), pins become plain colored dots:
 * a calm overview. At/above it they're the icon pins, so category is readable by shape
 * and not by color alone (WCAG 1.4.1 — several category colors are close, and color-blind
 * users can't rely on them).
 */
export const DOT_ZOOM = 11;

/** On-screen box a marker occupies, in dp, relative to its map coordinate. */
type Footprint = { left: number; right: number; top: number; bottom: number };

// Sizes match the PNGs from scripts/generate-markers.js (pin 32×40, bubble 28, dot 14).
/** Pins are anchored at their bottom tip, so the whole pin is drawn above its spot. */
const PIN: Footprint = { left: -16, right: 16, top: -40, bottom: 0 };
const DOT: Footprint = { left: -7, right: 7, top: -7, bottom: 7 };
const BUBBLE: Footprint = { left: -14, right: 14, top: -14, bottom: 14 };

const MAX_ZOOM = 19;
/** Zoom is tracked in half-levels (see PlaceMap), so the hierarchy has one level per half. */
const STEPS_PER_ZOOM = 2;
const MAX_LEVEL = MAX_ZOOM * STEPS_PER_ZOOM;

/** Web Mercator "world" coordinates in dp at zoom 0 (the world is 256 dp wide). */
function worldPoint(place: Place) {
  const sin = Math.sin((place.latitude * Math.PI) / 180);
  return {
    x: ((place.longitude + 180) / 360) * 256,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * 256,
  };
}

/** A group of places at one zoom level: indexes into `places`, and their world centroid. */
type Group = { members: number[]; x: number; y: number };

function footprintOf(group: Group, zoom: number): Footprint {
  if (group.members.length > 1) return BUBBLE;
  return zoom < DOT_ZOOM ? DOT : PIN;
}

function overlaps(a: Group, b: Group, zoom: number) {
  const fa = footprintOf(a, zoom);
  const fb = footprintOf(b, zoom);
  const scale = 2 ** zoom;
  // Screen-space offset of b from a, in dp.
  const dx = (b.x - a.x) * scale;
  const dy = (b.y - a.y) * scale;
  return (
    dx + fb.left < fa.right &&
    dx + fb.right > fa.left &&
    dy + fb.top < fa.bottom &&
    dy + fb.bottom > fa.top
  );
}

/** Merges overlapping groups until none overlap. Merged groups move to their centroid. */
function mergeOverlapping(input: Group[], zoom: number, points: { x: number; y: number }[]) {
  const groups = [...input];
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < groups.length && !merged; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        if (!overlaps(groups[i], groups[j], zoom)) continue;
        const members = [...groups[i].members, ...groups[j].members];
        groups[i] = {
          members,
          x: members.reduce((sum, m) => sum + points[m].x, 0) / members.length,
          y: members.reduce((sum, m) => sum + points[m].y, 0) / members.length,
        };
        groups.splice(j, 1);
        merged = true;
        break;
      }
    }
  }
  return groups;
}

/**
 * Builds the clustering for every zoom level and returns a function that gives the map
 * items for a zoom. Call once per set of places (e.g. in a useMemo), then look up freely.
 */
export function buildClusterIndex(places: Place[]): (zoom: number) => MapItem[] {
  const points = places.map(worldPoint);

  // levels[k] = groups at zoom k / STEPS_PER_ZOOM, built from levels[k + 1].
  const levels: Group[][] = new Array(MAX_LEVEL + 1);
  let current: Group[] = points.map((p, i) => ({ members: [i], x: p.x, y: p.y }));
  for (let level = MAX_LEVEL; level >= 0; level--) {
    current = mergeOverlapping(current, level / STEPS_PER_ZOOM, points);
    levels[level] = current;
  }

  // groupSize[k][i] = how many places share place i's group at level k — used to find the
  // first closer level where a cluster splits.
  const groupSize = levels.map((groups) => {
    const sizes = new Array<number>(places.length);
    for (const g of groups) for (const m of g.members) sizes[m] = g.members.length;
    return sizes;
  });

  const itemsByLevel = new Map<number, MapItem[]>();

  return (zoom: number) => {
    const level = Math.max(0, Math.min(MAX_LEVEL, Math.round(zoom * STEPS_PER_ZOOM)));
    const cached = itemsByLevel.get(level);
    if (cached) return cached;

    const items: MapItem[] = levels[level].map(({ members }) => {
      if (members.length === 1) return { kind: 'place', place: places[members[0]] };

      let splitLevel = level + 1;
      while (splitLevel <= MAX_LEVEL && groupSize[splitLevel][members[0]] === members.length) {
        splitLevel++;
      }
      // Places at (nearly) the same spot never separate; cap at the map's max zoom.
      const expandZoom = Math.min(MAX_ZOOM, splitLevel / STEPS_PER_ZOOM);

      const memberPlaces = members.map((m) => places[m]);
      return {
        kind: 'cluster',
        // Stable for the same set of places, so the native marker isn't recreated needlessly.
        id: `cluster:${memberPlaces
          .map((p) => p.id)
          .sort()
          .join(',')}`,
        places: memberPlaces,
        latitude: memberPlaces.reduce((sum, p) => sum + p.latitude, 0) / memberPlaces.length,
        longitude: memberPlaces.reduce((sum, p) => sum + p.longitude, 0) / memberPlaces.length,
        expandZoom,
      };
    });
    itemsByLevel.set(level, items);
    return items;
  };
}
