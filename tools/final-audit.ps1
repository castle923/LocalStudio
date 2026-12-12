$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$homepath=(Resolve-Path (Join-Path $env:LOCALAPPDATA 'LocalStudio')).Path
$orig=(Get-Content -LiteralPath (Join-Path $env:USERPROFILE '.codex\tooling\design-studio\accepted-files.json') -Raw|ConvertFrom-Json)
$bad=@($orig|Where-Object { -not(Test-Path -LiteralPath $_.Path) -or (Get-FileHash -LiteralPath $_.Path -Algorithm SHA256).Hash -ne $_.Hash })
function SizeGiB($p){$m=Get-ChildItem -LiteralPath $p -Recurse -File -Force -ErrorAction SilentlyContinue|Measure-Object Length -Sum; return [Math]::Round([double]$m.Sum/1GB,3)}
$ledger=@();foreach($f in @((Join-Path $root 'evidence\ai-resources.jsonl'),(Join-Path $root 'evidence\bench\ai-resources.jsonl'),(Join-Path $homepath 'workspace\runtime.jsonl'))){if(Test-Path -LiteralPath $f){$ledger+=@(Get-Content -LiteralPath $f|Where-Object{$_}|ForEach-Object{$_|ConvertFrom-Json})}}
$all=@(Get-CimInstance Win32_Process)
$active=@();$reused=@();foreach($g in @($ledger|Where-Object{$_.pid}|Group-Object pid)){
 $proc=@($all|Where-Object ProcessId -eq ([int]$g.Name)); if(!$proc.Count){continue}
 $s=@($g.Group|Where-Object {$_.status -match 'start'}|Sort-Object time|Select-Object -Last 1)
 if($s.Count -and $proc[0].ExecutablePath -eq $s[0].executable -and [Math]::Abs(($proc[0].CreationDate.ToUniversalTime()-[datetimeoffset]::Parse($s[0].time).UtcDateTime).TotalSeconds) -lt 8){$active+=[int]$g.Name}else{$reused+=[int]$g.Name}
}
$ports=@(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue|Where-Object {$_.LocalPort -in 8765,11435}|Select-Object LocalAddress,LocalPort,OwningProcess)
$ownedMatches=@($all|Where-Object { $_.Name -match '^(node|ollama|python|LocalStudio|ffmpeg)\.exe$' -and ($_.CommandLine -match 'LocalStudio[\\/](server\.cjs|ai[\\/]worker\.py|qa[\\/]tester|tests[\\/])' -or $_.ExecutablePath -eq (Join-Path $root 'LocalStudio.exe'))}|Select-Object Name,ProcessId,ParentProcessId,CreationDate)
$dirs=@{};foreach($rel in @('ai\tmp','workspace\jobs','public-checks')){$p=Join-Path $homepath $rel;if(Test-Path -LiteralPath $p){$dirs[$rel]=@(Get-ChildItem -LiteralPath $p -Force).Count}}
$recovery=Get-Content (Join-Path $root 'evidence\stage-recovery.json') -Raw|ConvertFrom-Json
$r=[ordered]@{checkedAt=[DateTimeOffset]::Now.ToString('o');runtimeFiles=((Get-Content (Join-Path $root 'evidence\release-manifest.json') -Raw|ConvertFrom-Json).files.psobject.Properties|Measure-Object).Count;originalFiles=$orig.Count;hashMismatches=$bad.Count;projectGiB=SizeGiB $root;dedicatedDataGiB=SizeGiB $homepath;freeGiB=[Math]::Round((Get-PSDrive C).Free/1GB,2);measuredLedgerPids=@($ledger|Where-Object {$_.pid}|Select-Object -ExpandProperty pid -Unique).Count;stillRunningByIdentity=$active;unrelatedOrReusedPids=$reused;boundedProcessMatches=$ownedMatches;dedicatedTestListeners=$ports;temporaryEntries=$dirs;engineeringSourcePreserved=$recovery.preserved;previousStagingAbsent=(-not(Test-Path -LiteralPath (Join-Path (Split-Path $root -Parent) 'Codex\LocalStudio')));retained='Installed models, Python environment and cache, user workspace, WebView2 profile, model-download partial, diagnostic exports, reviewed sources and evidence.'}
$r|ConvertTo-Json -Depth 6|Set-Content -LiteralPath (Join-Path $root 'evidence\local-audit.json') -Encoding utf8
$r|ConvertTo-Json -Depth 5
