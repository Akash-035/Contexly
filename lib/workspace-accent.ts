export const workspaceAccents = [
  { name: "Green", value: "#45D77A" },
  { name: "Lime", value: "#A8E329" },
  { name: "Blue", value: "#5DA9FA" },
  { name: "Orange", value: "#FFAA36" },
  { name: "Purple", value: "#BD7CF7" },
] as const;

export type WorkspaceAccent = (typeof workspaceAccents)[number]["value"];
export const defaultWorkspaceAccent: WorkspaceAccent = workspaceAccents[0].value;

export function getWorkspaceAccent(value: string | null | undefined): WorkspaceAccent {
  return workspaceAccents.find((accent) => accent.value === value)?.value ?? defaultWorkspaceAccent;
}
