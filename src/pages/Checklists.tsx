import { useEffect, useMemo, useState } from "react";
import { ChecklistList } from "../components/ChecklistList";
import { checklistTemplates } from "../data/mockData";
import type { ChecklistItem, DroneChecklistState } from "../types";
import type { PilotProfile } from "../hooks/useProfiles";
import { exportFlightLogsToCsv, printFlightLogs } from "../utils/exporters";

interface ChecklistsProps {
  activeProfile: PilotProfile;
  onUpdateDroneChecklist: (droneId: string, checklist: DroneChecklistState) => void;
  onAddDrone: (drone: { id: string; name: string; model?: string; serial?: string }) => void;
  onUpdateDrone: (droneId: string, updates: { name?: string; model?: string; serial?: string }) => void;
  onRemoveDrone: (droneId: string) => void;
}

const cloneItems = (items: ChecklistItem[]) => items.map((item) => ({ ...item }));

export default function Checklists({
  activeProfile,
  onUpdateDroneChecklist,
  onAddDrone,
  onUpdateDrone,
  onRemoveDrone,
}: ChecklistsProps) {
  const initialDroneId = activeProfile.drones[0]?.id ?? "default";
  const [selectedDroneId, setSelectedDroneId] = useState(initialDroneId);
  const storedChecklist = activeProfile.droneChecklists?.[selectedDroneId];
  const [templateId, setTemplateId] = useState(storedChecklist?.templateId ?? "faa-high");
  const activeTemplate = useMemo(
    () => checklistTemplates.find((template) => template.id === templateId) ?? checklistTemplates[0],
    [templateId]
  );
  const [preflightItems, setPreflightItems] = useState(() =>
    cloneItems(storedChecklist?.preflight ?? activeTemplate.preflight)
  );
  const [inflightItems, setInflightItems] = useState(() =>
    cloneItems(storedChecklist?.inflight ?? activeTemplate.inflight)
  );
  const [postflightItems, setPostflightItems] = useState(() =>
    cloneItems(storedChecklist?.postflight ?? activeTemplate.postflight)
  );
  const [newPreflight, setNewPreflight] = useState("");
  const [newInflight, setNewInflight] = useState("");
  const [newPostflight, setNewPostflight] = useState("");
  const [newDroneName, setNewDroneName] = useState("");
  const [newDroneModel, setNewDroneModel] = useState("");
  const [newDroneSerial, setNewDroneSerial] = useState("");
  const [copyTargetId, setCopyTargetId] = useState("");

  useEffect(() => {
    const nextStored = activeProfile.droneChecklists?.[selectedDroneId];
    const nextTemplateId = nextStored?.templateId ?? "faa-high";
    const nextTemplate =
      checklistTemplates.find((template) => template.id === nextTemplateId) ?? checklistTemplates[0];
    setTemplateId(nextTemplateId);
    setPreflightItems(cloneItems(nextStored?.preflight ?? nextTemplate.preflight));
    setInflightItems(cloneItems(nextStored?.inflight ?? nextTemplate.inflight));
    setPostflightItems(cloneItems(nextStored?.postflight ?? nextTemplate.postflight));
  }, [activeProfile.droneChecklists, selectedDroneId]);

  useEffect(() => {
    if (!activeProfile.drones.find((drone) => drone.id === selectedDroneId)) {
      setSelectedDroneId(activeProfile.drones[0]?.id ?? "default");
    }
  }, [activeProfile.drones, selectedDroneId]);

  const persistChecklist = (
    nextTemplateId: string,
    nextPreflight: ChecklistItem[],
    nextInflight: ChecklistItem[],
    nextPostflight: ChecklistItem[]
  ) => {
    if (!selectedDroneId) return;
    onUpdateDroneChecklist(selectedDroneId, {
      templateId: nextTemplateId,
      preflight: nextPreflight,
      inflight: nextInflight,
      postflight: nextPostflight,
    });
  };

  const copyChecklistToDrone = (targetId: string) => {
    if (!targetId || targetId === selectedDroneId) return;
    onUpdateDroneChecklist(targetId, {
      templateId,
      preflight: cloneItems(preflightItems),
      inflight: cloneItems(inflightItems),
      postflight: cloneItems(postflightItems),
    });
  };

  const applyTemplate = () => {
    const nextPreflight = cloneItems(activeTemplate.preflight);
    const nextInflight = cloneItems(activeTemplate.inflight);
    const nextPostflight = cloneItems(activeTemplate.postflight);
    setPreflightItems(nextPreflight);
    setInflightItems(nextInflight);
    setPostflightItems(nextPostflight);
    persistChecklist(templateId, nextPreflight, nextInflight, nextPostflight);
  };

  const toggleItem = (
    items: ChecklistItem[],
    setItems: (items: ChecklistItem[]) => void,
    id: string,
    section: "preflight" | "inflight" | "postflight"
  ) => {
    const nextItems: ChecklistItem[] = items.map((item) =>
      item.id === id
        ? { ...item, status: item.status === "done" ? "pending" : "done" }
        : item
    );
    setItems(nextItems);
    persistChecklist(
      templateId,
      section === "preflight" ? nextItems : preflightItems,
      section === "inflight" ? nextItems : inflightItems,
      section === "postflight" ? nextItems : postflightItems
    );
  };

  const deleteItem = (
    items: ChecklistItem[],
    setItems: (items: ChecklistItem[]) => void,
    id: string,
    section: "preflight" | "inflight" | "postflight"
  ) => {
    const nextItems = items.filter((item) => item.id !== id);
    setItems(nextItems);
    persistChecklist(
      templateId,
      section === "preflight" ? nextItems : preflightItems,
      section === "inflight" ? nextItems : inflightItems,
      section === "postflight" ? nextItems : postflightItems
    );
  };

  const addItem = (
    label: string,
    items: ChecklistItem[],
    setItems: (items: ChecklistItem[]) => void,
    section: "preflight" | "inflight" | "postflight"
  ) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    const nextItems: ChecklistItem[] = [
      { id: crypto.randomUUID(), label: trimmed, status: "pending" },
      ...items,
    ];
    setItems(nextItems);
    persistChecklist(
      templateId,
      section === "preflight" ? nextItems : preflightItems,
      section === "inflight" ? nextItems : inflightItems,
      section === "postflight" ? nextItems : postflightItems
    );
  };

  return (
    <div className="page-grid">
      <section className="card">
        <h2>Checklists & Logs</h2>
        <p className="muted">
          Standardize pre-flight and post-flight actions, then capture compliance logs.
        </p>
        <div className="template-row">
          <label>
            Template
            <select
              value={templateId}
              onChange={(event) => {
                const nextTemplateId = event.target.value;
                setTemplateId(nextTemplateId);
                persistChecklist(nextTemplateId, preflightItems, inflightItems, postflightItems);
              }}
            >
              {checklistTemplates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Drone
            <select value={selectedDroneId} onChange={(event) => setSelectedDroneId(event.target.value)}>
              {activeProfile.drones.map((drone) => (
                <option key={drone.id} value={drone.id}>
                  {drone.name}
                </option>
              ))}
            </select>
          </label>
          <button className="ghost-btn" type="button" onClick={applyTemplate}>
            Apply Template
          </button>
        </div>
      </section>

      <section className="card">
        <h3>Drone Fleet</h3>
        <p className="muted">Maintain separate checklists per aircraft and tailor configurations.</p>
        <div className="fleet-grid">
          {activeProfile.drones.map((drone) => (
            <div key={drone.id} className={drone.id === selectedDroneId ? "fleet-card active" : "fleet-card"}>
              <div className="fleet-card-header">
                <strong>{drone.name}</strong>
                <button
                  className="ghost-btn"
                  type="button"
                  onClick={() => setSelectedDroneId(drone.id)}
                >
                  Use
                </button>
              </div>
              <label>
                Name
                <input
                  type="text"
                  value={drone.name}
                  onChange={(event) => onUpdateDrone(drone.id, { name: event.target.value })}
                />
              </label>
              <label>
                Model
                <input
                  type="text"
                  value={drone.model ?? ""}
                  onChange={(event) => onUpdateDrone(drone.id, { model: event.target.value })}
                />
              </label>
              <label>
                Serial
                <input
                  type="text"
                  value={drone.serial ?? ""}
                  onChange={(event) => onUpdateDrone(drone.id, { serial: event.target.value })}
                />
              </label>
              <button
                className="ghost-btn"
                type="button"
                disabled={activeProfile.drones.length <= 1}
                onClick={() => onRemoveDrone(drone.id)}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <div className="fleet-copy">
          <label>
            Copy checklist to
            <select value={copyTargetId} onChange={(event) => setCopyTargetId(event.target.value)}>
              <option value="">Select drone</option>
              {activeProfile.drones
                .filter((drone) => drone.id !== selectedDroneId)
                .map((drone) => (
                  <option key={drone.id} value={drone.id}>
                    {drone.name}
                  </option>
                ))}
            </select>
          </label>
          <button
            className="ghost-btn"
            type="button"
            disabled={!copyTargetId}
            onClick={() => {
              copyChecklistToDrone(copyTargetId);
              setCopyTargetId("");
            }}
          >
            Duplicate Checklist
          </button>
        </div>
        <div className="fleet-add">
          <label>
            Name
            <input
              type="text"
              value={newDroneName}
              onChange={(event) => setNewDroneName(event.target.value)}
              placeholder="e.g., Matrice 30T"
            />
          </label>
          <label>
            Model
            <input
              type="text"
              value={newDroneModel}
              onChange={(event) => setNewDroneModel(event.target.value)}
              placeholder="e.g., DJI M30T"
            />
          </label>
          <label>
            Serial
            <input
              type="text"
              value={newDroneSerial}
              onChange={(event) => setNewDroneSerial(event.target.value)}
              placeholder="Optional"
            />
          </label>
          <button
            className="primary-btn"
            type="button"
            onClick={() => {
              const trimmed = newDroneName.trim();
              if (!trimmed) return;
              const id = `${trimmed.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}`;
              onAddDrone({ id, name: trimmed, model: newDroneModel.trim() || undefined, serial: newDroneSerial.trim() || undefined });
              setNewDroneName("");
              setNewDroneModel("");
              setNewDroneSerial("");
              setSelectedDroneId(id);
            }}
          >
            Add Drone
          </button>
        </div>
      </section>

      <div className="dual-grid">
        <ChecklistList
          title="Pre-flight"
          items={preflightItems}
          onToggle={(id) => toggleItem(preflightItems, setPreflightItems, id, "preflight")}
          onDelete={(id) => deleteItem(preflightItems, setPreflightItems, id, "preflight")}
        />
        <ChecklistList
          title="In-flight"
          items={inflightItems}
          onToggle={(id) => toggleItem(inflightItems, setInflightItems, id, "inflight")}
          onDelete={(id) => deleteItem(inflightItems, setInflightItems, id, "inflight")}
        />
        <ChecklistList
          title="Post-flight"
          items={postflightItems}
          onToggle={(id) => toggleItem(postflightItems, setPostflightItems, id, "postflight")}
          onDelete={(id) => deleteItem(postflightItems, setPostflightItems, id, "postflight")}
        />
      </div>

      <section className="card">
        <h3>Customize Checklists</h3>
        <div className="add-row">
          <label>
            Add pre-flight item
            <input
              type="text"
              value={newPreflight}
              onChange={(event) => setNewPreflight(event.target.value)}
              placeholder="Add item"
            />
          </label>
          <button
            className="primary-btn"
            type="button"
            onClick={() => {
              addItem(newPreflight, preflightItems, setPreflightItems, "preflight");
              setNewPreflight("");
            }}
          >
            Add pre-flight
          </button>
        </div>
        <div className="add-row">
          <label>
            Add in-flight item
            <input
              type="text"
              value={newInflight}
              onChange={(event) => setNewInflight(event.target.value)}
              placeholder="Add item"
            />
          </label>
          <button
            className="primary-btn"
            type="button"
            onClick={() => {
              addItem(newInflight, inflightItems, setInflightItems, "inflight");
              setNewInflight("");
            }}
          >
            Add in-flight
          </button>
        </div>
        <div className="add-row">
          <label>
            Add post-flight item
            <input
              type="text"
              value={newPostflight}
              onChange={(event) => setNewPostflight(event.target.value)}
              placeholder="Add item"
            />
          </label>
          <button
            className="primary-btn"
            type="button"
            onClick={() => {
              addItem(newPostflight, postflightItems, setPostflightItems, "postflight");
              setNewPostflight("");
            }}
          >
            Add post-flight
          </button>
        </div>
      </section>

      <section className="card">
        <h3>Flight Logs</h3>
        <div className="export-row">
          <button className="ghost-btn" type="button" onClick={() => exportFlightLogsToCsv(activeProfile.flightLogs)}>
            Export CSV
          </button>
          <button className="ghost-btn" type="button" onClick={() => printFlightLogs(activeProfile.flightLogs)}>
            Export PDF
          </button>
        </div>
        <div className="list">
          {activeProfile.flightLogs.map((log) => (
            <div key={log.id} className="list-item">
              <div>
                <h4>{log.location}</h4>
                <p className="muted">{log.date} · {log.durationMin} min</p>
              </div>
              <p className="muted">{log.notes}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
