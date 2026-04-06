
export enum PromptType {
  TEXT_TO_IMAGE = 'text-to-image',
  IMAGE_TO_IMAGE = 'image-to-image',
  TEXT_TO_VIDEO = 'text-to-video',
  IMAGE_TO_VIDEO = 'image-to-video'
}

export enum TargetModel {
  MIDJOURNEY = 'Midjourney',
  DALL_E_3 = 'DALL-E 3',
  STABLE_DIFFUSION = 'Stable Diffusion',
  FLUX = 'Flux',
  FLUX_2_4B_EDIT = 'Flux-2 4b Edit',
  QWEN = 'Qwen',
  QWEN_EDIT = 'Qwen Edit',
  NANO_BANANA = 'Nano Banana',
  Z_IMAGE = 'Z Image',
  SORA = 'Sora',
  RUNWAY_GEN_3 = 'Runway Gen-3',
  LUMA_DREAM_MACHINE = 'Luma Dream Machine',
  PIKA_LABS = 'Pika Labs',
  WAN = 'Wan',
  LTX_2 = 'LTX-2',
  VEO_3 = 'Veo 3',
  KANDINSKY = 'Kandinsky'
}

export enum CameraAngle {
  AUTO = 'auto',
  EYE_LEVEL = 'eye-level',
  LOW_ANGLE = 'low-angle',
  HIGH_ANGLE = 'high-angle',
  BIRDS_EYE = 'birds-eye',
  DRONE_SHOT = 'drone-shot',
  CLOSE_UP = 'close-up',
  WIDE_SHOT = 'wide-shot'
}

export enum CameraMovement {
  AUTO = 'auto',
  STATIC = 'static',
  PAN = 'pan',
  TILT = 'tilt',
  DOLLY = 'dolly',
  ZOOM = 'zoom',
  TRACKING = 'tracking',
  HANDHELD = 'handheld'
}

export interface GeneratedPrompt {
  id: string;
  style: string;
  content: string;
  explanation: string;
}

export interface PromptResult {
  idea: string;
  type: PromptType;
  targetModel: TargetModel;
  angle: CameraAngle;
  movement: CameraMovement;
  timestamp: number;
  prompts: GeneratedPrompt[];
}

export interface GenerationState {
  loading: boolean;
  error: string | null;
  results: PromptResult | null;
}

export type ViewType = 'main' | 'refine';

export interface RefinementContext {
  originalPrompt: GeneratedPrompt;
  originalResult: PromptResult;
}
