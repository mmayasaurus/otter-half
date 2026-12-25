// Public entry of the app shell. Only src/main.tsx mounts it; features and kits never import from here —
// they reach the shell through manifests, shell extensions and the services (docs/api/shell.md).
export { App } from './App';
export { HUBS, PLAY_GROUPS } from './logic/catalog';
export type { HubCategory } from './logic/catalog';
export { TABS } from './logic/places';
export type { TabId } from './logic/places';
