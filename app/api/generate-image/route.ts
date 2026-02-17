import { NextRequest, NextResponse } from 'next/server';
import Replicate from 'replicate';
import { getImageModel } from '@/app/lib/models';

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

/** Extract a URL string from a Replicate FileOutput or other output types */
function extractUrl(item: unknown): string {
  if (!item) return '';
  // FileOutput has a .url() method returning a URL object
  if (typeof item === 'object' && item !== null && 'url' in item) {
    const urlVal = (item as { url: unknown }).url;
    if (typeof urlVal === 'function') {
      const result = urlVal.call(item);
      return String(result);
    }
    return String(urlVal);
  }
  return String(item);
}

/** Style-specific material/furniture descriptions */
const STYLE_DETAILS: Record<string, string> = {
  modern: 'Clean lines, minimalist furniture, neutral palette with accent colors, polished surfaces, open-plan feel.',
  minimalist: 'Ultra-clean spaces, monochrome palette, very few furnishings, emphasis on negative space and geometric forms.',
  scandinavian: 'Light oak wood flooring, white walls with subtle trim, cozy textiles, muted pastels, hygge atmosphere.',
  mediterranean: 'Terracotta tile floors, arched doorways, warm earth tones, wrought iron accents, rustic wood beams.',
  industrial: 'Exposed concrete walls, black steel window frames, polished concrete floors, warm sunset light, leather sofa, matte metal kitchen finishes, reclaimed wood accents.',
  'mid-century modern': '1960s inspired furniture, tapered legs, warm wood tones, bold accent colors, organic curves, retro light fixtures.',
  bohemian: 'Eclectic mix of patterns and textures, layered rugs, plants, warm colors, macrame, rattan and wicker furniture.',
  'art deco': 'Rich jewel tones, geometric patterns, gold and brass accents, luxurious velvet upholstery, glossy lacquer.',
  japandi: 'Japanese-Scandinavian fusion, natural materials, wabi-sabi imperfection, muted earth tones, low-profile furniture, paper screens.',
  farmhouse: 'Shiplap walls, distressed wood, apron-front sink, warm whites and creams, country-style furniture, vintage accents.',
  coastal: 'Light blues and sandy neutrals, natural fiber rugs, driftwood accents, airy open spaces, nautical touches.',
  traditional: 'Classic proportions, rich wood tones, crown molding, symmetrical layouts, elegant upholstery, formal dining.',
};

