param(
    [string]$OutputDirectory = (Join-Path $PSScriptRoot 'dist'),
    [switch]$IncludePersonalMusic
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$files = @(
    'index.html', 'game.js', 'arcade.js', 'dogfight.js', 'graphics.js', 'sound.js', 'assets/phaser-array.js',
    'assets/ship-atlas.png', 'assets/player-flagship.png', 'assets/flagship-cruiser.png', 'assets/flagship-damage.png', 'assets/borg-atlas.png', 'assets/blockade.png', 'assets/skirmisher.png', 'assets/patrol-turret.png', 'assets/patrol-squadrons.png', 'assets/elite-fleet.png', 'assets/veteran-fleet.png', 'assets/repair-station.png', 'assets/wreck-salvage.png', 'assets/captain-bajork.jpg', 'assets/captain-davis.jpg', 'assets/blockade-warden.jpg', 'assets/wayfarer.png', 'assets/executioner.png', 'assets/deep-space.png', 'assets/captain-quill.jpg', 'assets/commander-vex.jpg', 'assets/marshal-tull.jpg', 'assets/asteroid-1.png', 'assets/asteroid-2.png', 'assets/asteroid-3.png', 'assets/admiral-venn.jpg', 'assets/warden-sable.jpg', 'assets/warden-sable-borg.jpg', 'assets/quill-hollow.jpg', 'assets/commander-rook.jpg', 'assets/echo.svg', 'START_HERE.txt', 'README.md'
)
$files += Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'assets/dialogue') -Filter '*.wav' -File | ForEach-Object { 'assets/dialogue/' + $_.Name }
if ($IncludePersonalMusic) {
    $files += @('assets/halcyon-veil-a.mp3', 'assets/halcyon-veil-b.mp3', 'assets/halcyon-battle.mp3', 'assets/silent-flank.mp3', 'MUSIC_NOTICE.md')
}
foreach ($relative in $files) {
    if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot $relative) -PathType Leaf)) {
        throw "Required package file missing: $relative"
    }
}

New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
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
