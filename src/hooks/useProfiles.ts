import { useMemo, useState } from "react";
import { readProfiles, writeProfiles } from "../utils/storage";
import { droneFleet } from "../data/mockData";
import type { ActivityEntry, Drone, DroneChecklistState, FlightLogEntry, MissionPlan } from "../types";

export interface PilotProfile {
  id: string;
  name: string;
  missions: MissionPlan[];
  flightLogs: FlightLogEntry[];
  activity: ActivityEntry[];
  drones: Drone[];
  droneChecklists: Record<string, DroneChecklistState>;
}

interface ProfilesState {
  activeProfileId: string;
  profiles: PilotProfile[];
}

const STORAGE_KEY = "uas-pilot-profiles";

const fallbackState: ProfilesState = {
  activeProfileId: "default",
  profiles: [
    {
      id: "default",
      name: "Primary Pilot",
      missions: [],
      flightLogs: [],
      activity: [],
      drones: droneFleet.map((drone) => ({ ...drone })),
      droneChecklists: {},
    },
  ],
};

const withDefaults = (profile: PilotProfile & { missionState?: Record<string, "planned" | "completed"> }) => {
  const baseMissions = profile.missions?.length ? profile.missions : [];
  return {
    ...profile,
    missions: baseMissions,
    flightLogs: profile.flightLogs?.length ? profile.flightLogs : [],
    activity: profile.activity ?? [],
    drones: profile.drones?.length ? profile.drones : droneFleet.map((drone) => ({ ...drone })),
    droneChecklists: profile.droneChecklists ?? {},
  };
};

function loadState(): ProfilesState {
  const raw = readProfiles();
  if (!raw) return fallbackState;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed[STORAGE_KEY] === "string") {
      const state = JSON.parse(parsed[STORAGE_KEY] as string) as ProfilesState;
      if (state.profiles?.length) {
        return {
          ...state,
          profiles: state.profiles.map((profile) => withDefaults(profile as PilotProfile & { missionState?: Record<string, "planned" | "completed"> })),
        };
      }
    }
    return fallbackState;
  } catch (error) {
    console.error("[Storage] Failed to parse profiles data, using defaults:", error);
    return fallbackState;
  }
}

function saveState(state: ProfilesState) {
  const raw = readProfiles();
  const data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  data[STORAGE_KEY] = JSON.stringify(state);
  writeProfiles(JSON.stringify(data));
}

