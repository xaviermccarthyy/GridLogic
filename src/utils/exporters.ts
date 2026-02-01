import JSZip from "jszip";
import type { FlightLogEntry, JobCostEntry, MissionPlan } from "../types";

const downloadFile = (filename: string, content: string, type: string) => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const escapeCsv = (value: string | number | undefined) => {
  if (value === undefined) return "";
  const text = String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
};

export const exportMissionsToCsv = (missions: MissionPlan[]) => {
  const headers = [
    "id",
    "name",
    "location",
    "objective",
    "altitudeFt",
    "durationMin",
    "riskLevel",
    "status",
    "latitude",
    "longitude",
    "scheduledAt",
    "tags",
  ];
  const rows = missions.map((mission) =>
    headers
      .map((key) => {
        const value = (mission as unknown as Record<string, unknown>)[key];
        if (Array.isArray(value)) return escapeCsv(value.join(";"));
        return escapeCsv(value as string | number | undefined);
      })
      .join(",")
  );
  downloadFile("missions.csv", [headers.join(","), ...rows].join("\n"), "text/csv");
};

export const exportMissionsToGeoJson = (missions: MissionPlan[]) => {
  const featureCollection = {
    type: "FeatureCollection",
    features: missions.map((mission) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [mission.longitude, mission.latitude],
      },
      properties: {
        id: mission.id,
        name: mission.name,
        location: mission.location,
        objective: mission.objective,
        altitudeFt: mission.altitudeFt,
        durationMin: mission.durationMin,
        riskLevel: mission.riskLevel,
        status: mission.status,
        scheduledAt: mission.scheduledAt ?? null,
        tags: mission.tags ?? [],
      },
    })),
  };
  downloadFile("missions.geojson", JSON.stringify(featureCollection, null, 2), "application/geo+json");
};

