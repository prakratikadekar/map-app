import type { Place } from '@/types/place';

/**
 * Groups saved places that would overlap on screen at the current zoom into a single
 * "cluster" bubble with a count — the Apple Maps behavior. expo-maps has no built-in
 * clustering, so this runs in JS: project every place to screen-space points at the
 * current zoom, then greedily merge anything within CLUSTER_RADIUS_DP of each other.
 * With a personal app's handful-to-hundreds of places, the O(n²) pass is negligible.
 */

export type MapItem =
  | { kind: 'place'; place: Place }
  | {
      kind: 'cluster';
      id: string;
      places: Place[];
      latitude: number;
      longitude: number;
      /** Zoom level at which this cluster's places stop overlapping (for tap-to-expand). */
      expandZoom: number;
    };

/** Two pins closer than this many dp on screen get merged. Roughly a pin's width. */
const CLUSTER_RADIUS_DP = 36;
const MAX_ZOOM = 19;

/** Web Mercator "world" coordinates in dp at zoom 0 (the world is 256 dp wide). */
function worldPoint(place: Place) {
  const sin = Math.sin((place.latitude * Math.PI) / 180);
  return {
    x: ((place.longitude + 180) / 360) * 256,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * 256,
  };
}

export function clusterPlaces(
  places: Place[],
  zoom: number,
  radiusDp: number = CLUSTER_RADIUS_DP,
): MapItem[] {
  const scale = 2 ** zoom;
  const points = places.map((place) => ({ place, ...worldPoint(place) }));
  const used = new Set<number>();
  const items: MapItem[] = [];

  for (let i = 0; i < points.length; i++) {
    if (used.has(i)) continue;
    used.add(i);
    const members = [points[i]];
    for (let j = i + 1; j < points.length; j++) {
      if (used.has(j)) continue;
      const dx = (points[j].x - points[i].x) * scale;
      const dy = (points[j].y - points[i].y) * scale;
      if (Math.hypot(dx, dy) < radiusDp) {
        used.add(j);
        members.push(points[j]);
      }
    }

    if (members.length === 1) {
      items.push({ kind: 'place', place: members[0].place });
      continue;
    }

    // Zoom in until the farthest-apart pair is comfortably more than a pin apart. Places
    // at (nearly) the same spot can't ever separate, so cap at the map's max zoom.
    let maxWorldDistance = 0;
    for (const a of members) {
      for (const b of members) {
        maxWorldDistance = Math.max(maxWorldDistance, Math.hypot(a.x - b.x, a.y - b.y));
      }
    }
    const expandZoom =
      maxWorldDistance > 0
        ? Math.min(MAX_ZOOM, Math.log2((CLUSTER_RADIUS_DP * 2) / maxWorldDistance))
        : MAX_ZOOM;

    const memberPlaces = members.map((m) => m.place);
    items.push({
      kind: 'cluster',
      // Stable for the same set of places, so the native marker isn't recreated needlessly.
      id: `cluster:${memberPlaces
        .map((p) => p.id)
        .sort()
        .join(',')}`,
      places: memberPlaces,
      latitude: memberPlaces.reduce((sum, p) => sum + p.latitude, 0) / memberPlaces.length,
      longitude: memberPlaces.reduce((sum, p) => sum + p.longitude, 0) / memberPlaces.length,
      expandZoom: Math.max(expandZoom, zoom + 1),
    });
  }

  return items;
}
