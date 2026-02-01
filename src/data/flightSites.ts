export interface FlightSite {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  type: "training" | "inspection" | "survey" | "community" | "history";
}

export const suggestedSites: FlightSite[] = [
  {
    id: "site-1",
    name: "Mesa Training Field",
    latitude: 33.4175,
    longitude: -111.8004,
    type: "training",
  },
  {
    id: "site-2",
    name: "Ridgeway Corridor",
    latitude: 33.4582,
    longitude: -111.9745,
    type: "survey",
  },
  {
    id: "site-3",
    name: "West Yard Inspection Zone",
    latitude: 33.4708,
    longitude: -111.9012,
    type: "inspection",
  },
];
