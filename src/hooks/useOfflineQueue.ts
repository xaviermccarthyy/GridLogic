import { useEffect, useState } from "react";
import { flushLocationQueue } from "../utils/offlineQueue";

export function useOfflineQueue(token: string | null) {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [lastSyncCount, setLastSyncCount] = useState(0);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!isOnline || !token) return;
    flushLocationQueue(token).then((count) => {
      if (count > 0) setLastSyncCount(count);
    });
  }, [isOnline, token]);

  return { isOnline, lastSyncCount };
}
