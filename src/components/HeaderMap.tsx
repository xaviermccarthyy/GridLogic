import { useEffect, useRef, useState } from "react";
import Map from "@arcgis/core/Map";
import MapView from "@arcgis/core/views/MapView";
import GraphicsLayer from "@arcgis/core/layers/GraphicsLayer";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import Graphic from "@arcgis/core/Graphic";
import Point from "@arcgis/core/geometry/Point";
import SimpleMarkerSymbol from "@arcgis/core/symbols/SimpleMarkerSymbol";
import SimpleFillSymbol from "@arcgis/core/symbols/SimpleFillSymbol";
import SimpleLineSymbol from "@arcgis/core/symbols/SimpleLineSymbol";
import Legend from "@arcgis/core/widgets/Legend";
import type { FlightLogEntry, MissionPlan } from "../types";
import type { GeoPosition } from "../hooks/useGeolocation";
import type { FlightSite } from "../data/flightSites";
import {
  FAA_FACILITY_LAYER_URL,
  FAA_FRIA_LAYER_URL,
  FAA_NSUFR_LAYER_URL,
  FAA_PART_TIME_NSUFR_LAYER_URL,
  FAA_RECREATIONAL_FIXED_SITES_LAYER_URL,
  FAA_CLASS_D_AIRSPACE_LAYER_URL,
  FAA_NSUFR_DOD_LAYER_URL,
  FAA_PROHIBITED_AREAS_LAYER_URL,
} from "../data/airspaceLayers";

interface HeaderMapProps {
  missions: MissionPlan[];
  flightLogs?: FlightLogEntry[];
  currentPosition?: GeoPosition | null;
  suggestedSites?: FlightSite[];
  theme?: "light" | "dark";
  onLogSelect?: (logId: string) => void;
  hotspotsUpdatedAt?: string | null;
  userId?: string;
}

