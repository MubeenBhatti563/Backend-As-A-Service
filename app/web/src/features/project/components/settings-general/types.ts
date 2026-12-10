export type ProjectStatus = "Active" | "Paused" | "Pending";
export type EnvVisibility = "Secret" | "Public";

export interface ProjectInfo {
  name: string;
  id: string;
  region: string;
  status: ProjectStatus;
}

export interface ApiKeys {
  endpointUrl: string | null;
  /** Shortened for safe display; omitted when credentials are not loaded. */
  anonKey: string | null;
  /** Full value; hidden behind dots until the eye toggle is pressed. */
  secretKey: string | null;
}

export interface EnvVar {
  id: string;
  name: string;
  /** Pre-masked value for display. */
  value: string;
  visibility: EnvVisibility;
}

export interface GeneralSettingsData {
  project: ProjectInfo;
  keys: ApiKeys;
  envVars: EnvVar[];
}

export interface GeneralSettingsHandlers {
  onEditProjectName?: () => void;
  /** Called with the raw value and a label such as "Project ID". */
  onCopy?: (value: string, label: string) => void;
  onRegenerateKeys?: () => void;
  onAddVariable?: () => void;
  onEditVariable?: (variable: EnvVar) => void;
  onDeleteVariable?: (variable: EnvVar) => void;
}
