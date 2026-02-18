import { randomUUID } from 'crypto';
import { spawn } from 'child_process';
import { copyFile, mkdir, readFile, rm, writeFile } from 'fs/promises';
import { existsSync } from 'fs';
import os from 'os';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

type ClipInput =
  | string
  | {
      path?: string;
      url?: string;
      dataUri?: string;
      trim?: {
        start?: number;
        end?: number;
      };
    };

type RoomLabel = {
  text: string;
  start: number;
  end: number;
  x?: number;
  y?: number;
  fontSize?: number;
  color?: string;
};

type RenderTourRequest = {
  clips: ClipInput[];
  outputName?: string;
  overlay?: {
    floorplanPath?: string;
    floorplanUrl?: string;
    x?: number;
    y?: number;
    width?: number;
    roomLabels?: RoomLabel[];
  };
  music?: {
    path?: string;
    url?: string;
    loop?: boolean;
  };
};

function sanitizeFileName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

async function runFfmpeg(args: string[]): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => {
      reject(err);
    });

    child.on('close', (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`ffmpeg exited with code ${code}: ${stderr}`));
    });
  });
}

async function assertFfmpegAvailable(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn('ffmpeg', ['-version'], { stdio: 'ignore' });
    child.on('error', () => reject(new Error('ffmpeg is not installed or not in PATH')));
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error('ffmpeg is not available'));
    });
  });
}

