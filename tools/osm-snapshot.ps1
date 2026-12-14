# Erzeugt data/osm-snapshot.js: eine mitgelieferte Kopie der OSM-Daten,
# die die App nutzt, wenn kein Overpass-Server erreichbar ist.
# Die Abfrage wird direkt aus js/osm.js gelesen, damit sie immer gleich bleibt.
# Start:  powershell -ExecutionPolicy Bypass -File tools\osm-snapshot.ps1
$ErrorActionPreference = 'Stop'
$app = Split-Path $PSScriptRoot -Parent
$src = [IO.File]::ReadAllText((Join-Path $app 'js\osm.js'))
$m = [regex]::Match($src, 'const QUERY = `([\s\S]*?)`;')
if (-not $m.Success) { throw 'QUERY nicht in js/osm.js gefunden' }
$query = $m.Groups[1].Value.Trim()

$endpoints = @(
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
)
foreach ($url in $endpoints) {
  try {
    Write-Host "Frage $url ab ..."
    $resp = Invoke-WebRequest -Uri $url -Method Post -Body @{ data = $query } -UseBasicParsing -TimeoutSec 120 -UserAgent 'able-snapshot/1.0'
    # Antwort selbst als UTF-8 lesen (PowerShell 5.1 nimmt sonst Latin-1 -> kaputte Umlaute)
    $text = [Text.Encoding]::UTF8.GetString($resp.RawContentStream.ToArray())
    if (-not $text.TrimStart().StartsWith('{')) { throw 'keine JSON-Antwort' }
    $count = ([regex]::Matches($text, '"type":\s*"(node|way|relation)"')).Count
    if ($count -eq 0) { throw 'leere Antwort' }
    $out = Join-Path $app 'data\osm-snapshot.js'
    [IO.File]::WriteAllText($out, "// Automatisch erzeugt von tools/osm-snapshot.ps1 - Daten (c) OpenStreetMap-Mitwirkende, ODbL`nwindow.OSM_SNAPSHOT = $text;`n", [Text.UTF8Encoding]::new($false))
    Write-Host "OK: $count Elemente -> $out"
    exit 0
  } catch { Write-Host "  fehlgeschlagen: $($_.Exception.Message)" }
}
Write-Host 'Kein Server hat geantwortet. Spaeter erneut versuchen.'
exit 1
