param(
  [Parameter(Mandatory = $true)]
  [string]$ConfigPath
)

$ErrorActionPreference = 'Stop'

if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
  throw 'ffmpeg is not installed or not available in PATH.'
}

if (-not (Test-Path $ConfigPath)) {
  throw "Config file not found: $ConfigPath"
}

$config = Get-Content -Path $ConfigPath -Raw | ConvertFrom-Json

if (-not $config.clips -or $config.clips.Count -eq 0) {
  throw 'Config must include at least one clip path in clips[]'
}

$tempDir = Join-Path $env:TEMP ("tour-render-" + [guid]::NewGuid().ToString())
New-Item -ItemType Directory -Force -Path $tempDir | Out-Null

try {
  $resolvedClips = @()
  for ($i = 0; $i -lt $config.clips.Count; $i++) {
    $clip = [string]$config.clips[$i]
    if (-not (Test-Path $clip)) {
      throw "Clip not found: $clip"
    }

    $target = Join-Path $tempDir ("clip-$i.mp4")
    Copy-Item -Path $clip -Destination $target -Force
    $resolvedClips += $target
  }

  $concatList = Join-Path $tempDir 'clips.txt'
  ($resolvedClips | ForEach-Object { "file '$_'" }) -join "`n" | Set-Content -Path $concatList -Encoding UTF8

  $assembled = Join-Path $tempDir 'assembled.mp4'
  & ffmpeg -y -f concat -safe 0 -i $concatList -c:v libx264 -pix_fmt yuv420p -c:a aac $assembled

  $current = $assembled

  if ($config.overlay -and $config.overlay.floorplanPath) {
    if (-not (Test-Path $config.overlay.floorplanPath)) {
      throw "Floorplan not found: $($config.overlay.floorplanPath)"
    }

    $overlayOut = Join-Path $tempDir 'with-overlay.mp4'
    $overlayX = if ($config.overlay.x) { [int]$config.overlay.x } else { 24 }
    $overlayY = if ($config.overlay.y) { [int]$config.overlay.y } else { 24 }
    $overlayWidth = if ($config.overlay.width) { [int]$config.overlay.width } else { 300 }

    $filter = "[1:v]scale=$overlayWidth:-1[floorplan];[0:v][floorplan]overlay=$overlayX:$overlayY"
    & ffmpeg -y -i $current -i $config.overlay.floorplanPath -filter_complex $filter -map 0:a? -c:v libx264 -pix_fmt yuv420p -c:a aac $overlayOut
    $current = $overlayOut
  }

  if ($config.musicPath) {
    if (-not (Test-Path $config.musicPath)) {
      throw "Music not found: $($config.musicPath)"
    }

    $musicOut = Join-Path $tempDir 'with-music.mp4'
    & ffmpeg -y -i $current -stream_loop -1 -i $config.musicPath -map 0:v -map 1:a -c:v copy -c:a aac -shortest $musicOut
    $current = $musicOut
  }

  $output = if ($config.outputPath) { [string]$config.outputPath } else { "public/renders/tour-$(Get-Date -Format 'yyyyMMdd-HHmmss').mp4" }
  $outputDir = Split-Path -Path $output -Parent
  if ($outputDir) {
    New-Item -ItemType Directory -Force -Path $outputDir | Out-Null
  }

  Copy-Item -Path $current -Destination $output -Force
  Write-Host "Rendered: $output"
}
finally {
  if (Test-Path $tempDir) {
    Remove-Item -Path $tempDir -Recurse -Force
  }
}