export const exportMissionsToKml = (missions: MissionPlan[]) => {
  const placemarks = missions
    .map((mission) => {
      const description = `<![CDATA[
        <strong>${mission.name}</strong><br/>
        ${mission.location}<br/>
        ${mission.objective}<br/>
        Altitude: ${mission.altitudeFt} ft<br/>
        Duration: ${mission.durationMin} min<br/>
        Risk: ${mission.riskLevel}<br/>
        Status: ${mission.status}<br/>
        Scheduled: ${mission.scheduledAt ?? "N/A"}
      ]]>`;
      return `
      <Placemark>
        <name>${mission.name}</name>
        <description>${description}</description>
        <Point>
          <coordinates>${mission.longitude},${mission.latitude},0</coordinates>
        </Point>
      </Placemark>`;
    })
    .join("\n");

  const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Mission Plans</name>
    ${placemarks}
  </Document>
</kml>`;

  downloadFile("missions.kml", kml, "application/vnd.google-earth.kml+xml");
};

export const exportMissionsToJson = (missions: MissionPlan[]) => {
  downloadFile("missions.json", JSON.stringify(missions, null, 2), "application/json");
};

export const exportMissionsToQgcPlan = (missions: MissionPlan[]) => {
  const home = missions[0]
    ? [missions[0].latitude, missions[0].longitude, missions[0].altitudeFt]
    : [0, 0, 0];

  const items = missions.map((mission, index) => ({
    autoContinue: true,
    command: 16,
    doJumpId: index + 1,
    frame: 3,
    params: [
      0,
      0,
      0,
      null,
      mission.latitude,
      mission.longitude,
      mission.altitudeFt,
    ],
    type: "SimpleItem",
  }));

  const plan = {
    fileType: "Plan",
    geoFence: { circles: [], polygons: [], version: 2 },
    groundStation: "QGroundControl",
    mission: {
      cruiseSpeed: 15,
      firmwareType: 12,
      hoverSpeed: 5,
      items,
      plannedHomePosition: home,
      vehicleType: 2,
      version: 2,
    },
    rallyPoints: { points: [], version: 2 },
    version: 1,
  };

  downloadFile("missions.plan", JSON.stringify(plan, null, 2), "application/json");
};

export const exportMissionsToWaypoints = (missions: MissionPlan[]) => {
  const header = "QGC WPL 110";
  const lines = missions.map((mission, index) => {
    const values = [
      index,
      index === 0 ? 1 : 0,
      3,
      16,
      0,
      0,
      0,
      0,
      mission.latitude,
      mission.longitude,
      mission.altitudeFt,
      1,
    ];
    return values.join("\t");
  });
  downloadFile("missions.waypoints", [header, ...lines].join("\n"), "text/plain");
};

export const exportFlightLogsToCsv = (logs: FlightLogEntry[]) => {
  const headers = ["id", "date", "location", "latitude", "longitude", "durationMin", "notes"];
  const rows = logs.map((log) =>
    headers
      .map((key) => escapeCsv((log as unknown as Record<string, unknown>)[key] as string | number | undefined))
      .join(",")
  );
  downloadFile("flight-logs.csv", [headers.join(","), ...rows].join("\n"), "text/csv");
};

export const exportMissionsToLitchiCsv = (missions: MissionPlan[]) => {
  const headers = [
    "latitude",
    "longitude",
    "altitude(m)",
    "heading(deg)",
    "curvesize(m)",
    "rotationdir",
    "gimbalmode",
    "gimbalpitchangle",
    "actiontype1",
    "actionparam1",
    "actiontype2",
    "actionparam2",
    "actiontype3",
    "actionparam3",
    "actiontype4",
    "actionparam4",
    "actiontype5",
    "actionparam5",
    "altitudemode",
    "speed(m/s)",
    "poi_latitude",
    "poi_longitude",
    "poi_altitude(m)",
    "poi_altitudemode",
    "photo_timeinterval",
    "photo_distinterval",
  ];

  const rows = missions.map((mission) =>
    [
      mission.latitude,
      mission.longitude,
      mission.altitudeFt ? mission.altitudeFt * 0.3048 : 0,
      0,
      0,
      0,
      0,
      0,
      -1,
      0,
      -1,
      0,
      -1,
      0,
      -1,
      0,
      -1,
      0,
      0,
      5,
      0,
      0,
      0,
      0,
      0,
      0,
    ]
      .map((value) => escapeCsv(value))
      .join(",")
  );

  downloadFile("missions-litchi.csv", [headers.join(","), ...rows].join("\n"), "text/csv");
};

export const exportMissionsToWpmlKmz = async (missions: MissionPlan[]) => {
  const now = Date.now();
  const templateKml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:wpml="http://www.dji.com/wpmz/1.0.2">
  <Document>
    <wpml:author>UAS Pilot Hub</wpml:author>
    <wpml:createTime>${now}</wpml:createTime>
    <wpml:updateTime>${now}</wpml:updateTime>
    <Folder>
      <wpml:templateId>0</wpml:templateId>
      <wpml:waylineId>0</wpml:waylineId>
      <wpml:missionConfig>
        <wpml:flyToWaylineMode>safely</wpml:flyToWaylineMode>
        <wpml:finishAction>goHome</wpml:finishAction>
        <wpml:exitOnRCLost>executeLostAction</wpml:exitOnRCLost>
        <wpml:executeRCLostAction>hover</wpml:executeRCLostAction>
        <wpml:globalTransitionalSpeed>12</wpml:globalTransitionalSpeed>
      </wpml:missionConfig>
    </Folder>
  </Document>
</kml>`;

  const placemarks = missions
    .map((mission, index) => {
      const altitude = mission.altitudeFt ? Math.round(mission.altitudeFt * 0.3048) : 50;
      return `
    <Placemark>
      <Point>
        <coordinates>${mission.longitude},${mission.latitude}</coordinates>
      </Point>
      <wpml:index>${index}</wpml:index>
      <wpml:executeHeight>${altitude}</wpml:executeHeight>
      <wpml:waypointSpeed>5</wpml:waypointSpeed>
      <wpml:waypointHeadingParam>
        <wpml:waypointHeadingMode>followBadArc</wpml:waypointHeadingMode>
      </wpml:waypointHeadingParam>
      <wpml:waypointTurnParam>
        <wpml:waypointTurnMode>toPointAndPassWithContinuityCurvature</wpml:waypointTurnMode>
      </wpml:waypointTurnParam>
    </Placemark>`;
    })
    .join("");

  const waylinesWpml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:wpml="http://www.dji.com/wpmz/1.0.2">
  <Document>
    <Folder>
      <wpml:templateId>0</wpml:templateId>
      <wpml:waylineId>0</wpml:waylineId>
      <wpml:autoFlightSpeed>5</wpml:autoFlightSpeed>
      <wpml:executeHeightMode>relativeToStartPoint</wpml:executeHeightMode>
      ${placemarks}
    </Folder>
  </Document>
</kml>`;

  const zip = new JSZip();
  const wpmz = zip.folder("wpmz");
  wpmz?.file("template.kml", templateKml);
  wpmz?.file("waylines.wpml", waylinesWpml);

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "missions-wpml.kmz";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

export const printFlightLogs = (logs: FlightLogEntry[]) => {
  const rows = logs
    .map(
      (log) => `
      <tr>
        <td>${log.date}</td>
        <td>${log.location}</td>
        <td>${log.latitude ?? "—"}, ${log.longitude ?? "—"}</td>
        <td>${log.durationMin} min</td>
        <td>${log.notes}</td>
      </tr>`
    )
    .join("\n");

  const html = `
    <html>
      <head>
        <title>Flight Logs</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; }
          h1 { margin-bottom: 16px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #cbd5f5; padding: 8px; text-align: left; }
          th { background: #f1f5f9; }
        </style>
      </head>
      <body>
        <h1>Flight Logs</h1>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Location</th>
              <th>Coordinates</th>
              <th>Duration</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </body>
    </html>
  `;

  const printWindow = window.open("", "_blank", "noopener,noreferrer");
  if (!printWindow) {
    downloadFile("flight-logs.html", html, "text/html");
    return;
  }
  printWindow.document.write(html);
  printWindow.document.close();
  const triggerPrint = () => {
    printWindow.focus();
    printWindow.print();
  };
  if (printWindow.document.readyState === "complete") {
    setTimeout(triggerPrint, 150);
  } else {
    printWindow.addEventListener("load", () => setTimeout(triggerPrint, 150), { once: true });
  }
};

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);

const calcJobTotals = (job: JobCostEntry) => {
  const subtotal = Math.max(0, job.hours * job.rate + job.travelCost + job.miscCost - job.discount);
  const tax = subtotal * (job.taxRate / 100);
  const total = subtotal + tax;
  return { subtotal, tax, total };
};

export const exportJobCostsToPdf = (jobs: JobCostEntry[]) => {
  const rows = jobs
    .map((job) => {
      const totals = calcJobTotals(job);
      return `
      <tr>
        <td>${job.date}</td>
        <td>${job.client}</td>
        <td>${job.jobName}</td>
        <td>${job.hours.toFixed(2)}</td>
        <td>${formatCurrency(job.rate)}</td>
        <td>${formatCurrency(job.travelCost)}</td>
        <td>${formatCurrency(job.miscCost)}</td>
        <td>${formatCurrency(job.discount)}</td>
        <td>${job.taxRate.toFixed(2)}%</td>
        <td>${formatCurrency(totals.total)}</td>
      </tr>`;
    })
    .join("\n");

  const grandTotal = jobs.reduce((sum, job) => sum + calcJobTotals(job).total, 0);

  const html = `
    <html>
      <head>
        <title>Job Cost Summary</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; }
          h1 { margin-bottom: 12px; }
          p { color: #475569; }
          table { width: 100%; border-collapse: collapse; margin-top: 16px; }
          th, td { border: 1px solid #cbd5f5; padding: 8px; text-align: left; font-size: 12px; }
          th { background: #f1f5f9; }
          tfoot td { font-weight: bold; }
        </style>
      </head>
      <body>
        <h1>Job Cost Summary</h1>
        <p>Generated ${new Date().toLocaleString()}</p>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Client</th>
              <th>Job</th>
              <th>Hours</th>
              <th>Rate</th>
              <th>Travel</th>
              <th>Misc</th>
              <th>Discount</th>
              <th>Tax</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${rows || "<tr><td colspan='10'>No jobs recorded.</td></tr>"}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="9">Grand Total</td>
              <td>${formatCurrency(grandTotal)}</td>
            </tr>
          </tfoot>
        </table>
      </body>
    </html>
  `;

  const printWindow = window.open("", "_blank", "noopener,noreferrer");
  if (!printWindow) {
    downloadFile("job-costs.html", html, "text/html");
    return;
  }
  printWindow.document.write(html);
  printWindow.document.close();
  const triggerPrint = () => {
    printWindow.focus();
    printWindow.print();
  };
  if (printWindow.document.readyState === "complete") {
    setTimeout(triggerPrint, 150);
  } else {
    printWindow.addEventListener("load", () => setTimeout(triggerPrint, 150), { once: true });
  }
};
