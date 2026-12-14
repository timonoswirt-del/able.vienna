# Holt offene Daten der Stadt Wien (data.wien.gv.at, CC BY 4.0 - dieselben Daten wie im Stadtplan wien.gv.at/stadtplan)
# und schreibt data/stadt-wien.js. Start: powershell -ExecutionPolicy Bypass -File tools\stadt-wien.ps1
$ErrorActionPreference = 'Stop'
$app = Split-Path $PSScriptRoot -Parent
$ATTR = 'Stadt Wien – data.wien.gv.at'
function Get-Layer($name) {
  $u = "https://data.wien.gv.at/daten/geo?service=WFS&request=GetFeature&version=1.1.0&typeName=ogdwien:$name&srsName=EPSG:4326&outputFormat=json"
  $r = Invoke-WebRequest $u -UseBasicParsing -UserAgent 'able-stadt-wien/1.0' -TimeoutSec 120
  $t = [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray())
  $f = ($t | ConvertFrom-Json).features
  Write-Host "$name : $(@($f).Count)"
  return $f
}
# "10., Columbus Platz 7-8" -> "Columbus Platz 7-8, 1100 Wien"
function Format-Addr($a, $plz) {
  $a = "$a".Trim()
  if ($a -match '^(\d{1,2})\.,\s*(.+)$') { return "$($matches[2].Trim()), $(1000 + [int]$matches[1] * 10) Wien" }
  if ($plz) { return "$a, $plz Wien" }
  return $a
}
function New-Place($id, $name, $cat, $sub, $f, $extra) {
  $p = [ordered]@{ id = $id; name = $name; category = $cat }
  if ($sub) { $p.sub = $sub }
  $p.lat = [math]::Round([double]$f.geometry.coordinates[1], 6); $p.lon = [math]::Round([double]$f.geometry.coordinates[0], 6)
  foreach ($k in $extra.Keys) { if ($extra[$k]) { $p[$k] = $extra[$k] } }
  $p.official = $true; $p.attribution = $ATTR
  return $p
}
$out = New-Object System.Collections.ArrayList

# Radservice: Reparaturstationen, Pumpen, Schlauchautomaten, Selbsthilfewerkstaetten
foreach ($f in Get-Layer 'RADSERVICEOGD') {
  $q = $f.properties; if ($q.STATUS -and $q.STATUS -ne 'Aktiv') { continue }
  $bez = "$($q.BEZEICHNUNG)".Trim(); $betr = "$($q.BETREIBER)".Trim()
  $hours = $bez -match 'Öffnungszeiten'
  if ($bez -eq 'Selbsthilfewerkstatt') {
    $p = New-Place "wien-rad-$($q.OBJECTID)" "$betr – Selbsthilfewerkstatt" 'fahrrad' 'fahrrad-werkstatt' $f @{ address = (Format-Addr $q.ADRESSE $q.PLZ); website = $q.WEBLINK1; description = 'Offene Fahrrad-Selbsthilfewerkstatt: Werkzeug und Hilfe zum Selberreparieren.' }
  } else {
    $tool = @{ Werkzeug = 'Werkzeug'; Pumpe = 'Pumpe'; Schlauchautomat = 'Schlauch-Automat' }[$q.ICON]
    $nm = ($bez -replace ' während der Öffnungszeiten', '') + $(if ($betr) { " ($betr)" } else { '' })
    $p = New-Place "wien-rad-$($q.OBJECTID)" $nm 'fahrrad' 'fahrrad-station' $f @{ address = (Format-Addr $q.ADRESSE $q.PLZ); website = $q.WEBLINK1; opening_hours = $(if ($hours) { 'nur während der Öffnungszeiten' } else { '' }) }
    # 24/7 nur, wenn die Station im oeffentlichen Raum steht (Betreiber Stadt/Wiener Linien); sonst keine Angabe
    $p.access24 = (-not $hours) -and ($betr -match 'Wiener Linien|Wienobil|MA \d+')
    $p.tools = @($tool | Where-Object { $_ })
  }
  [void]$out.Add($p)
}

# Maerkte
foreach ($f in Get-Layer 'MARKTOGD') {
  $q = $f.properties
  $flohmarkt = $q.ART_TXT -match 'Floh|Antiquit'
  $p = New-Place "wien-markt-$($q.MARKT_ID)" $q.MARKT_TXT $(if ($flohmarkt) { 'secondhand' } else { 'einkaufen' }) $(if ($flohmarkt) { $null } else { 'einkaufen-markt' }) $f @{ address = "$(1000 + [int]$q.BEZIRK * 10) Wien"; website = $q.URL_1; description = $(switch -regex ($q.ART_TXT) { 'Staendig' { 'Ständiger Wiener Detailmarkt.' } 'Temporaer' { 'Temporärer Markt (an bestimmten Tagen).' } 'Floh' { 'Flohmarkt der Stadt Wien.' } 'Antiquit' { 'Antiquitäten- und Kunstmarkt.' } }) }
  [void]$out.Add($p)
}

