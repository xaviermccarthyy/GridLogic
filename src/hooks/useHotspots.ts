import { useEffect, useState } from "react";
import type { FlightSite } from "../data/flightSites";
import type { GeoPosition } from "./useGeolocation";
import { apiRequest } from "../utils/api";

interface HotspotResponse {
  hotspots: FlightSite[];
}

export function useHotspots(token: string | null, position: GeoPosition | null) {
  const [hotspots, setHotspots] = useState<FlightSite[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  useEffect(() => {
    if (!position) {
      setHotspots([]);
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    let attempts = 0;
    const fetchHotspots = async () => {
      try {
        const params = new URLSearchParams({
          lat: position.latitude.toFixed(5),
          lng: position.longitude.toFixed(5),
          radiusKm: "25",
          limit: "20",
          source: "all",
        });
        const data = await apiRequest<HotspotResponse>(
          `/api/hotspots?${params.toString()}`,
          { signal: controller.signal },
          token ?? undefined
        );
        setHotspots(data.hotspots ?? []);
        setLastUpdated(new Date().toISOString());
        setError(null);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        attempts += 1;
        if (attempts <= 1) {
          setTimeout(fetchHotspots, 1500);
          return;
        }
        setHotspots([]);
        setError("Unable to load community hotspots.");
      }
    };

    fetchHotspots();
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [token, position?.latitude, position?.longitude]);

  return { hotspots, hotspotsError: error, hotspotsUpdatedAt: lastUpdated };
}
