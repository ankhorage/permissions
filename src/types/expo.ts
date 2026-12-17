import type { Permission } from '../registry/permissions.js';
import type { PermissionState } from '../state/permissionState.js';

export interface ExpoPermissionAdapter {
  getStatus(permission: Permission): Promise<PermissionState>;
  request(permission: Permission): Promise<PermissionState>;
}
