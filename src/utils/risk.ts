import { AirspaceSnapshot, WeatherSnapshot, RiskLevel } from "../types";

export function assessRisk(weather: WeatherSnapshot, airspace: AirspaceSnapshot): RiskLevel {
  const windScore = weather.windKts >= 15 ? 2 : weather.windKts >= 10 ? 1 : 0;
  const ceilingScore = weather.ceilingFt < 1500 ? 2 : weather.ceilingFt < 2500 ? 1 : 0;
  const visibilityScore = weather.visibilityMi < 3 ? 2 : weather.visibilityMi < 5 ? 1 : 0;
  const tfrScore = airspace.tfrActive ? 3 : 0;
  const laancScore = airspace.laancRequired ? 1 : 0;

  const total = windScore + ceilingScore + visibilityScore + tfrScore + laancScore;

  if (total >= 5) return "High";
  if (total >= 3) return "Moderate";
  return "Low";
}
