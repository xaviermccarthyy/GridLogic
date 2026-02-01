import { ChecklistItem } from "../types";

interface ChecklistListProps {
  title: string;
  items: ChecklistItem[];
  onToggle?: (id: string) => void;
  onDelete?: (id: string) => void;
}

export function ChecklistList({ title, items, onToggle, onDelete }: ChecklistListProps) {
  return (
    <section className="card">
      <header className="card-header">
        <h3>{title}</h3>
        <span className="badge">{items.filter((item) => item.status === "done").length}/{items.length}</span>
      </header>
      <div className="checklist">
        {items.map((item) => (
          <div key={item.id} className={item.status === "done" ? "checklist-item done" : "checklist-item"}>
            <label className="checklist-label">
              <input
                type="checkbox"
                checked={item.status === "done"}
                onChange={() => onToggle?.(item.id)}
              />
              <span>{item.label}</span>
            </label>
            {onDelete ? (
              <button className="checklist-delete" type="button" onClick={() => onDelete(item.id)}>
                Remove
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
