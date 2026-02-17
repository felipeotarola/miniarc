/* ========== Replicate Model Registry ========== */

export type ImageModel = {
  id: string;
  label: string;
  replicate: string; // owner/name
  supportsImg2Img: boolean;
  imageInputField: string; // param name for input image
  defaultSteps?: number;
  maxOutputs?: number;
  aspectRatios: string[];
};

export type VideoModel = {
  id: string;
  label: string;
  replicate: string;
  supportsImg2Vid: boolean;
  startFrameField?: string;
  endFrameField?: string;
  durations: string[];
};

/* ========== Image Generation Models ========== */
export const IMAGE_MODELS: ImageModel[] = [
  {
    id: 'nano-banana',
    label: 'Gemini 2.5 (Nano)',
    replicate: 'google/nano-banana',
    supportsImg2Img: true,
    imageInputField: 'image_input',
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'],
  },
  {
    id: 'flux-1.1-pro',
    label: 'Flux 1.1 Pro',
    replicate: 'black-forest-labs/flux-1.1-pro',
    supportsImg2Img: true,
    imageInputField: 'image_prompt',
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'],
  },
  {
    id: 'flux-1.1-pro-ultra',
    label: 'Flux 1.1 Pro Ultra',
    replicate: 'black-forest-labs/flux-1.1-pro-ultra',
    supportsImg2Img: true,
    imageInputField: 'image_prompt',
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'],
  },
  {
    id: 'flux-dev',
    label: 'Flux Dev',
    replicate: 'black-forest-labs/flux-dev',
    supportsImg2Img: true,
    imageInputField: 'image',
    maxOutputs: 4,
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'],
  },
  {
    id: 'flux-schnell',
    label: 'Flux Schnell',
    replicate: 'black-forest-labs/flux-schnell',
    supportsImg2Img: false,
    imageInputField: '',
    maxOutputs: 4,
    defaultSteps: 4,
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'],
  },
  {
    id: 'sd-3.5-large',
    label: 'SD 3.5 Large',
    replicate: 'stability-ai/stable-diffusion-3.5-large',
    supportsImg2Img: true,
    imageInputField: 'image',
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'],
  },
  {
    id: 'sd-3.5-turbo',
    label: 'SD 3.5 Turbo',
    replicate: 'stability-ai/stable-diffusion-3.5-large-turbo',
    supportsImg2Img: true,
    imageInputField: 'image',
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'],
  },
  {
    id: 'sdxl',
    label: 'SDXL',
    replicate: 'stability-ai/sdxl',
    supportsImg2Img: true,
    imageInputField: 'image',
    maxOutputs: 4,
    aspectRatios: ['1:1', '16:9', '9:16'],
  },
  {
    id: 'sdxl-lightning',
    label: 'SDXL Lightning',
    replicate: 'bytedance/sdxl-lightning-4step',
    supportsImg2Img: false,
    imageInputField: '',
    defaultSteps: 4,
    maxOutputs: 4,
    aspectRatios: ['1:1', '16:9', '9:16'],
  },
];

/* ========== Video Generation Models ========== */
export const VIDEO_MODELS: VideoModel[] = [
  {
    id: 'luma-ray',
    label: 'Luma Ray',
    replicate: 'luma/ray',
    supportsImg2Vid: true,
    startFrameField: 'start_image',
    endFrameField: 'end_image',
    durations: ['5s'],
  },
  {
    id: 'minimax-video-01',
    label: 'Minimax Video-01',
    replicate: 'minimax/video-01',
    supportsImg2Vid: true,
    startFrameField: 'first_frame_image',
    durations: ['6s'],
  },
  {
    id: 'minimax-video-live',
    label: 'Minimax Live',
    replicate: 'minimax/video-01-live',
    supportsImg2Vid: true,
    startFrameField: 'first_frame_image',
    durations: ['6s'],
  },
  {
    id: 'google-veo-2',
    label: 'Google Veo 2',
    replicate: 'google/veo-2',
    supportsImg2Vid: true,
    startFrameField: 'image',
    durations: ['5s', '8s'],
  },
  {
    id: 'hunyuan-video',
    label: 'Hunyuan Video',
    replicate: 'tencent/hunyuan-video',
    supportsImg2Vid: false,
    durations: ['5s'],
  },
  {
    id: 'wan-2.1',
    label: 'Wan 2.1',
    replicate: 'wavespeedai/wan-2.1-t2v-720p',
    supportsImg2Vid: false,
    durations: ['5s'],
  },
  {
    id: 'kling-v2.1',
    label: 'Kling v2.5 Turbo Pro',
    replicate: 'kwaivgi/kling-v2.5-turbo-pro',
    supportsImg2Vid: true,
    startFrameField: 'start_image',
    endFrameField: 'end_image',
    durations: ['5s', '10s'],
  },
];

export function getImageModel(id: string): ImageModel | undefined {
  return IMAGE_MODELS.find((m) => m.id === id);
}

export function getVideoModel(id: string): VideoModel | undefined {
  return VIDEO_MODELS.find((m) => m.id === id);
}
