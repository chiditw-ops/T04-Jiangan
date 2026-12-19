$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$records=Get-Content -LiteralPath "$PSScriptRoot\app\records.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$dir=Join-Path $PSScriptRoot 'app\english'
[IO.Directory]::CreateDirectory($dir) | Out-Null
$synth=[System.Speech.Synthesis.SpeechSynthesizer]::new()
$synth.SelectVoice("Microsoft Zira Desktop")
Write-Output $synth.Voice.Name
if ($synth.Voice.Culture.Name -notmatch '^en-') {throw "English voice unavailable"}
$synth.Rate=-1
$format=[System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(22050,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
function Write-GuideUtterance([String] $Name,[String] $Phrase) {
    $out=[IO.MemoryStream]::new()
    $synth.SetOutputToAudioStream($out,$format)
    $speech=$Phrase -replace '(?<=\d)\u2013(?=\d)',' to ' -replace '\u2013',' ' -replace '\u2019',"'" -replace 'Gude Temple','Goo duh Temple' -replace 'Bagong','Bah gong' -replace 'Zhan Tianyou','Jahn Tien yo' -replace 'Dazhimen','Dah jir men' -replace 'Hankou','Hahn ko' -replace 'Wuhan','Woo hahn' -replace 'Yuantong','Yuen tong' -replace 'Lihuangpi','Lee hwang pee' -replace 'Jiang.an','Jee ahng ahn'
    $synth.Speak($speech)
    $synth.SetOutputToNull()
    if ($out.Length -lt 16000) {throw "Missing audio for $Name"}
    [IO.File]::WriteAllBytes((Join-Path $dir "$Name.pcm"),$out.ToArray())
    $out.Dispose()
}
try {
 Write-GuideUtterance "unknown" "No verified information is available for this question. Try a suggested question or check the source index."
 $i=0
 foreach($site in $records.sites) {
    Write-GuideUtterance "site_$i" ($site.name[1]+'.')
    $j=0
    foreach($fact in $site.facts) {
        Write-GuideUtterance "record_$($i)_$j" $fact.t[1]
        $j++
    }
    $i++
 }
} finally { $synth.Dispose() }
Get-ChildItem $dir | Measure-Object -Property Length -Sum
