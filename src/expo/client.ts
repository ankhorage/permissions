import type { PermissionClient } from '../client/types.js';
import { Permission } from '../registry/permissions.js';
import { createPermissionState, type PermissionState } from '../state/permissionState.js';
import type { ExpoPermissionAdapter } from '../types/expo.js';

import { cameraAdapter } from './adapters/camera.js';
import { locationAdapter } from './adapters/location.js';
import { mediaLibraryAdapter } from './adapters/mediaLibrary.js';
import { microphoneAdapter } from './adapters/microphone.js';
import { notificationsAdapter } from './adapters/notifications.js';
import { EXPO_PERMISSION_SUPPORT } from './manifest.js';

const OPEN_SETTINGS_ERROR_MESSAGE = 'Unable to open application settings.';

const adapters = new Map<Permission, ExpoPermissionAdapter>([
  [Permission.Camera, cameraAdapter],
  [Permission.MediaLibrary, mediaLibraryAdapter],
  [Permission.MediaLibraryWrite, mediaLibraryAdapter],
  [Permission.Microphone, microphoneAdapter],
  [Permission.LocationForeground, locationAdapter],
  [Permission.LocationBackground, locationAdapter],
  [Permission.Notifications, notificationsAdapter],
]);

/***
 * Creates a permission client backed by Expo SDK modules.
 *
 * Denials that Expo cannot request again are normalized to `blocked`. Limited
 * media-library access and provisional or ephemeral iOS notification access
 * are normalized to usable `limited` states, where `granted` remains true.
 * The client requires `expo-linking` for settings recovery and rejects with a
 * stable error when the operating-system settings page cannot be opened.
 *
 * Expo modules are loaded only when a client operation uses them. The package
 * root and Expo manifest metadata remain free of native module imports.
 *
 * @readme
 */
export function createPermissionClient(): PermissionClient {
  return {
    async getStatus(permission: Permission): Promise<PermissionState> {
      const metadata = getPermissionSupport(permission);
      if (
        metadata.support === 'unsupported' ||
        metadata.support === 'notImplemented' ||
        metadata.support === 'manifestOnly'
      ) {
        return createUnavailableSupportState(permission);
      }

      if (metadata.support === 'notRequired') {
        return createNotRequiredState(permission);
      }

      const adapter = adapters.get(permission);
      if (!adapter) {
        throw new Error(`No adapter registered for permission: ${permission}`);
      }

      return adapter.getStatus(permission);
    },

    async request(permission: Permission): Promise<PermissionState> {
      const metadata = getPermissionSupport(permission);
      if (
        metadata.support === 'unsupported' ||
        metadata.support === 'notImplemented' ||
        metadata.support === 'manifestOnly'
      ) {
        return createUnavailableSupportState(permission);
      }

      if (metadata.support === 'notRequired') {
        return createNotRequiredState(permission);
      }

      const adapter = adapters.get(permission);
      if (!adapter) {
        throw new Error(`No adapter registered for permission: ${permission}`);
      }

      return adapter.request(permission);
    },

    async openSettings(): Promise<void> {
      try {
        const linking = await import('expo-linking');

        await linking.openSettings();
      } catch (error) {
        throw new Error(OPEN_SETTINGS_ERROR_MESSAGE, {
          cause: error,
        });
      }
    },
  };
}

function getPermissionSupport(permission: Permission) {
  return Reflect.get(EXPO_PERMISSION_SUPPORT, permission);
}

function createUnavailableSupportState(permission: Permission): PermissionState {
  return createPermissionState({
    permission,
    status: 'unavailable',
    reason:
      permission === Permission.Biometrics
        ? 'Biometrics is manifest-only and cannot be checked or requested through PermissionClient.'
        : `Permission ${permission} is not implemented or supported on Expo.`,
  });
}

function createNotRequiredState(permission: Permission): PermissionState {
  return createPermissionState({
    permission,
    status: 'granted',
  });
}
