export interface RouteCheckResult {
  relPath: string;
  kind: "page" | "layout" | "route";
  handlers: string[];
  ok: boolean;
  errors: string[];
}

export interface ActionFileCheckResult {
  relPath: string;
  isUseServer: boolean;
  actions: string[];
  ok: boolean;
  errors: string[];
}

export interface AdminGuardScanResult {
  ok: boolean;
  routes: RouteCheckResult[];
  actionFiles: ActionFileCheckResult[];
  counts: {
    pages: number;
    layouts: number;
    routeHandlers: number;
    totalRouteFiles: number;
    actionFiles: number;
    actions: number;
  };
  errors: string[];
}

export function stripComments(source: string): string;
export function checkAdminRouteFile(
  relPath: string,
  content: string,
): RouteCheckResult;
export function checkServerActionFile(
  relPath: string,
  content: string,
): ActionFileCheckResult;
export function scanAdminGuards(rootDir: string): AdminGuardScanResult;
