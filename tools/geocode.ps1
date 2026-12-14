# Ermittelt Koordinaten fuer Wiener Adressen ueber Nominatim (OpenStreetMap).
# Umlaute/ss werden korrekt uebertragen (UTF-8), max. 1 Anfrage pro Sekunde.
#
# Einzeln:   powershell -NoProfile -ExecutionPolicy Bypass -File tools\geocode.ps1 -Address "Stumpergasse 41, 1060 Wien"
# Mehrere:   ... -File tools\geocode.ps1 -InFile adressen.txt     (eine Adresse pro Zeile, Datei in UTF-8)
# Ausgabe:   JSON-Liste [{ address, lat, lon }], lat/lon = null wenn nichts gefunden oder nicht in Wien
param([string]$Address, [string]$InFile)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8

$list = @()
if ($Address) { $list += $Address }
if ($InFile) { $list += [IO.File]::ReadAllLines((Resolve-Path $InFile), [Text.Encoding]::UTF8) | Where-Object { $_.Trim() } }
if (-not $list.Count) { Write-Host 'Bitte -Address oder -InFile angeben.'; exit 1 }

$out = @()
foreach ($a in $list) {
  $q = $a.Trim()
  if ($q -notmatch 'Wien') { $q = "$q, Wien" }
  $url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=at&q=' + [Uri]::EscapeDataString($q)
  $lat = $null; $lon = $null
  try {
    $r = Invoke-RestMethod -Uri $url -UserAgent 'able-event-scout/1.0' -TimeoutSec 30
    if ($r -and $r.Count -gt 0) {
      $la = [double]$r[0].lat; $lo = [double]$r[0].lon
      if ($la -gt 48.1 -and $la -lt 48.34 -and $lo -gt 16.17 -and $lo -lt 16.59) { $lat = $la; $lon = $lo }
    }
  } catch { }
  $out += [pscustomobject]@{ address = $a.Trim(); lat = $lat; lon = $lon }
  Start-Sleep -Milliseconds 1200
}
ConvertTo-Json -InputObject @($out) -Depth 3
