import { NextRequest, NextResponse } from 'next/server';
import Replicate from 'replicate';
import { getVideoModel } from '@/app/lib/models';

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

/** Convert a data-URI to a File the Replicate SDK can upload */
function dataUriToFile(dataUri: string): File {
  const [header, base64] = dataUri.split(',');
  const mime = header.match(/:(.*?);/)?.[1] ?? 'image/png';
  const bytes = Buffer.from(base64, 'base64');
  return new File([bytes], 'input.png', { type: mime });
}

function toFileIfDataUri(url: string | undefined): string | File | undefined {
  if (!url) return undefined;
  if (url.startsWith('blob:')) {
    throw new Error('Blob URLs are browser-local. Convert frames to data URLs before calling /api/generate-video.');
  }
  return url.startsWith('data:') ? dataUriToFile(url) : url;
}

/** Extract a URL string from a Replicate FileOutput or other output types */
function extractUrl(item: unknown): string {
  if (!item) return '';
  if (typeof item === 'object' && item !== null && 'url' in item) {
    const urlVal = (item as { url: unknown }).url;
    if (typeof urlVal === 'function') {
      return String(urlVal.call(item));
    }
    return String(urlVal);
  }
  return String(item);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      modelId,
      prompt,
      startFrameUrl,
      endFrameUrl,
    } = body;

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    }

    const model = getVideoModel(modelId);
    if (!model) {
      return NextResponse.json({ error: `Unknown model: ${modelId}` }, { status: 400 });
    }

    const input: Record<string, unknown> = {
      prompt,
    };

    // Add start frame
    if (startFrameUrl && model.supportsImg2Vid && model.startFrameField) {
      input[model.startFrameField] = toFileIfDataUri(startFrameUrl);
    }

    // Add end frame (only some models support it)
    if (endFrameUrl && model.endFrameField) {
      input[model.endFrameField] = toFileIfDataUri(endFrameUrl);
    }

    // Model-specific settings
    if (model.id === 'luma-ray') {
      input.loop = false;
    } else if (model.id === 'minimax-video-01' || model.id === 'minimax-video-live') {
      input.prompt_optimizer = true;
    } else if (model.id === 'google-veo-2') {
      input.duration = 8;
    } else if (model.id === 'hunyuan-video') {
      input.width = 1280;
      input.height = 720;
      input.video_length = 49;
      input.fps = 24;
      input.infer_steps = 30;
    } else if (model.id === 'wan-2.1') {
      input.aspect_ratio = '16:9';
      input.fast_mode = 'balanced';
    } else if (model.id === 'kling-v2.1') {
      input.duration = body.duration ? parseInt(body.duration, 10) : 5;
      input.mode = 'pro';
    }

    const output = await replicate.run(model.replicate as `${string}/${string}`, { input });

    let videoUrl: string;
    if (Array.isArray(output)) {
      videoUrl = extractUrl(output[0]);
    } else {
      videoUrl = extractUrl(output);
    }

    return NextResponse.json({ videoUrl });
  } catch (error) {
    console.error('Video generation error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
