import { NextRequest, NextResponse } from 'next/server';
import Replicate from 'replicate';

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

const ANALYSIS_PROMPT = `You are an expert architectural floor plan analyzer. Analyze this 2D floor plan image and extract a COMPLETE and EXACT description of every room and feature visible.

OUTPUT FORMAT — follow this structure precisely:

ROOM LIST:
For each room, state:
- Room name (exactly as labeled in the drawing, e.g. "Bedroom 1", "Bathroom", "Ensuite")
- Position in the layout (e.g. "top-left", "bottom-right", "center")
- Approximate relative size (small / medium / large)
- Any doors or openings visible (and which room they connect to)
- Any windows visible (and which wall they are on)

STAIRCASE/HALLWAY:
- Note any staircases, hallways, or corridors and their position

CRITICAL RULES:
1. ONLY list rooms that are EXPLICITLY labeled or clearly visible in the floor plan
2. Do NOT invent, assume, or add any rooms not shown (no kitchen, no living room, no dining room unless explicitly labeled)
3. If a room has no label but is clearly a distinct space, describe it as "Unlabeled room" with its position
4. Read ALL text labels in the image carefully — these are the room names
5. Note the overall shape and proportions of the floor plan

Be precise and factual. Do not hallucinate or add anything not visible in the image.`;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { imageUrl } = body;

    if (!imageUrl) {
      return NextResponse.json(
        { error: 'Image URL is required' },
        { status: 400 }
      );
    }

    // Prepare the image input
    const imageValue =
      typeof imageUrl === 'string' && imageUrl.startsWith('data:')
        ? dataUriToFile(imageUrl)
        : imageUrl;

    // Use Meta Llama 3.2 90B Vision for floor plan analysis
    const output = await replicate.run(
      'meta/meta-llama-3.2-90b-vision-instruct',
      {
        input: {
          image: imageValue,
          prompt: ANALYSIS_PROMPT,
          max_tokens: 1500,
          temperature: 0.1, // Low temperature for factual extraction
        },
      }
    );

    // Output may be a stream of tokens or a string
    let analysis = '';
    if (Array.isArray(output)) {
      analysis = output.join('');
    } else if (typeof output === 'string') {
      analysis = output;
    } else {
      analysis = String(output);
    }

    return NextResponse.json({ analysis: analysis.trim() });
  } catch (error) {
    console.error('Floor plan analysis error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
