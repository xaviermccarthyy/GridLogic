export type RiskLevel = "Low" | "Moderate" | "High";

export interface WeatherSnapshot {
  windKts: number;
  visibilityMi: number;
  ceilingFt: number;
  condition: string;
}

export interface AirspaceSnapshot {
  classification: string;
  laancRequired: boolean;
  tfrActive: boolean;
}

export interface MissionPlan {
  id: string;
  name: string;
  location: string;
  objective: string;
  altitudeFt: number;
  durationMin: number;
  riskLevel: RiskLevel;
  status: "planned" | "completed";
  latitude: number;
  longitude: number;
  scheduledAt?: string;
  tags?: string[];
}

export interface ChecklistItem {
  id: string;
  label: string;
  status: "pending" | "done";
}

export interface Drone {
  id: string;
  name: string;
  model?: string;
  serial?: string;
}

export interface DroneChecklistState {
  templateId: string;
  preflight: ChecklistItem[];
  inflight: ChecklistItem[];
  postflight: ChecklistItem[];
}

export interface FlightLogEntry {
  id: string;
  date: string;
  location: string;
  latitude?: number;
  longitude?: number;
  durationMin: number;
  notes: string;
}

export interface JobCostEntry {
  id: string;
  client: string;
  jobName: string;
  date: string;
  hours: number;
  rate: number;
  travelCost: number;
  miscCost: number;
  discount: number;
  taxRate: number;
}

export interface ActivityEntry {
  id: string;
  type: "mission" | "log" | "alert" | "system";
  label: string;
  badge?: string;
  timestamp: string;
}

export interface ChecklistTemplate {
  id: string;
  name: string;
  preflight: ChecklistItem[];
  inflight: ChecklistItem[];
  postflight: ChecklistItem[];
}
