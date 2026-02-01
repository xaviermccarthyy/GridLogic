import {
  AirspaceSnapshot,
  ChecklistItem,
  ChecklistTemplate,
  Drone,
  FlightLogEntry,
  MissionPlan,
  WeatherSnapshot,
} from "../types";

export const weatherSnapshot: WeatherSnapshot = {
  windKts: 9,
  visibilityMi: 7,
  ceilingFt: 2800,
  condition: "VFR with scattered clouds",
};

export const airspaceSnapshot: AirspaceSnapshot = {
  classification: "Class G (surface to 700 AGL)",
  laancRequired: false,
  tfrActive: false,
};

export const missionPlans: MissionPlan[] = [];

export const droneFleet: Drone[] = [
  { id: "m30t", name: "Matrice 30T", model: "DJI M30T", serial: "M30T-4821" },
  { id: "m3e", name: "Mavic 3 Enterprise", model: "DJI M3E", serial: "M3E-1195" },
  { id: "p4p", name: "Phantom 4 Pro", model: "DJI P4P", serial: "P4P-3021" },
];

export const preflightChecklist: ChecklistItem[] = [
  { id: "c-1", label: "Verify FAA registration & Remote ID status", status: "done" },
  { id: "c-2", label: "Propellers inspected, no cracks", status: "done" },
  { id: "c-3", label: "Battery health above 85%", status: "pending" },
  { id: "c-4", label: "Controller firmware up to date", status: "pending" },
  { id: "c-5", label: "Emergency landing zone briefed", status: "pending" },
];

export const postflightChecklist: ChecklistItem[] = [
  { id: "p-1", label: "Record total flight time", status: "done" },
  { id: "p-2", label: "Upload imagery to ops drive", status: "pending" },
  { id: "p-3", label: "Inspect airframe for heat or stress", status: "pending" },
];

export const inflightChecklist: ChecklistItem[] = [
  { id: "i-1", label: "Maintain visual line of sight at all times", status: "pending" },
  { id: "i-2", label: "Monitor battery level and voltage warnings", status: "pending" },
  { id: "i-3", label: "Confirm telemetry link quality", status: "pending" },
  { id: "i-4", label: "Maintain separation from people and property", status: "pending" },
  { id: "i-5", label: "Scan for new obstacles and traffic", status: "pending" },
];

export const checklistTemplates: ChecklistTemplate[] = [
  {
    id: "faa-high",
    name: "FAA High Standards",
    preflight: [
      { id: "f-1", label: "Verify Remote ID broadcasting is active", status: "pending" },
      { id: "f-2", label: "Confirm FAA registration on aircraft", status: "pending" },
      { id: "f-3", label: "Review LAANC/airspace authorization", status: "pending" },
      { id: "f-4", label: "Check NOTAMs & TFRs for operating area", status: "pending" },
      { id: "f-5", label: "Verify operating category (over people/night) requirements", status: "pending" },
      { id: "f-6", label: "Assess weather (wind, visibility, ceilings) vs minimums", status: "pending" },
      { id: "f-7", label: "Perform site survey: obstacles, hazards, crowding", status: "pending" },
      { id: "f-8", label: "Inspect propellers, airframe, and payload mount", status: "pending" },
      { id: "f-9", label: "Validate battery health, charge level, and spares", status: "pending" },
      { id: "f-10", label: "Confirm firmware, geofence, and map updates", status: "pending" },
      { id: "f-11", label: "Check compass/IMU status and calibrate if required", status: "pending" },
      { id: "f-12", label: "Verify SD media capacity and data recording settings", status: "pending" },
      { id: "f-13", label: "Set home point, RTH altitude, and geofence limits", status: "pending" },
      { id: "f-14", label: "Brief visual observer & emergency procedures", status: "pending" },
      { id: "f-15", label: "Confirm flight plan, risk assessment, and comms", status: "pending" },
    ],
    inflight: [
      { id: "fi-1", label: "Maintain VLOS and adhere to altitude limits", status: "pending" },
      { id: "fi-2", label: "Monitor battery thresholds and RTH triggers", status: "pending" },
      { id: "fi-3", label: "Watch for manned aircraft and yield right of way", status: "pending" },
      { id: "fi-4", label: "Maintain required stand-off from people/structures", status: "pending" },
      { id: "fi-5", label: "Monitor telemetry link strength and GPS status", status: "pending" },
      { id: "fi-6", label: "Track wind changes and aircraft drift", status: "pending" },
      { id: "fi-7", label: "Confirm payload operation and data capture quality", status: "pending" },
      { id: "fi-8", label: "Avoid moving vehicles and unplanned overflight", status: "pending" },
      { id: "fi-9", label: "Execute lost-link/abort plan if conditions degrade", status: "pending" },
      { id: "fi-10", label: "Log any anomalies or deviations in real time", status: "pending" },
    ],
    postflight: [
      { id: "fp-1", label: "Record flight time and battery cycles", status: "pending" },
      { id: "fp-2", label: "Log anomalies, incidents, or deviations", status: "pending" },
      { id: "fp-3", label: "Secure data and upload mission artifacts", status: "pending" },
      { id: "fp-4", label: "Inspect airframe, props, and payload for damage", status: "pending" },
      { id: "fp-5", label: "Confirm Remote ID log retention", status: "pending" },
      { id: "fp-6", label: "Recharge, label, and store batteries safely", status: "pending" },
      { id: "fp-7", label: "Debrief crew and update maintenance notes", status: "pending" },
      { id: "fp-8", label: "Report safety issues per company/FAA policy", status: "pending" },
    ],
  },
  {
    id: "standard",
    name: "Standard Ops",
    preflight: preflightChecklist,
    inflight: inflightChecklist,
    postflight: postflightChecklist,
  },
  {
    id: "night",
    name: "Night Operations",
    preflight: [
      { id: "n-1", label: "Confirm anti-collision lighting enabled", status: "pending" },
      { id: "n-2", label: "Verify night waiver on file", status: "pending" },
      { id: "n-3", label: "Brief visual observer on night protocols", status: "pending" },
      { id: "n-4", label: "Check battery temperature tolerance", status: "pending" },
    ],
    inflight: [
      { id: "ni-1", label: "Confirm anti-collision lighting remains visible", status: "pending" },
      { id: "ni-2", label: "Maintain tighter obstacle clearance", status: "pending" },
      { id: "ni-3", label: "Monitor glare and situational awareness", status: "pending" },
    ],
    postflight: [
      { id: "np-1", label: "Inspect lighting modules for heat", status: "pending" },
      { id: "np-2", label: "Log night flight time separately", status: "pending" },
    ],
  },
  {
    id: "industrial",
    name: "Industrial Inspection",
    preflight: [
      { id: "i-1", label: "Confirm lockout/tagout clearance", status: "pending" },
      { id: "i-2", label: "Verify no overhead crane activity", status: "pending" },
      { id: "i-3", label: "Set exclusion zone perimeter", status: "pending" },
      { id: "i-4", label: "Confirm thermal camera calibration", status: "pending" },
    ],
    inflight: [
      { id: "ii-1", label: "Maintain standoff from critical infrastructure", status: "pending" },
      { id: "ii-2", label: "Confirm thermal feed quality and focus", status: "pending" },
      { id: "ii-3", label: "Monitor RF interference and signal health", status: "pending" },
    ],
    postflight: [
      { id: "ip-1", label: "Upload inspection imagery to asset system", status: "pending" },
      { id: "ip-2", label: "Debrief anomalies with site lead", status: "pending" },
    ],
  },
];

export const recentLogs: FlightLogEntry[] = [];