# Gebietsbetreuungen
foreach ($f in Get-Layer 'GEBIETSBETREUUNGOGD') {
  $q = $f.properties
  [void]$out.Add((New-Place "wien-gb-$($q.OBJECTID)" $q.BEZEICHNUNG 'vereine' $null $f @{ address = (Format-Addr $q.ADRESSE $null); website = $q.WEBLINK1; opening_hours = $q.OEFFNUNGSZEIT; description = 'Gebietsbetreuung/Stadtteilmanagement der Stadt Wien: Anlaufstelle für Nachbarschaft, Wohnen und Grätzl-Projekte.' }))
}

# Sozialmaerkte
$i = 0
foreach ($f in Get-Layer 'SOZIALMARKTOGD') {
  $q = $f.properties; $i++
  [void]$out.Add((New-Place "wien-sozialmarkt-$i" ($q.BEZEICHNUNG -replace '\s+(Sozialmarkt Wien, )?gemeinnütziger Verein$', '') 'einkaufen' 'einkaufen-sonstiges' $f @{ address = (Format-Addr $q.ADRESSE $null); website = $q.WEBLINK1; description = 'Sozialmarkt: günstige, oft gerettete Lebensmittel. Einkauf nur mit Einkaufspass (für Menschen mit geringem Einkommen).' }))
}

# Trinkbrunnen: nur Trinkstellen (keine Sprühnebelduschen, Zier-, Spiel- oder Grundwasserbrunnen, keine temporären)
$drink = '^(Trinkbrunnen|Trinkbrunnen mit Tränke|Trinkhydrant|Trinkhydrant mit Tränke|Auslaufbrunnen|Auslaufbrunnen mit Tränke)$'
foreach ($f in Get-Layer 'TRINKBRUNNENOGD') {
  $q = $f.properties; $typ = "$($q.BASIS_TYP_TXT)".Trim()
  if ($typ -notmatch $drink) { continue }
  $desc = 'Trinkwasser der Wiener Hochquellenleitung.' + $(if ($typ -match 'Tränke') { ' Mit Hundetränke.' } else { '' }) + ' Hinweis: Viele Trinkbrunnen sind im Winter abgedreht.'
  [void]$out.Add((New-Place "wien-trink-$($q.OBJECTID)" ($typ -replace ' mit Tränke', '') 'trinkbrunnen' $null $f @{ description = $desc }))
}

# Oeffentliches WLAN
foreach ($f in Get-Layer 'WLANWIENATOGD') {
  $q = $f.properties
  [void]$out.Add((New-Place "wien-wlan-$($q.OBJECTID)" "WLAN – $("$($q.NAME)".Trim())" 'wlan' $null $f @{ address = (Format-Addr $q.ADRESSE $null); website = $q.WEITERE_INFORMATIONEN; description = 'Kostenloses öffentliches WLAN der Stadt Wien („wien.at Public WLAN“).' }))
}
foreach ($f in Get-Layer 'WLANWRLOGD') {
  $q = $f.properties
  [void]$out.Add((New-Place "wien-wlwlan-$($q.OBJECTID)" "Wiener Linien WLAN – $(("$($q.ADRESSE)" -replace '^\d+\.,\s*', '').Trim())" 'wlan' $null $f @{ address = (Format-Addr $q.ADRESSE $null); website = $q.WEITERE_INFORMATIONEN; description = 'Gratis-WLAN der Wiener Linien in der Station.' }))
}

$json = ConvertTo-Json @($out) -Depth 5 -Compress
$hdr = "// Automatisch erzeugt von tools/stadt-wien.ps1 am $(Get-Date -Format yyyy-MM-dd)`r`n// Datenquelle: Stadt Wien – data.wien.gv.at (CC BY 4.0), dieselben Daten wie im Stadtplan wien.gv.at/stadtplan`r`nwindow.OFFICIAL_PLACES = "
[IO.File]::WriteAllText((Join-Path $app 'data\stadt-wien.js'), $hdr + $json + ";`r`n", (New-Object System.Text.UTF8Encoding($false)))
Write-Host "OK: $($out.Count) Orte -> data/stadt-wien.js"
$out | Group-Object { "$($_.category)$(if ($_.sub) { '/' + $_.sub })" } | ForEach-Object { Write-Host "  $($_.Name): $($_.Count)" }