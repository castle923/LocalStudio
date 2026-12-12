param([Parameter(Mandatory=$true)][string]$Folder)
$ErrorActionPreference='Stop'
$v=New-Object -ComObject SAPI.SpVoice
$tok=@($v.GetVoices()|Where-Object {$_.GetDescription() -like '*Heami*'})|Select-Object -First 1
if(!$tok){throw 'Windows 한국어 음성을 찾지 못했습니다.'}
$v.Voice=$tok
$items=@('반복되는 선에서, 새로운 궤도가 태어납니다.','형태가 바뀔 때마다 리듬도 달라집니다.','빛을 따라, 나만의 장면을 만들어 보세요.')
for($n=0;$n -lt $items.Count;$n++){
 $p=Join-Path $Folder "voice-$n.wav";$stream=New-Object -ComObject SAPI.SpFileStream
 try{$stream.Open($p,3,$false);$v.AudioOutputStream=$stream;[void]$v.Speak($items[$n],0)}finally{$stream.Close();[void][System.Runtime.InteropServices.Marshal]::FinalReleaseComObject($stream)}
}
[void][System.Runtime.InteropServices.Marshal]::FinalReleaseComObject($v)
