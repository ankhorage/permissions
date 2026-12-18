import {
  createContext,
  createElement,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import type { PermissionClient } from '../client/types.js';
import {
  createPermissionManager,
  type PermissionManager,
} from '../manager/createPermissionManager.js';
import type { Permission } from '../registry/permissions.js';
import {
  createPermissionState,
  normalizePermissionState,
  type PermissionState,
  type PermissionStatus,
} from '../state/permissionState.js';

const PermissionsContext = createContext<PermissionManager | undefined>(undefined);

/***
 * Props accepted by `PermissionsProvider`.
 */
export interface PermissionsProviderProps {
  readonly children: ReactNode;
  readonly client?: PermissionClient;
  readonly manager?: PermissionManager;
}

/***
 * Options for `usePermission`.
 */
export interface UsePermissionOptions {
  readonly initialState?: PermissionState;
  readonly refreshOnMount?: boolean;
}

/***
 * Result returned by `usePermission`.
 */
export interface PermissionHookResult {
  readonly granted: boolean;
  readonly permission: Permission;
  readonly state: PermissionState;
  readonly status: PermissionStatus;
  readonly canAskAgain?: boolean;
  readonly reason?: string;
  readonly requestedAt?: Date;
  readonly refresh: () => Promise<PermissionState>;
  readonly request: () => Promise<PermissionState>;
  readonly openSettings?: () => Promise<void>;
}

/***
 * Provides a permission manager to React hooks.
 *
 * @readme
 * React helpers are framework-neutral. They depend on React only and do not
 * import browser, Expo, or React Native permission APIs.
 */
export function PermissionsProvider({
  children,
  client,
  manager,
}: PermissionsProviderProps): ReactNode {
  const resolvedManager = useMemo(() => {
    if (manager !== undefined) {
      return manager;
    }

    if (client !== undefined) {
      return createPermissionManager(client);
    }

    throw new Error('PermissionsProvider requires a client or manager.');
  }, [client, manager]);

  return createElement(PermissionsContext.Provider, { value: resolvedManager }, children);
}

/***
 * Reads the current permission manager from context.
 */
export function usePermissions(): PermissionManager {
  const manager = useContext(PermissionsContext);

  if (manager === undefined) {
    throw new Error('usePermissions must be used within PermissionsProvider.');
  }

  return manager;
}

/***
 * Tracks a single permission and exposes explicit refresh/request actions.
 */
export function usePermission(
  permission: Permission,
  options: UsePermissionOptions = {},
): PermissionHookResult {
  const manager = usePermissions();
  const [state, setState] = useState<PermissionState>(() =>
    createInitialPermissionState(permission, options.initialState),
  );

  const refresh = useCallback(async () => {
    const nextState = await manager.getStatus(permission);
    setState(nextState);

    return nextState;
  }, [manager, permission]);

  const request = useCallback(async () => {
    const nextState = await manager.request(permission);
    setState(nextState);

    return nextState;
  }, [manager, permission]);

  useEffect(() => {
    if (options.refreshOnMount !== true) return;
    let active = true;
    void manager.getStatus(permission).then((nextState) => {
      if (active) setState(nextState);
    });
    return () => {
      active = false;
    };
  }, [manager, options.refreshOnMount, permission]);

  const openSettings =
    manager.openSettings === undefined
      ? undefined
      : () => manager.openSettings?.() ?? Promise.resolve();

  return {
    permission: state.permission,
    status: state.status,
    canAskAgain: state.canAskAgain,
    granted: state.granted,
    requestedAt: state.requestedAt,
    reason: state.reason,
    state,
    refresh,
    request,
    openSettings,
  };
}

function createInitialPermissionState(
  permission: Permission,
  initialState: PermissionState | undefined,
): PermissionState {
  return (
    (initialState === undefined ? undefined : normalizePermissionState(permission, initialState)) ??
    createPermissionState({ permission, status: 'unknown' })
  );
}
