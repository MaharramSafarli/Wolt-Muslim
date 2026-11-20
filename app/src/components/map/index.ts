// Single entry point for maps. Screens import from here only, so the provider can be swapped
// (see MAP_PROVIDER in src/config.ts). Metro picks AppMap.web.tsx on web automatically.
export { AppMap } from './AppMap';
export type { AppMapProps, MapMarker } from './types';