async function downloadToFile(url: string, destination: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download ${url} (${response.status})`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  await writeFile(destination, buffer);
}

function normalizeClip(input: ClipInput): {
  path?: string;
  url?: string;
  dataUri?: string;
  trim?: { start?: number; end?: number };
} {
  if (typeof input === 'string') {
    if (/^data:/i.test(input)) {
      return { dataUri: input };
    }
    if (/^https?:\/\//i.test(input)) {
      return { url: input };
    }
    return { path: input };
  }
  return input;
}

function dataUriToBuffer(dataUri: string): Buffer {
  const parts = dataUri.split(',');
  if (parts.length < 2) {
    throw new Error('Invalid data URI');
  }
  return Buffer.from(parts[1], 'base64');
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/,/g, '\\,');
}

export async function POST(req: NextRequest) {
  const tempDir = path.join(os.tmpdir(), `tour-render-${randomUUID()}`);

  try {
    await assertFfmpegAvailable();

    const body = (await req.json()) as RenderTourRequest;
    const clips = body.clips ?? [];

    if (!Array.isArray(clips) || clips.length === 0) {
      return NextResponse.json({ error: 'At least one clip is required' }, { status: 400 });
    }

    await mkdir(tempDir, { recursive: true });

    const localClipPaths: string[] = [];

    for (let i = 0; i < clips.length; i += 1) {
      const clip = normalizeClip(clips[i]);
      const rawPath = path.join(tempDir, `clip-raw-${i}.mp4`);
      const outPath = path.join(tempDir, `clip-${i}.mp4`);

      if (clip.path) {
        const resolved = path.resolve(clip.path);
        if (!existsSync(resolved)) {
          return NextResponse.json({ error: `Clip file not found: ${clip.path}` }, { status: 400 });
        }
        await copyFile(resolved, rawPath);
      } else if (clip.url) {
        await downloadToFile(clip.url, rawPath);
      } else if (clip.dataUri) {
        await writeFile(rawPath, dataUriToBuffer(clip.dataUri));
      } else {
        return NextResponse.json({ error: `Invalid clip at index ${i}` }, { status: 400 });
      }

      // Normalize each clip and optionally trim before concat.
      const trimStart = clip.trim?.start;
      const trimEnd = clip.trim?.end;
      if (typeof trimStart === 'number' && typeof trimEnd === 'number' && trimEnd <= trimStart) {
        return NextResponse.json(
          { error: `Invalid trim range at clip index ${i}: end must be greater than start` },
          { status: 400 }
        );
      }
      const normalizeArgs = ['-y'];
      if (typeof trimStart === 'number' && trimStart > 0) {
        normalizeArgs.push('-ss', String(trimStart));
      }
      normalizeArgs.push('-i', rawPath);
      if (typeof trimEnd === 'number' && trimEnd > 0) {
        if (typeof trimStart === 'number' && trimStart >= 0) {
          const duration = Math.max(0.05, trimEnd - trimStart);
          normalizeArgs.push('-t', String(duration));
        } else {
          normalizeArgs.push('-to', String(trimEnd));
        }
      }
      normalizeArgs.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', outPath);

      await runFfmpeg(normalizeArgs);

      localClipPaths.push(outPath);
    }

    const concatListPath = path.join(tempDir, 'clips.txt');
    const concatList = localClipPaths
      .map((clipPath) => `file '${clipPath.replace(/'/g, "'\\''")}'`)
      .join('\n');
    await writeFile(concatListPath, concatList, 'utf8');

    const assembledPath = path.join(tempDir, 'assembled.mp4');
    await runFfmpeg([
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatListPath,
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      assembledPath,
    ]);

    let currentVideoPath = assembledPath;

    if (body.overlay) {
      const { overlay } = body;
      let floorplanPath: string | null = null;

      if (overlay.floorplanPath) {
        const resolved = path.resolve(overlay.floorplanPath);
        if (!existsSync(resolved)) {
          return NextResponse.json({ error: `Floorplan not found: ${overlay.floorplanPath}` }, { status: 400 });
        }
        floorplanPath = resolved;
      } else if (overlay.floorplanUrl) {
        floorplanPath = path.join(tempDir, 'floorplan.png');
        await downloadToFile(overlay.floorplanUrl, floorplanPath);
      }

      const filteredPath = path.join(tempDir, 'with-overlay.mp4');

      if (floorplanPath || (overlay.roomLabels && overlay.roomLabels.length > 0)) {
        const hasFloorplan = Boolean(floorplanPath);
        const roomLabels = overlay.roomLabels ?? [];
        const steps: string[] = [];

        if (hasFloorplan) {
          const x = overlay.x ?? 24;
          const y = overlay.y ?? 24;
          const width = overlay.width ?? 300;
          steps.push(`[1:v]scale=${width}:-1[floorplan]`);
          steps.push(`[0:v][floorplan]overlay=${x}:${y}[v0]`);
        }

        const labelStart = hasFloorplan ? 'v0' : '0:v';
        let currentLabelInput = labelStart;

        roomLabels.forEach((label, index) => {
          const x = label.x ?? 40;
          const y = label.y ?? 40;
          const fontSize = label.fontSize ?? 34;
          const color = label.color ?? 'white';
          const safeText = escapeText(label.text);
          const outLabel = `v${index + 1}`;
          steps.push(
            `[${currentLabelInput}]drawtext=text='${safeText}':x=${x}:y=${y}:fontsize=${fontSize}:fontcolor=${color}:enable='between(t,${label.start},${label.end})'[${outLabel}]`
          );
          currentLabelInput = outLabel;
        });

        const filterComplex = steps.join(';');
        const videoMap = `[${currentLabelInput}]`;

        const args = ['-y', '-i', currentVideoPath];
        if (hasFloorplan && floorplanPath) {
          args.push('-i', floorplanPath);
        }
        args.push(
          '-filter_complex',
          filterComplex,
          '-map',
          videoMap,
          '-map',
          '0:a?',
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          filteredPath
        );

        await runFfmpeg(args);
        currentVideoPath = filteredPath;
      }
    }

    if (body.music) {
      const musicPath = path.join(tempDir, 'music-track');
      let localMusicPath = '';

      if (body.music.path) {
        const resolved = path.resolve(body.music.path);
        if (!existsSync(resolved)) {
          return NextResponse.json({ error: `Music file not found: ${body.music.path}` }, { status: 400 });
        }
        localMusicPath = resolved;
      } else if (body.music.url) {
        await downloadToFile(body.music.url, musicPath);
        localMusicPath = musicPath;
      }

      if (localMusicPath) {
        const withMusicPath = path.join(tempDir, 'with-music.mp4');
        const musicArgs = [
          '-y',
          '-i',
          currentVideoPath,
          ...(body.music.loop ? ['-stream_loop', '-1'] : []),
          '-i',
          localMusicPath,
          '-map',
          '0:v',
          '-map',
          '1:a',
          '-c:v',
          'copy',
          '-c:a',
          'aac',
          '-shortest',
          withMusicPath,
        ];
        await runFfmpeg(musicArgs);
        currentVideoPath = withMusicPath;
      }
    }

    const outputDir = path.join(process.cwd(), 'public', 'renders');
    await mkdir(outputDir, { recursive: true });

    const outputBaseName = body.outputName ? sanitizeFileName(body.outputName) : 'tour';
    const finalFileName = `${outputBaseName || 'tour'}-${Date.now()}.mp4`;
    const finalPath = path.join(outputDir, finalFileName);

    const fileBuffer = await readFile(currentVideoPath);
    await writeFile(finalPath, fileBuffer);

    return NextResponse.json({
      videoUrl: `/renders/${finalFileName}`,
      filePath: finalPath,
      clipsUsed: clips.length,
    });
  } catch (error) {
    console.error('Render tour error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    if (existsSync(tempDir)) {
      await rm(tempDir, { recursive: true, force: true });
    }
  }
}
