# Prueft data/events.json auf Format-Fehler. Exit 0 = ok, Exit 1 = Fehler.
# Start: powershell -ExecutionPolicy Bypass -File tools\check-events.ps1
$ErrorActionPreference = 'Stop'
$app = Split-Path $PSScriptRoot -Parent
$file = Join-Path $app 'data\events.json'
$cats = 'einkaufen','restaurants','automaten','koerperpflege','reinigung','fahrrad','secondhand','haushalt','mode','fairtrade','upcycling','reparaturen','kinder','beratung','vereine','sonstiges'
$errors = New-Object System.Collections.Generic.List[string]
$warnings = New-Object System.Collections.Generic.List[string]

$types = 'Flohmarkt','Tauschmarkt','Markt',('Repair Caf'+[char]0xE9),'Workshop','Vortrag','Lesung','Diskussion','Demo','Nachbarschaftstreffen','Vereinstreffen','Fest','Film',('F'+[char]0xFC+'hrung'),'Meetup','Sonstiges'
$bytes = [IO.File]::ReadAllBytes($file)
if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) { $errors.Add('Datei hat ein BOM - bitte als UTF-8 ohne BOM speichern') }
$today = (Get-Date).ToString('yyyy-MM-dd')
$maxDay = (Get-Date).AddDays(75).ToString('yyyy-MM-dd')
$oldDay = (Get-Date).AddDays(-8).ToString('yyyy-MM-dd')
try {
  $json = [Text.Encoding]::UTF8.GetString($bytes).TrimStart([char]0xFEFF) | ConvertFrom-Json
} catch {
  Write-Host "FEHLER: events.json ist kein gueltiges JSON: $($_.Exception.Message)"
  exit 1
}
if ($null -eq $json.events) { Write-Host 'FEHLER: Feld "events" fehlt'; exit 1 }

$ids = @{}
$keys = @{}
$dt = '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}'
$i = 0
$prevStart = $null
foreach ($e in $json.events) {
  $i++
  $label = "#$i ($($e.id))"
  foreach ($f in 'id','title','start','category','description') {
    if (-not $e.$f) { $errors.Add("$label Feld '$f' fehlt") }
  }
  if ($e.id) {
    if ($ids.ContainsKey($e.id)) { $errors.Add("$label doppelte id") } else { $ids[$e.id] = 1 }
  }
  if ($e.start -and $e.start -notmatch $dt) { $errors.Add("$label start hat falsches Format (JJJJ-MM-TTTHH:MM)") }
  if ($e.end -and $e.end -notmatch $dt) { $errors.Add("$label end hat falsches Format") }
  if ($e.start -and $e.end -and ($e.end -lt $e.start)) { $errors.Add("$label end liegt vor start") }
  if ($e.category -and ($cats -notcontains $e.category)) { $errors.Add("$label unbekannte Kategorie '$($e.category)'") }
  if (-not $e.source -or -not $e.source.url) { $errors.Add("$label source.url fehlt") }
  $tagCount = @($e.tags | Where-Object { $_ }).Count
  if ($tagCount -lt 3 -or $tagCount -gt 6) { $warnings.Add("$label hat $tagCount Stichwoerter (erwartet 3-6)") }
  if ($e.type -and ($types -notcontains $e.type)) { $warnings.Add("$label unbekannter type '$($e.type)'") }
  if (-not $e.found) { $warnings.Add("$label Feld 'found' fehlt") }
  if ($e.start -and $e.start.Substring(0, 10) -gt $maxDay) { $warnings.Add("$label liegt mehr als 75 Tage in der Zukunft") }
  $endDay = if ($e.end) { $e.end.Substring(0, 10) } elseif ($e.start) { $e.start.Substring(0, 10) } else { $today }
  if ($endDay -lt $oldDay) { $warnings.Add("$label ist seit mehr als 7 Tagen vorbei - entfernen") }
  if ($prevStart -and $e.start -and ($e.start -lt $prevStart)) { $warnings.Add("$label nicht nach start sortiert") }
  if ($e.start) { $prevStart = $e.start }
  if ($null -ne $e.lat -and ([double]$e.lat -lt 48.1 -or [double]$e.lat -gt 48.34 -or [double]$e.lon -lt 16.17 -or [double]$e.lon -gt 16.59)) {
    $warnings.Add("$label Koordinaten liegen nicht in Wien")
  }
  if ($e.title -and $e.start) {
    $k = ($e.title.ToLower() -replace '\W', '') + '|' + $e.start.Substring(0, 10)
    if ($keys.ContainsKey($k)) { $warnings.Add("$label moegliches Duplikat von $($keys[$k])") } else { $keys[$k] = $e.id }
  }
}

$warnings | ForEach-Object { Write-Host "Warnung: $_" }
if ($errors.Count) {
  $errors | ForEach-Object { Write-Host "FEHLER: $_" }
  Write-Host "$($errors.Count) Fehler in $i Events."
  exit 1
}
Write-Host "OK: $i Events, $($warnings.Count) Warnungen."
exit 0
