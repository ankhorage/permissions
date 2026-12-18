import { describe, expect, test } from 'bun:test';

import packageJson from '../../package.json' with { type: 'json' };

import {
  getPermissionDefinition,
  isPermission,
  Permission,
  PERMISSION_REGISTRY,
  PERMISSIONS,
} from './permissions.js';

describe('permission registry', () => {
  test('contains the initial stable permissions', () => {
    expect(PERMISSIONS).toEqual([
      Permission.Camera,
      Permission.Microphone,
      Permission.MediaLibrary,
      Permission.MediaLibraryWrite,
      Permission.LocationForeground,
      Permission.LocationBackground,
      Permission.Notifications,
      Permission.Clipboard,
      Permission.Biometrics,
    ]);
  });

  test('exposes metadata for every permission', () => {
    for (const permission of PERMISSIONS) {
      const definition = Reflect.get(PERMISSION_REGISTRY, permission);
      expect(definition.permission).toBe(permission);
      expect(definition.label.length).toBeGreaterThan(0);
      expect(getPermissionDefinition(permission)).toEqual(definition);
    }
  });

  test('publishes the registry as a dedicated headless subpath', () => {
    expect(packageJson.exports['./registry']).toEqual({
      'react-native': './dist/registry/permissions.js',
      browser: './dist/registry/permissions.js',
      types: './dist/registry/permissions.d.ts',
      import: './dist/registry/permissions.js',
      default: './dist/registry/permissions.js',
    });
  });

  test('validates permission strings', () => {
    expect(isPermission('camera')).toBe(true);
    expect(isPermission('biometrics')).toBe(true);
    expect(isPermission('not-a-permission')).toBe(false);
  });
});
