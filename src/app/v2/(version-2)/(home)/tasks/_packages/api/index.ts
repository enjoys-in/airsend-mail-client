// The Kaneo backend's `AppType` (the Hono router type exported by `@kaneo/api`). The backend is not part of this repo:
// `node scripts/generate-tasks-api-types.mjs` generates its router types into ./app-type.gen.d.ts (gitignored), which
// fills in GeneratedTasksApi below. Without that file the typed Hono client in `../libs/hono.ts` is loosely typed.
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- filled in by app-type.gen.d.ts when present
export interface GeneratedTasksApi {}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AppType = GeneratedTasksApi extends { AppType: infer T } ? T : any;