export function HeaderMap({
  missions,
  flightLogs = [],
  currentPosition,
  suggestedSites = [],
  theme = "light",
  onLogSelect,
  hotspotsUpdatedAt,
  userId,
}: HeaderMapProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<MapView | null>(null);
  const graphicsLayerRef = useRef<GraphicsLayer | null>(null);
  const layerRefs = useRef<Record<string, FeatureLayer | null>>({});
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showLayers, setShowLayers] = useState(false);
  const hasCenteredOnUserRef = useRef(false);
  const [layerVisibility, setLayerVisibility] = useState(() => {
    const defaults = {
      facility: true,
      nsufr: true,
      ptNsufr: true,
      dodNsufr: true,
      prohibited: true,
      fria: true,
      fixedSites: true,
      classD: false,
    };
    try {
      const key = `uas-pilot-layer-prefs-overview-${userId ?? "anon"}`;
      const raw = window.localStorage.getItem(key);
      if (!raw) return defaults;
      return { ...defaults, ...(JSON.parse(raw) as Partial<typeof defaults>) };
    } catch {
      return defaults;
    }
  });

  useEffect(() => {
    if (!userId) return;
    const defaults = {
      facility: true,
      nsufr: true,
      ptNsufr: true,
      dodNsufr: true,
      prohibited: true,
      fria: true,
      fixedSites: true,
      classD: false,
    };
    try {
      const key = `uas-pilot-layer-prefs-overview-${userId}`;
      const raw = window.localStorage.getItem(key);
      if (!raw) return;
      setLayerVisibility({ ...defaults, ...(JSON.parse(raw) as Partial<typeof defaults>) });
    } catch {
      // ignore storage errors
    }
  }, [userId]);

  useEffect(() => {
    const handleChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleChange);
    return () => document.removeEventListener("fullscreenchange", handleChange);
  }, []);

  const toggleFullscreen = () => {
    const node = wrapperRef.current;
    if (!node) return;
    if (!document.fullscreenElement) {
      void node.requestFullscreen();
    } else {
      void document.exitFullscreen();
    }
  };

  useEffect(() => {
    if (!mapRef.current || viewRef.current) return;

    const layer = new GraphicsLayer();
    graphicsLayerRef.current = layer;
    const facilityLayer = new FeatureLayer({
      url: FAA_FACILITY_LAYER_URL,
      opacity: 0.45,
      title: "FAA UAS Facility Map",
      renderer: {
        type: "simple",
        symbol: new SimpleFillSymbol({
          color: [59, 130, 246, 0.12],
          outline: new SimpleLineSymbol({ color: [37, 99, 235, 0.8], width: 0.6 }),
        }),
      },
      visible: layerVisibility.facility,
      outFields: ["*"],
      popupEnabled: true,
      popupTemplate: {
        title: "{expression/facilityName}",
        expressionInfos: [
          {
            name: "facilityName",
            title: "Facility",
            expression:
              "IIF(!IsEmpty($feature.APT1_NAME), $feature.APT1_NAME, " +
              "IIF(!IsEmpty($feature.APT2_NAME), $feature.APT2_NAME, " +
              "IIF(!IsEmpty($feature.APT3_NAME), $feature.APT3_NAME, " +
              "IIF(!IsEmpty($feature.APT4_NAME), $feature.APT4_NAME, " +
              "IIF(!IsEmpty($feature.APT5_NAME), $feature.APT5_NAME, 'FAA UAS Facility')))))",
          },
        ],
        content: [
          {
            type: "fields",
            fieldInfos: [
              { fieldName: "CEILING", label: "UAS Facility Ceiling" },
              { fieldName: "UNIT", label: "Ceiling Unit" },
              { fieldName: "MAP_EFF", label: "Effective Date" },
              { fieldName: "LAST_EDIT", label: "Last Edited" },
              { fieldName: "REGION", label: "Region" },
              { fieldName: "AIRSPACE_1", label: "Airspace 1" },
              { fieldName: "AIRSPACE_2", label: "Airspace 2" },
              { fieldName: "AIRSPACE_3", label: "Airspace 3" },
              { fieldName: "AIRSPACE_4", label: "Airspace 4" },
              { fieldName: "AIRSPACE_5", label: "Airspace 5" },
              { fieldName: "APT1_NAME", label: "Airport 1" },
              { fieldName: "APT1_ICAO", label: "Airport 1 ICAO" },
              { fieldName: "APT1_FAAID", label: "Airport 1 FAA ID" },
              { fieldName: "APT1_LAANC", label: "Airport 1 LAANC" },
              { fieldName: "APT2_NAME", label: "Airport 2" },
              { fieldName: "APT2_ICAO", label: "Airport 2 ICAO" },
              { fieldName: "APT2_FAAID", label: "Airport 2 FAA ID" },
              { fieldName: "APT2_LAANC", label: "Airport 2 LAANC" },
              { fieldName: "APT3_NAME", label: "Airport 3" },
              { fieldName: "APT3_ICAO", label: "Airport 3 ICAO" },
              { fieldName: "APT3_FAAID", label: "Airport 3 FAA ID" },
              { fieldName: "APT3_LAANC", label: "Airport 3 LAANC" },
              { fieldName: "APT4_NAME", label: "Airport 4" },
              { fieldName: "APT4_ICAO", label: "Airport 4 ICAO" },
              { fieldName: "APT4_FAAID", label: "Airport 4 FAA ID" },
              { fieldName: "APT4_LAANC", label: "Airport 4 LAANC" },
              { fieldName: "APT5_NAME", label: "Airport 5" },
              { fieldName: "APT5_ICAO", label: "Airport 5 ICAO" },
              { fieldName: "APT5_FAAID", label: "Airport 5 FAA ID" },
              { fieldName: "APT5_LAANC", label: "Airport 5 LAANC" }
            ],
          },
        ],
      },
    });

    const nsufrLayer = new FeatureLayer({
      url: FAA_NSUFR_LAYER_URL,
      opacity: 0.55,
      title: "National Security UAS Flight Restrictions",
      renderer: {
        type: "simple",
        symbol: new SimpleFillSymbol({
          color: [239, 68, 68, 0.2],
          outline: new SimpleLineSymbol({ color: [185, 28, 28, 0.9], width: 0.8 }),
        }),
      },
      visible: layerVisibility.nsufr,
      outFields: ["*"],
      popupEnabled: true,
    });

    const friaLayer = new FeatureLayer({
      url: FAA_FRIA_LAYER_URL,
      opacity: 0.5,
      title: "FAA-Recognized Identification Areas (FRIA)",
      renderer: {
        type: "simple",
        symbol: new SimpleFillSymbol({
          color: [59, 130, 246, 0.18],
          outline: new SimpleLineSymbol({ color: [29, 78, 216, 0.9], width: 0.8 }),
        }),
      },
      visible: layerVisibility.fria,
      outFields: ["*"],
      popupEnabled: true,
    });

    const partTimeNsufrLayer = new FeatureLayer({
      url: FAA_PART_TIME_NSUFR_LAYER_URL,
      opacity: 0.55,
      title: "Part-Time National Security UAS Flight Restrictions",
      renderer: {
        type: "simple",
        symbol: new SimpleFillSymbol({
          color: [245, 158, 11, 0.18],
          outline: new SimpleLineSymbol({ color: [146, 64, 14, 0.9], width: 0.8 }),
        }),
      },
      visible: layerVisibility.ptNsufr,
      outFields: ["*"],
      popupEnabled: true,
    });

    const fixedSitesLayer = new FeatureLayer({
      url: FAA_RECREATIONAL_FIXED_SITES_LAYER_URL,
      opacity: 0.75,
      title: "Recreational Flyer Fixed Sites",
      renderer: {
        type: "simple",
        symbol: new SimpleFillSymbol({
          color: [217, 70, 239, 0.2],
          outline: new SimpleLineSymbol({ color: [112, 26, 117, 0.9], width: 0.8 }),
        }),
      },
      visible: layerVisibility.fixedSites,
      outFields: ["*"],
      popupEnabled: true,
    });

    const classDLayer = new FeatureLayer({
      url: FAA_CLASS_D_AIRSPACE_LAYER_URL,
      opacity: 0.35,
      title: "Class D Airspace",
      renderer: {
        type: "simple",
        symbol: new SimpleFillSymbol({
          color: [168, 85, 247, 0.15],
          outline: new SimpleLineSymbol({ color: [107, 33, 168, 0.9], width: 0.8 }),
        }),
      },
      visible: layerVisibility.classD,
      outFields: ["*"],
      popupEnabled: true,
    });

    const dodNsufrLayer = new FeatureLayer({
      url: FAA_NSUFR_DOD_LAYER_URL,
      opacity: 0.6,
      title: "National Security UAS Flight Restrictions (DoD)",
      renderer: {
        type: "simple",
        symbol: new SimpleFillSymbol({
          color: [248, 113, 113, 0.22],
          outline: new SimpleLineSymbol({ color: [127, 29, 29, 0.9], width: 0.9 }),
        }),
      },
      visible: layerVisibility.dodNsufr,
      outFields: ["*"],
      popupEnabled: true,
    });

    const prohibitedLayer = new FeatureLayer({
      url: FAA_PROHIBITED_AREAS_LAYER_URL,
      opacity: 0.5,
      title: "Prohibited Areas",
      renderer: {
        type: "simple",
        symbol: new SimpleFillSymbol({
          color: [251, 146, 60, 0.2],
          outline: new SimpleLineSymbol({ color: [194, 65, 12, 0.9], width: 0.9 }),
        }),
      },
      visible: layerVisibility.prohibited,
      outFields: ["*"],
      popupEnabled: true,
    });

    layerRefs.current = {
      facility: facilityLayer,
      nsufr: nsufrLayer,
      ptNsufr: partTimeNsufrLayer,
      dodNsufr: dodNsufrLayer,
      prohibited: prohibitedLayer,
      fria: friaLayer,
      fixedSites: fixedSitesLayer,
      classD: classDLayer,
    };

    const map = new Map({
      basemap: theme === "dark" ? "dark-gray-vector" : "streets-navigation-vector",
      layers: [
        facilityLayer,
        nsufrLayer,
        partTimeNsufrLayer,
        dodNsufrLayer,
        prohibitedLayer,
        friaLayer,
        fixedSitesLayer,
        classDLayer,
        layer,
      ],
    });

    const center = currentPosition
      ? [currentPosition.longitude, currentPosition.latitude]
      : missions.length
        ? [missions[0].longitude, missions[0].latitude]
        : [-112.074, 33.4484];

    const view = new MapView({
      container: mapRef.current,
      map,
      center,
      zoom: 10,
      ui: {
        components: [],
      },
    });
    viewRef.current = view;

    const legend = new Legend({
      view,
      layerInfos: [
        { layer: facilityLayer, title: "FAA Facility Ceilings" },
        { layer: nsufrLayer, title: "NSUFR" },
        { layer: partTimeNsufrLayer, title: "Part-Time NSUFR" },
        { layer: dodNsufrLayer, title: "NSUFR (DoD)" },
        { layer: prohibitedLayer, title: "Prohibited Areas" },
        { layer: friaLayer, title: "FRIA" },
        { layer: fixedSitesLayer, title: "Recreational Fixed Sites" },
        { layer: classDLayer, title: "Class D Airspace" },
      ],
    });

    view.ui.add(legend, "bottom-right");

    const clickHandle = view.on("click", (event) => {
      if (!onLogSelect) return;
      view
        .hitTest(event)
        .then((response) => {
          const hit = response.results.find(
            (result) => "graphic" in result && result.graphic?.attributes?.type === "log"
          ) as { graphic?: Graphic } | undefined;
          const logId = hit?.graphic?.attributes?.id as string | undefined;
          if (logId) onLogSelect(logId);
        })
        .catch(() => undefined);
    });

    return () => {
      view.ui.remove(legend);
      legend.destroy();
      clickHandle.remove();
      view.destroy();
      viewRef.current = null;
      graphicsLayerRef.current = null;
    };
  }, [theme, onLogSelect]);

  useEffect(() => {
    const view = viewRef.current;
    if (view?.map) {
      view.map.basemap = theme === "dark" ? "dark-gray-vector" : "streets-navigation-vector";
    }
  }, [theme]);

  useEffect(() => {
    if (!currentPosition || hasCenteredOnUserRef.current === true) return;
    const view = viewRef.current;
    if (!view) return;
    const center = [currentPosition.longitude, currentPosition.latitude] as [number, number];
    view
      .goTo({ center, zoom: Math.max(view.zoom ?? 10, 12) }, { animate: true })
      .catch(() => undefined);
    hasCenteredOnUserRef.current = true;
  }, [currentPosition?.latitude, currentPosition?.longitude]);

  useEffect(() => {
    const layer = graphicsLayerRef.current;
    if (!layer) return;
    layer.removeAll();

    missions.forEach((mission) => {
      const point = new Point({
        longitude: mission.longitude,
        latitude: mission.latitude,
      });
      const symbol = new SimpleMarkerSymbol({
        color: mission.status === "completed" ? "#22c55e" : "#0ea5e9",
        size: 7,
        outline: {
          color: "#0f172a",
          width: 0.75,
        },
      });
      layer.add(
        new Graphic({
          geometry: point,
          symbol,
        })
      );
    });

    flightLogs
      .filter((log) => Number.isFinite(log.latitude) && Number.isFinite(log.longitude))
      .forEach((log) => {
        const point = new Point({
          longitude: log.longitude as number,
          latitude: log.latitude as number,
        });
        const symbol = new SimpleMarkerSymbol({
          color: "#14b8a6",
          size: 6,
          outline: {
            color: "#0f172a",
            width: 0.75,
          },
        });
        layer.add(
          new Graphic({
            geometry: point,
            symbol,
            attributes: {
              type: "log",
              id: log.id,
            },
          })
        );
      });

    if (currentPosition) {
      const point = new Point({
        longitude: currentPosition.longitude,
        latitude: currentPosition.latitude,
      });
      const symbol = new SimpleMarkerSymbol({
        color: "#f97316",
        size: 9,
        outline: {
          color: "#0f172a",
          width: 1,
        },
      });
      layer.add(
        new Graphic({
          geometry: point,
          symbol,
        })
      );
    }

    suggestedSites.forEach((site) => {
      const point = new Point({
        longitude: site.longitude,
        latitude: site.latitude,
      });
      const symbol = new SimpleMarkerSymbol({
        color: "#6366f1",
        size: 6,
        outline: {
          color: "#0f172a",
          width: 0.75,
        },
      });
      layer.add(
        new Graphic({
          geometry: point,
          symbol,
        })
      );
    });
  }, [missions, flightLogs, currentPosition, suggestedSites]);

  useEffect(() => {
    const layers = layerRefs.current;
    if (layers.facility) layers.facility.visible = layerVisibility.facility;
    if (layers.nsufr) layers.nsufr.visible = layerVisibility.nsufr;
    if (layers.ptNsufr) layers.ptNsufr.visible = layerVisibility.ptNsufr;
    if (layers.dodNsufr) layers.dodNsufr.visible = layerVisibility.dodNsufr;
    if (layers.prohibited) layers.prohibited.visible = layerVisibility.prohibited;
    if (layers.fria) layers.fria.visible = layerVisibility.fria;
    if (layers.fixedSites) layers.fixedSites.visible = layerVisibility.fixedSites;
    if (layers.classD) layers.classD.visible = layerVisibility.classD;
  }, [layerVisibility]);

  useEffect(() => {
    try {
      const key = `uas-pilot-layer-prefs-overview-${userId ?? "anon"}`;
      window.localStorage.setItem(key, JSON.stringify(layerVisibility));
    } catch {
      // ignore storage errors
    }
  }, [layerVisibility, userId]);

  return (
    <div className="header-map-card" ref={wrapperRef}>
      <div className="header-map-toolbar">
        <span className="header-map-label">Area Snapshot</span>
        <div className="map-toolbar">
          <button
            className="map-btn map-btn--compact"
            type="button"
            aria-expanded={showLayers}
            aria-controls="overview-layer-panel"
            onClick={() => setShowLayers((prev) => !prev)}
          >
            Layers
          </button>
          <button className="map-btn map-btn--compact" type="button" onClick={toggleFullscreen}>
            {isFullscreen ? "Exit" : "Fullscreen"}
          </button>
        </div>
      </div>
      {showLayers ? (
        <div className="layer-toggle-panel" id="overview-layer-panel">
          {[
            { key: "facility", label: "FAA UAS Facility" },
            { key: "nsufr", label: "NSUFR" },
            { key: "ptNsufr", label: "PT-NSUFR" },
            { key: "dodNsufr", label: "DoD NSUFR" },
            { key: "prohibited", label: "Prohibited" },
            { key: "fria", label: "FRIA" },
            { key: "fixedSites", label: "Fixed Sites" },
            { key: "classD", label: "Class D" },
          ].map((item) => (
            <label key={item.key} className="layer-toggle">
              <input
                type="checkbox"
                checked={layerVisibility[item.key as keyof typeof layerVisibility]}
                onChange={() =>
                  setLayerVisibility((prev) => ({
                    ...prev,
                    [item.key]: !prev[item.key as keyof typeof layerVisibility],
                  }))
                }
              />
              {item.label}
            </label>
          ))}
          {hotspotsUpdatedAt ? (
            <p className="muted small">Hotspots updated {new Date(hotspotsUpdatedAt).toLocaleString()}.</p>
          ) : null}
        </div>
      ) : null}
      <div className={isFullscreen ? "header-map header-map--fullscreen" : "header-map"} ref={mapRef} />
      <div className="map-legend map-legend--compact">
        <span className="legend-pill legend-faa">FAA</span>
        <span className="legend-pill legend-nsufr">NSUFR</span>
        <span className="legend-pill legend-pt-nsufr">PT-NSUFR</span>
        <span className="legend-pill legend-dod">DoD</span>
        <span className="legend-pill legend-prohibited">Prohibited</span>
        <span className="legend-pill legend-fria">FRIA</span>
        <span className="legend-pill legend-fixed">Fixed Sites</span>
        <span className="legend-pill legend-classd">Class D</span>
        <span className="legend-pill legend-planned">Planned</span>
        <span className="legend-pill legend-completed">Done</span>
        <span className="legend-pill legend-logs">Logs</span>
        <span className="legend-pill legend-current">You</span>
      </div>
    </div>
  );
}
