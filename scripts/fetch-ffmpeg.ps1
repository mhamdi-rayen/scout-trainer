# Downloads the LGPL FFmpeg build used to export highlight videos into src-tauri\ffmpeg.
# Run once before `npm run dev` / `npm run build`; the release workflow runs it too.
param(
    [string]$Version = "9.1"
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$target = Join-Path $PSScriptRoot "..\src-tauri\ffmpeg"
if (Test-Path (Join-Path $target "ffmpeg.exe")) {
    Write-Host "FFmpeg is already in $target"
    exit 0
}

$name = "ffmpeg-n$Version-latest-win64-lgpl-$Version"
$url = "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/$name.zip"
$temp = Join-Path ([IO.Path]::GetTempPath()) "scout-trainer-ffmpeg-$([guid]::NewGuid())"
New-Item -ItemType Directory -Force $temp, $target | Out-Null

try {
    Write-Host "Downloading $url"
    Invoke-WebRequest $url -OutFile "$temp\ffmpeg.zip"
    Expand-Archive "$temp\ffmpeg.zip" -DestinationPath $temp
    Copy-Item "$temp\$name\bin\ffmpeg.exe" $target
    Copy-Item "$temp\$name\LICENSE.txt" (Join-Path $target "FFmpeg-LICENSE.txt")
    Write-Host "FFmpeg $Version saved to $target"
}
finally {
    Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue
}