export function useProfiles() {
  const [state, setState] = useState<ProfilesState>(loadState);

  const activeProfile = useMemo(
    () => state.profiles.find((profile) => profile.id === state.activeProfileId) ?? state.profiles[0],
    [state.activeProfileId, state.profiles]
  );

  const setActiveProfile = (id: string) => {
    const next = { ...state, activeProfileId: id };
    setState(next);
    saveState(next);
  };

  const addProfile = (name: string) => {
    const id = name.toLowerCase().replace(/\s+/g, "-") + `-${Date.now()}`;
    const next = {
      ...state,
      activeProfileId: id,
      profiles: [
        ...state.profiles,
        {
          id,
          name,
          missions: [],
          flightLogs: [],
          activity: [],
          drones: droneFleet.map((drone) => ({ ...drone })),
          droneChecklists: {},
        },
      ],
    };
    setState(next);
    saveState(next);
  };

  const updateDroneChecklist = (droneId: string, checklist: DroneChecklistState) => {
    if (!activeProfile) return;
    const profiles = state.profiles.map((profile) => {
      if (profile.id !== activeProfile.id) return profile;
      return {
        ...profile,
        droneChecklists: {
          ...profile.droneChecklists,
          [droneId]: checklist,
        },
      };
    });
    const next = { ...state, profiles };
    setState(next);
    saveState(next);
  };

  const addDrone = (drone: Drone) => {
    if (!activeProfile) return;
    const profiles = state.profiles.map((profile) => {
      if (profile.id !== activeProfile.id) return profile;
      return {
        ...profile,
        drones: [drone, ...profile.drones],
      };
    });
    const next = { ...state, profiles };
    setState(next);
    saveState(next);
  };

  const updateDrone = (droneId: string, updates: Partial<Drone>) => {
    if (!activeProfile) return;
    const profiles = state.profiles.map((profile) => {
      if (profile.id !== activeProfile.id) return profile;
      return {
        ...profile,
        drones: profile.drones.map((drone) =>
          drone.id === droneId ? { ...drone, ...updates } : drone
        ),
      };
    });
    const next = { ...state, profiles };
    setState(next);
    saveState(next);
  };

  const removeDrone = (droneId: string) => {
    if (!activeProfile) return;
    const profiles = state.profiles.map((profile) => {
      if (profile.id !== activeProfile.id) return profile;
      const { [droneId]: _removed, ...restChecklists } = profile.droneChecklists ?? {};
      return {
        ...profile,
        drones: profile.drones.filter((drone) => drone.id !== droneId),
        droneChecklists: restChecklists,
      };
    });
    const next = { ...state, profiles };
    setState(next);
    saveState(next);
  };

  const addActivity = (entry: ActivityEntry) => {
    if (!activeProfile) return;
    const profiles = state.profiles.map((profile) => {
      if (profile.id !== activeProfile.id) return profile;
      return {
        ...profile,
        activity: [entry, ...profile.activity].slice(0, 100),
      };
    });
    const next = { ...state, profiles };
    setState(next);
    saveState(next);
  };

  const updateMissionStatus = (missionId: string, status: "planned" | "completed") => {
    if (!activeProfile) return;
    const profiles = state.profiles.map((profile) => {
      if (profile.id !== activeProfile.id) return profile;
      const target = profile.missions.find((mission) => mission.id === missionId);
      const activityEntry: ActivityEntry | null = target
        ? {
            id: crypto.randomUUID(),
            type: "mission",
            label: `${target.name} marked ${status}`,
            badge: status === "completed" ? "Completed" : "Planned",
            timestamp: new Date().toISOString(),
          }
        : null;
      return {
        ...profile,
        missions: profile.missions.map((mission) =>
          mission.id === missionId ? { ...mission, status } : mission
        ),
        activity: activityEntry
          ? [activityEntry, ...profile.activity].slice(0, 100)
          : profile.activity,
      };
    });
    const next = { ...state, profiles };
    setState(next);
    saveState(next);
  };

  const addMission = (mission: MissionPlan) => {
    if (!activeProfile) return;
    const profiles = state.profiles.map((profile) => {
      if (profile.id !== activeProfile.id) return profile;
      const activityEntry: ActivityEntry = {
        id: crypto.randomUUID(),
        type: "mission",
        label: `Planned ${mission.name}`,
        badge: mission.riskLevel,
        timestamp: new Date().toISOString(),
      };
      return {
        ...profile,
        missions: [mission, ...profile.missions],
        activity: [activityEntry, ...profile.activity].slice(0, 100),
      };
    });
    const next = { ...state, profiles };
    setState(next);
    saveState(next);
  };

  const addFlightLog = (log: FlightLogEntry) => {
    if (!activeProfile) return;
    const profiles = state.profiles.map((profile) => {
      if (profile.id !== activeProfile.id) return profile;
      const activityEntry: ActivityEntry = {
        id: crypto.randomUUID(),
        type: "log",
        label: `Logged flight at ${log.location}`,
        badge: `${log.durationMin} min`,
        timestamp: new Date().toISOString(),
      };
      return {
        ...profile,
        flightLogs: [log, ...profile.flightLogs],
        activity: [activityEntry, ...profile.activity].slice(0, 100),
      };
    });
    const next = { ...state, profiles };
    setState(next);
    saveState(next);
  };

  return {
    profiles: state.profiles,
    activeProfile,
    setActiveProfile,
    addProfile,
    updateMissionStatus,
    addMission,
    addFlightLog,
    addActivity,
    updateDroneChecklist,
    addDrone,
    updateDrone,
    removeDrone,
  };
}
