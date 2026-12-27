param(
    [string]$OutputDirectory = (Join-Path $PSScriptRoot 'dist'),
    [switch]$IncludePersonalMusic
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

# Use the same local scripts as the browser, stripping cache version queries.
$files = @('index.html', 'START_HERE.txt', 'README.md', 'bell-line.css')
$html = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'index.html') -Raw
$scripts = [regex]::Matches($html, '(?i)<script\b[^>]*\bsrc=["'']([\w./-]+\.js)(?:\?[^"'']*)?["'']')
if (!$scripts.Count) { throw 'No game scripts found in index.html.' }
foreach ($script in $scripts) {
    $path = $script.Groups[1].Value
    if ($path.StartsWith('/') -or $path.Contains('..')) { throw "Invalid script path: $path" }
    $files += $path
}
# Ship portraits and enemy sprites also use dynamically assembled paths.
$files += Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'assets') -File |
    Where-Object { $_.Extension -in '.jpg', '.webp', '.png', '.svg' } |
    ForEach-Object { 'assets/' + $_.Name }
$files += Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'assets/dialogue') -File |
    Where-Object { $_.Extension -in '.wav', '.mp3' } |
    ForEach-Object { 'assets/dialogue/' + $_.Name }
$files += Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'assets/bell-line') -File -Recurse |
    ForEach-Object { $_.FullName.Substring($PSScriptRoot.Length + 1) }
if ($IncludePersonalMusic) {
    $files += @('assets/halcyon-veil-a.mp3', 'assets/halcyon-veil-b.mp3', 'assets/halcyon-battle.mp3', 'assets/silent-flank.mp3', 'MUSIC_NOTICE.md')
}
foreach ($relative in $files) {
    if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot $relative) -PathType Leaf)) {
        throw "Required package file missing: $relative"
    }
}

$OutputDirectory = (New-Item -ItemType Directory -Force -Path $OutputDirectory).FullName
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
$destination = Join-Path $OutputDirectory "StarshipPatrol-Portable-$stamp.zip"
$stream = [System.IO.File]::Open($destination, [System.IO.FileMode]::CreateNew)
$zip = [System.IO.Compression.ZipArchive]::new($stream, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($relative in $files) {
        $entry = 'StarshipPatrol/' + $relative.Replace('\', '/')
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $zip, (Join-Path $PSScriptRoot $relative), $entry,
            [System.IO.Compression.CompressionLevel]::Optimal
        ) | Out-Null
    }
} finally {
    $zip.Dispose()
    $stream.Dispose()
}

$check = [System.IO.Compression.ZipFile]::OpenRead($destination)
try {
    if ($check.Entries.Count -ne $files.Count) { throw 'Archive file count mismatch.' }
    foreach ($entry in $check.Entries) {
        if ($entry.Length -eq 0) { throw "Empty archive entry: $($entry.FullName)" }
        if ($entry.FullName.Contains('\')) { throw 'Archive paths must use forward slashes.' }
        Write-Output $entry.FullName
    }
} finally {
    $check.Dispose()
}
Write-Output "PACKAGE: $destination"
