import { MODULES } from "./modules.jsx";

export const getPermissionNames = (user) =>
  (user?.role?.permissions ?? []).map((p) => p.name);

// Children are matched by displayName only: "COBS" exists as a child of
// several modules, so the short name would unlock the wrong pages.
export const canAccessChild = (child, permissionNames) =>
  permissionNames.includes(child.displayName);

export const canAccessModule = (module, permissionNames) =>
  module.permissionId === "DASHBOARD" ||
  permissionNames.includes(module.displayName) ||
  permissionNames.includes(module.name);

// permissionId is the value in each route's handle, e.g. "MASTERLIST.UNITS"
export const canAccessPermissionId = (permissionId, permissionNames) => {
  for (const module of Object.values(MODULES)) {
    if (module.permissionId === permissionId) {
      return canAccessModule(module, permissionNames);
    }
    const child = Object.values(module.children ?? {}).find(
      (c) => c.permissionId === permissionId,
    );
    if (child) return canAccessChild(child, permissionNames);
  }
  return false;
};
