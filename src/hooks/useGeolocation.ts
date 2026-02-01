import { useEffect, useRef, useState } from "react";
import { enqueueLocationLog } from "../utils/offlineQueue";

export interface GeoPosition {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

interface GeoOptions {
  token?: string | null;
  enableLogging?: boolean;
}

export function useGeolocation(options: GeoOptions = {}) {
  const [position, setPosition] = useState<GeoPosition | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lastSentRef = useRef(0);
  const { token, enableLogging } = options;

  const sendLocationLog = (nextPosition: GeoPosition) => {
    if (!enableLogging || !token) return;
    const now = Date.now();
    if (now - lastSentRef.current < 30000) return;
    if (!navigator.onLine) {
      enqueueLocationLog({
        latitude: nextPosition.latitude,
        longitude: nextPosition.longitude,
        accuracy: nextPosition.accuracy ?? null,
        timestamp: new Date().toISOString(),
      });
      lastSentRef.current = now;
      return;
    }
    fetch("/api/locations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        latitude: nextPosition.latitude,
        longitude: nextPosition.longitude,
        accuracy: nextPosition.accuracy,
      }),
    }).catch(() => {
      enqueueLocationLog({
        latitude: nextPosition.latitude,
        longitude: nextPosition.longitude,
        accuracy: nextPosition.accuracy ?? null,
        timestamp: new Date().toISOString(),
      });
    });
    lastSentRef.current = now;
  };

  useEffect(() => {
    if (!navigator.geolocation) {
      setError("Geolocation not supported in this browser.");
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setPosition({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setError(null);

        sendLocationLog({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => {
        setError(err.message);
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [enableLogging, token]);

  useEffect(() => {
    if (position) {
      sendLocationLog(position);
    }
  }, [position, enableLogging, token]);

  return { position, error };
}
