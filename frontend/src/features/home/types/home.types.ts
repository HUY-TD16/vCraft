import type * as THREE from 'three';

export type CeramicDiscipline =
  | 'Ấm, chén và cốc'
  | 'Bát, đĩa và khay'
  | 'Bình, lọ và đồ trang trí'
  | 'Đồ thờ bằng gốm'
  | 'Chậu gốm & Tham quan';

export interface CeramicProject {
  readonly id: string;
  readonly index: string;
  readonly category: string;
  readonly title: string;
  readonly subtitle: string;
  readonly pill: string;
  readonly description: string;
  readonly deliverables: readonly string[];
  readonly discipline: CeramicDiscipline;
  readonly cardImage: string;
  readonly fallbackAlt: string;
}

export interface CapabilityItem {
  readonly discipline: CeramicDiscipline;
  readonly name: string;
  readonly detail: string;
}

export type AssetSlotName =
  | 'sculptureArtifact'
  | 'ribbonLoop'
  | 'cursorTotem'
  | 'glassOrb'
  | 'studioCardBase';

export interface AssetManifestEntry {
  readonly id: AssetSlotName;
  readonly label: string;
  readonly url: string | null;
  readonly targetSize: number;
}

export type Vec3Tuple = readonly [number, number, number];

export interface CameraTrackKeyframe {
  readonly p: number;
  readonly pos: Vec3Tuple;
  readonly look: Vec3Tuple;
}

export interface RibbonTrackKeyframe {
  readonly p: number;
  readonly pos: Vec3Tuple;
  readonly rot: Vec3Tuple;
  readonly scale: Vec3Tuple;
  readonly glass: number;
}

export interface CardKeyPose {
  readonly pos: Vec3Tuple;
  readonly rot: Vec3Tuple;
  readonly scale: number;
}

export interface CardsTrackKeyframe {
  readonly p: number;
  readonly cards: readonly CardKeyPose[];
}

export interface StudioSceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly forceNoWebGL?: boolean;
  readonly onCardHoverChange?: (index: number) => void;
  readonly onCardSelect?: (index: number) => void;
  readonly onBackgroundSample?: (cssColor: string, luminance: number, marbleMix: number) => void;
}

export interface StudioSceneController {
  readonly supported: boolean;
  reducedMotion: boolean;
  readonly targetScroll: number;
  readonly currentScroll: number;
  setReducedMotion: (flag: boolean) => void;
  setScrollProgress: (p: number) => void;
  setExternalCardHighlight: (index: number) => void;
  replaceAsset: (slotName: AssetSlotName, glbUrl: string) => Promise<THREE.Group | null>;
  dispose: () => void;
}

export interface StudioAppHandle {
  readonly scene: StudioSceneController;
  readonly replaceAsset: (slotName: AssetSlotName, glbUrl: string) => Promise<THREE.Group | null>;
}

declare global {
  interface Window {
    StudioApp?: StudioAppHandle;
  }
}
