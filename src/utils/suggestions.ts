import type { FlightSite } from "../data/flightSites";
import type { FlightLogEntry } from "../types";

const roundCoord = (value: number, digits = 3) => Number(value.toFixed(digits));

const toRadians = (value: number) => (value * Math.PI) / 180;

const distanceKm = (aLat: number, aLng: number, bLat: number, bLng: number) => {
  const dLat = toRadians(bLat - aLat);
  const dLng = toRadians(bLng - aLng);
  const lat1 = toRadians(aLat);
  const lat2 = toRadians(bLat);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
};

export function deriveSuggestedSites(
  logs: FlightLogEntry[],
  currentPosition?: { latitude: number; longitude: number } | null,
  maxSites = 5
): FlightSite[] {
  const buckets = new Map<
    string,
    {
      count: number;
      latitude: number;
      longitude: number;
      name: string;
      lastDate: string;
    }
  >();

  logs
    .filter((log) => Number.isFinite(log.latitude) && Number.isFinite(log.longitude))
    .forEach((log) => {
      const lat = roundCoord(log.latitude as number);
      const lng = roundCoord(log.longitude as number);
      const key = `${lat},${lng}`;
      const current = buckets.get(key);
      if (!current) {
        buckets.set(key, {
          count: 1,
          latitude: lat,
          longitude: lng,
          name: log.location,
          lastDate: log.date,
        });
        return;
      }
      current.count += 1;
      if (log.date > current.lastDate) current.lastDate = log.date;
    });

  const sites = Array.from(buckets.entries()).map(([key, value], index) => {
    const suffix = value.count > 1 ? ` · ${value.count} flights` : "";
    return {
      id: `popular-${key.replace(",", "-")}-${index}`,
      name: `${value.name || "Popular UAS Area"}${suffix}`,
      latitude: value.latitude,
      longitude: value.longitude,
      type: "history" as const,
      count: value.count,
    };
  });

  const sorted = sites.sort((a, b) => {
    if (a.count !== b.count) return b.count - a.count;
    if (currentPosition) {
      const aDist = distanceKm(currentPosition.latitude, currentPosition.longitude, a.latitude, a.longitude);
      const bDist = distanceKm(currentPosition.latitude, currentPosition.longitude, b.latitude, b.longitude);
      if (aDist !== bDist) return aDist - bDist;
    }
    return a.name.localeCompare(b.name);
  });

  return sorted.slice(0, maxSites).map(({ count: _count, ...site }) => site);
}