/** Enrich a short user prompt with detailed architectural instructions */
function enrichPrompt(userPrompt: string, hasImage: boolean, roomAnalysis?: string): string {
  const lower = userPrompt.toLowerCase();

  // Detect if this is an isometric/3D cutaway request
  const isIsometric = /isometric|cutaway|dollhouse|top-down 3d/i.test(lower);
  const isNight = /night/i.test(lower);
  const isSketch = /sketch|hand-drawn|pencil/i.test(lower);
  const isExterior = /exterior|facade|street view/i.test(lower);
  const isInterior = /interior view|living room|bedroom view/i.test(lower);

  // Try to extract the style name from the prompt
  const styleMatch = Object.keys(STYLE_DETAILS).find((s) => lower.includes(s));
  const styleDetail = styleMatch ? STYLE_DETAILS[styleMatch] : '';

  if (isSketch || isExterior) {
    // These modes don't need heavy enrichment
    return userPrompt;
  }

  if (isIsometric && hasImage) {
    const lighting = isNight
      ? 'Nighttime mood: warm interior lighting glowing from each room, dark exterior, cozy atmosphere.'
      : 'Warm golden hour sunlight, long soft shadows, soft global illumination. Realistic window light from one side.';

    // Build the room-specific furnishing instructions
    let roomInstructions: string;
    if (roomAnalysis) {
      roomInstructions = [
        '=== EXACT ROOM LAYOUT (from floor plan analysis) ===',
        roomAnalysis,
        '=== END ROOM LAYOUT ===',
        '',
        'CRITICAL: The floor plan contains ONLY the rooms listed above. Do NOT add, invent, or hallucinate any rooms that are not in the list above.',
        'Do NOT add a kitchen unless "Kitchen" is explicitly listed above.',
        'Do NOT add a living room unless "Living Room" is explicitly listed above.',
        'Do NOT add a dining room unless "Dining Room" is explicitly listed above.',
        'Do NOT add a balcony or terrace unless explicitly listed above.',
        'Do NOT add any room, space, or area that is not explicitly listed above.',
        '',
        'Furnish ONLY the rooms listed above with appropriate furniture:',
        '– Rooms labeled "Bedroom": double bed, side tables, wardrobe, rug',
        '– Rooms labeled "Bathroom": shower/bath, toilet, sink, mirror',
        '– Rooms labeled "Ensuite": shower, toilet, sink (smaller than main bathroom)',
        '– Rooms labeled "Kitchen": cabinets, fridge, stove, counter',
        '– Rooms labeled "Living": sofa, coffee table, TV unit, rug',
        '– Staircase areas: render stairs going down, no furniture',
        '– Hallway/corridor: keep mostly empty, maybe a small console table',
        '– Any unlabeled room: leave empty or add minimal neutral furniture',
      ].join('\n');
    } else {
      roomInstructions = [
        'Furnish rooms logically based on what is visible in the floor plan:',
        '– Bedrooms: double bed, side tables, wardrobe',
        '– Bathroom: shower, toilet, sink',
        '– Ensuite: shower, toilet, sink (smaller)',
        '– Staircase: render stairs, no furniture',
        '',
        'CRITICAL: Do NOT add any rooms that are not visible in the floor plan.',
        'Do NOT hallucinate or invent rooms. Only render what is shown.',
      ].join('\n');
    }

    return [
      'Transform the uploaded 2D architectural floor plan into a high-quality 3D isometric cutaway render.',
      '',
      'STRICT LAYOUT RULES:',
      '- Use the floor plan as the EXACT layout blueprint.',
      '- Preserve ALL wall positions, room proportions, door placements, and window locations EXACTLY as shown.',
      '- The number of rooms in the 3D render MUST match the number of rooms in the floor plan. No more, no less.',
      '- Do NOT add any rooms, spaces, or areas that do not exist in the original floor plan.',
      '- Do NOT merge rooms or split rooms.',
      '',
      'Remove the roof entirely. Render as a dollhouse-style cutaway with all interior rooms visible. No roof, no ceiling, no attic.',
      '',
      `Style: realistic architectural visualization. ${styleDetail}`,
      '',
      roomInstructions,
      '',
      lighting,
      '',
      'Camera angle: elevated 3/4 isometric perspective, slightly tilted downward.',
      '',
      'Clean solid muted background (soft beige or light gray gradient). No surrounding environment, no trees, no landscaping, no grass, no garden. Only the building structure and interior furnishings.',
      '',
      'Ultra-detailed, physically accurate lighting, cinematic render, soft shadows, realistic materials, subtle reflections, ambient occlusion.',
      '',
      'FINAL REMINDER: The 3D model must contain EXACTLY the same rooms as the floor plan. Do not add or remove any rooms. Do not hallucinate rooms that are not in the floor plan.',
      '',
      `User instructions: ${userPrompt}`,
    ].join('\n');
  }

  if (isInterior && hasImage) {
    return [
      'Using the uploaded floor plan as spatial reference, generate a photorealistic interior photograph.',
      `Style: ${styleDetail || 'modern, warm natural light.'}`,
      'Eye-level camera, natural daylight from windows, high detail furniture and materials.',
      'Professional real estate photography quality, sharp focus, warm tones.',
      '',
      `User instructions: ${userPrompt}`,
    ].join('\n');
  }

  // For any other prompt with an image, add basic quality instructions
  if (hasImage) {
    return [
      userPrompt,
      '',
      styleDetail ? `Design style details: ${styleDetail}` : '',
      'High quality, detailed, realistic materials, professional lighting.',
    ].filter(Boolean).join('\n');
  }

  return userPrompt;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      modelId,
      prompt,
      imageUrl,
      aspectRatio = '16:9',
      count = 1,
      roomAnalysis,
    } = body;

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    }

    const model = getImageModel(modelId);
    if (!model) {
      return NextResponse.json({ error: `Unknown model: ${modelId}` }, { status: 400 });
    }

    const hasImage = !!(imageUrl && !imageUrl.startsWith('blob:'));
    const enrichedPrompt = enrichPrompt(prompt, hasImage, roomAnalysis || undefined);

    // Build input based on model
    const input: Record<string, unknown> = {
      prompt: enrichedPrompt,
      aspect_ratio: aspectRatio,
    };

    // Add image input if model supports it and image provided
    if (imageUrl && model.supportsImg2Img && model.imageInputField) {
      // Blob URLs are browser-only and cannot be used server-side — skip them
      if (typeof imageUrl === 'string' && imageUrl.startsWith('blob:')) {
        // Ignore the image; generate text-to-image instead
      } else {
        // Convert data URIs to File objects for reliable Replicate upload
        const imageValue = typeof imageUrl === 'string' && imageUrl.startsWith('data:')
          ? dataUriToFile(imageUrl)
          : imageUrl;

        // Nano Banana takes an array of images
        if (model.id === 'nano-banana') {
          input[model.imageInputField] = [imageValue];
        } else {
          input[model.imageInputField] = imageValue;
        }

        // Flux Dev needs prompt_strength for img2img
        if (model.id === 'flux-dev') {
          input.prompt_strength = 0.75;
        }
      }
    }

    // Model-specific settings
    if (model.id === 'nano-banana') {
      input.output_format = 'jpg';
      input.aspect_ratio = aspectRatio.replace(':', ':');
    } else if (model.id === 'flux-schnell') {
      input.num_outputs = Math.min(count, 4);
      input.go_fast = true;
    } else if (model.id === 'flux-dev') {
      input.num_outputs = Math.min(count, 4);
      input.guidance = 3.5;
      input.num_inference_steps = 28;
    } else if (model.id === 'flux-1.1-pro') {
      input.output_format = 'webp';
      input.output_quality = 90;
    } else if (model.id === 'flux-1.1-pro-ultra') {
      input.output_format = 'webp';
      input.raw = false;
    } else if (model.id.startsWith('sd-3.5')) {
      input.output_format = 'webp';
      if (imageUrl && model.supportsImg2Img) {
        input.prompt_strength = 0.75;
      }
    } else if (model.id === 'sdxl') {
      input.num_outputs = Math.min(count, 4);
      input.num_inference_steps = 25;
      input.guidance_scale = 7.5;
      if (imageUrl && model.supportsImg2Img) {
        input.prompt_strength = 0.8;
      }
    } else if (model.id === 'sdxl-lightning') {
      input.num_outputs = Math.min(count, 4);
      input.num_inference_steps = 4;
    }

    // Run prediction(s)
    // Models that support num_outputs return an array
    // Pro models return a single URL, so we loop
    const supportsMultiOutput = ['flux-schnell', 'flux-dev', 'sdxl', 'sdxl-lightning'].includes(model.id);
    const images: string[] = [];

    if (supportsMultiOutput) {
      const output = await replicate.run(model.replicate as `${string}/${string}`, { input });
      if (Array.isArray(output)) {
        for (const item of output) {
          images.push(extractUrl(item));
        }
      } else {
        images.push(extractUrl(output));
      }
    } else {
      // For pro/single-output models, run sequentially for count
      const runs = Math.min(count, 4);
      for (let i = 0; i < runs; i++) {
        const output = await replicate.run(model.replicate as `${string}/${string}`, { input });
        if (Array.isArray(output)) {
          images.push(extractUrl(output[0]));
        } else {
          images.push(extractUrl(output));
        }
      }
    }

    return NextResponse.json({ images });
  } catch (error) {
    console.error('Image generation error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
