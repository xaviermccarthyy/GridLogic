const LOCATION_QUEUE_KEY = "uas-pilot-location-queue";

export interface QueuedLocationLog {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  timestamp: string;
}

const readQueue = (): QueuedLocationLog[] => {
  const raw = localStorage.getItem(LOCATION_QUEUE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as QueuedLocationLog[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeQueue = (queue: QueuedLocationLog[]) => {
  localStorage.setItem(LOCATION_QUEUE_KEY, JSON.stringify(queue));
};

export const enqueueLocationLog = (entry: QueuedLocationLog) => {
  const queue = readQueue();
  queue.push(entry);
  writeQueue(queue.slice(-200));
};

export const flushLocationQueue = async (token: string | null) => {
  if (!token) return 0;
  const queue = readQueue();
  if (!queue.length) return 0;

  const remaining: QueuedLocationLog[] = [];
  let sent = 0;

  for (const entry of queue) {
    try {
      const response = await fetch("/api/locations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          latitude: entry.latitude,
          longitude: entry.longitude,
          accuracy: entry.accuracy,
        }),
      });
      if (!response.ok) {
        remaining.push(entry);
      } else {
        sent += 1;
      }
    } catch {
      remaining.push(entry);
    }
  }

  writeQueue(remaining);
  return sent;
};
