declare module "node:fs" {
  export function existsSync(path: string | URL): boolean;
}

declare module "node:fs/promises" {
  export function mkdir(
    path: string,
    options?: { recursive?: boolean },
  ): Promise<string | undefined>;
  export function writeFile(
    file: string,
    data: string,
    encoding: "utf8",
  ): Promise<void>;
  export function rename(oldPath: string, newPath: string): Promise<void>;
}

declare module "node:path" {
  export function dirname(path: string): string;
  export function join(...paths: string[]): string;
  export function resolve(...paths: string[]): string;
}

declare module "node:url" {
  export function fileURLToPath(url: string | URL): string;
}

declare module "node:module" {
  export interface ResolveHookContext {
    parentURL?: string;
  }
  export interface ResolveHookResult {
    url: string;
    shortCircuit?: boolean;
  }
  export function registerHooks(hooks: {
    resolve?: (
      specifier: string,
      context: ResolveHookContext,
      nextResolve: (
        specifier: string,
        context?: ResolveHookContext,
      ) => ResolveHookResult,
    ) => ResolveHookResult;
  }): void;
}
