This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## FFmpeg Tour Rendering

This project now includes an FFmpeg-based assembly pipeline so you can stitch short AI clips into a longer architectural tour.

### API route

`POST /api/render-tour`

Request body:

```json
{
  "clips": [
    "C:/Projects/miniarc/tmp/shot-01.mp4",
    { "url": "https://example.com/shot-02.mp4" }
  ],
  "outputName": "modern-house-tour",
  "overlay": {
    "floorplanPath": "C:/Projects/miniarc/tmp/floorplan.png",
    "floorplanUrl": "https://example.com/floorplan.png",
    "x": 24,
    "y": 24,
    "width": 300,
    "roomLabels": [
      { "text": "Living Room", "start": 0, "end": 6 },
      { "text": "Kitchen", "start": 6, "end": 12 }
    ]
  },
  "music": {
    "path": "C:/Projects/miniarc/tmp/music.mp3",
    "loop": true
  }
}
```

Notes:
- `clips` are stitched in the order they are sent by the client.
- Each clip can include optional trim:
  - `{ "url": "https://.../shot.mp4", "trim": { "start": 1.2, "end": 5.8 } }`
- `blob:` clip URLs from browser uploads are converted to data URIs client-side before calling `/api/render-tour`.

Response:

```json
{
  "videoUrl": "/renders/modern-house-tour-1739899999999.mp4",
  "filePath": "C:\\Projects\\miniarc\\public\\renders\\modern-house-tour-1739899999999.mp4",
  "clipsUsed": 2
}
```

### Local script

The repository also has `scripts/render-tour.ps1`.

1. Copy and edit `scripts/render-tour.example.json`.
2. Run:

```bash
npm run render:tour
```

or:

```bash
powershell -ExecutionPolicy Bypass -File scripts/render-tour.ps1 -ConfigPath scripts/render-tour.example.json
```
