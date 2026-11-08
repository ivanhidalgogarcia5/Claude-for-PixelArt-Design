# Rebuilds every sprites/<name>/src into <name>.aseprite (one tag per animation) plus a spritesheet+JSON, PNG frames and 8x GIF previews per tag.
# Usage: .\tools\build.ps1 [-Sprite <name>] [-GifScale <n>]   (-GifScale: smaller previews for huge sprites, default 8)
param([string]$Sprite = '*', [int]$GifScale = 8)
. "$PSScriptRoot\find-aseprite.ps1"
if (-not $aseprite) { throw 'Aseprite not found: set $env:ASEPRITE to the full path of aseprite.exe' }
# aseprite.exe is a GUI-subsystem app: `&` returns before it finishes, so wait explicitly.
function ase { Start-Process $aseprite -ArgumentList ($args | ForEach-Object { "`"$_`"" }) -Wait -NoNewWindow }
$root = Split-Path $PSScriptRoot
foreach ($dir in Get-ChildItem "$root\sprites" -Directory -Filter $Sprite) {
  # folders without src are not sprites (a generator that writes several, like ui_stations, or hand-made files): leave them alone
  if (-not (Test-Path "$($dir.FullName)\src")) { continue }
  $name = $dir.Name
  $file = "$($dir.FullName)\$name.aseprite"
  $out = "$($dir.FullName)\export"
  Remove-Item $file, $out -Recurse -Force -ErrorAction SilentlyContinue
  New-Item -ItemType Directory -Force "$out\frames" | Out-Null
  ase -b --script-param "dir=$($dir.FullName)\src" --script-param "out=$file" --script "$PSScriptRoot\grid_to_aseprite.lua"
  if (-not (Test-Path $file)) { throw "build failed for $name (see Aseprite error above)" }
  ase -b $file --sheet-type rows --split-tags --sheet "$out\${name}_sheet.png" --data "$out\${name}_sheet.json" --format json-array --list-tags
  # sprites with "== <layer>" sections also get one sheet per layer, same layout as the full sheet (e.g. body without the weapon + weapon alone)
  $extra = @(Select-String -Path "$($dir.FullName)\src\*.txt" -Pattern '^== (\S+)$' | ForEach-Object { $_.Matches[0].Groups[1].Value } | Sort-Object -Unique)
  if ($extra.Count) {
    foreach ($layer in @('main') + $extra) {
      # without --data aseprite prints the JSON to stdout; the full sheet's JSON already describes these
      ase -b --layer $layer $file --sheet-type rows --split-tags --sheet "$out\${name}_sheet_$layer.png" --data "$out\layer.json"
      Remove-Item "$out\layer.json"
    }
  }
  foreach ($anim in Get-ChildItem "$($dir.FullName)\src\*.txt" -Exclude palette.txt) {
    $tag = $anim.BaseName
    ase -b --tag $tag $file --save-as "$out\frames\${name}_${tag}_{tagframe1}.png"
    ase -b --tag $tag $file --scale $GifScale --save-as "$out\${name}_${tag}_x$GifScale.gif"
  }
  Write-Output "built $name"
}
