import { useState } from "react";
import type { PilotProfile } from "../hooks/useProfiles";

interface ProfileSwitcherProps {
  profiles: PilotProfile[];
  activeProfileId: string;
  onSelect: (id: string) => void;
  onAdd: (name: string) => void;
}

export function ProfileSwitcher({ profiles, activeProfileId, onSelect, onAdd }: ProfileSwitcherProps) {
  const [newName, setNewName] = useState("");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newName.trim()) return;
    onAdd(newName.trim());
    setNewName("");
  };

  return (
    <div className="profile-switcher">
      <div className="profile-select">
        <label className="muted" htmlFor="pilot-profile">Pilot Profile</label>
        <select
          id="pilot-profile"
          value={activeProfileId}
          onChange={(event) => onSelect(event.target.value)}
        >
          {profiles.map((profile) => (
            <option key={profile.id} value={profile.id}>
              {profile.name}
            </option>
          ))}
        </select>
      </div>
      <form className="profile-form" onSubmit={handleSubmit}>
        <input
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          placeholder="Add new pilot"
          aria-label="Add new pilot"
        />
        <button type="submit">Add</button>
      </form>
    </div>
  );
}
