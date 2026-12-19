# Local persistent Windows OCR worker. STDIN: base64 PNG/JPEG. STDOUT: UTF8 JSON lines.
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Drawing
$null = [Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
$null = [Windows.Globalization.Language,Windows.Foundation,ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.SoftwareBitmap,Windows.Foundation,ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrResult,Windows.Foundation,ContentType=WindowsRuntime]
$convert = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq ('IAsyncOperation'+[char]96+'1') } | Select-Object -First 1
function Resolve-WinRT($op,[type]$rtype) {
  $job=$convert.MakeGenericMethod($rtype).Invoke($null,@($op))
  return $job.GetAwaiter().GetResult()
}
$engines=@()
foreach($tag in @('zh-Hans-CN','en-US','zh-Hant-TW')) {
  $engine=[Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new($tag))
  if($engine) { $engines+=$engine }
  if ($engines.Count -eq 2) { break }
}
$limit=[Math]::Min(3200,[int][Windows.Media.Ocr.OcrEngine]::MaxImageDimension)
function Read-Raster($im,$target,$edges,$lang) {
  $w=$im.Width; $h=$im.Height
  $strip=[Math]::Min([int]($h*0.245),[int]($w*0.48))
  if($edges -and $strip -lt 10) { return }
  $side=[Math]::Max(1,[int]($w*0.33))
  $sides=[int]$edges -eq 2
  if([int]$edges -eq 3){$strip=[Math]::Max(2,[int]($h*0.125))}
  $useHeight=if($sides){$h}elseif($edges){2*$strip}else{$h}
  $useWidth=if($sides){2*$side}else{$w}
  $ratio=[Math]::Min(3.25,$target/[Math]::Max($useWidth,$useHeight))
  $nw=[Math]::Max(2,[int]($ratio*$useWidth)); $nh=[Math]::Max(2,[int]($ratio*$useHeight))
  $canvas=[System.Drawing.Bitmap]::new($nw,$nh)
  $ctx=[System.Drawing.Graphics]::FromImage($canvas)
  $buf=[System.IO.MemoryStream]::new()
  $ras=$null; $bmp=$null
  try {
    $ctx.Clear([System.Drawing.Color]::White)
    $ctx.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    if($sides) {
      $half=[int]($nw/2)
      $ctx.DrawImage($im,[System.Drawing.Rectangle]::new(0,0,$half,$nh),0,0,$side,$h,[System.Drawing.GraphicsUnit]::Pixel)
      $ctx.DrawImage($im,[System.Drawing.Rectangle]::new($half,0,$half,$nh),($w-$side),0,$side,$h,[System.Drawing.GraphicsUnit]::Pixel)
    } elseif($edges) {
      $half=[int]($nh/2)
      $ctx.DrawImage($im,[System.Drawing.Rectangle]::new(0,0,$nw,$half),0,0,$w,$strip,[System.Drawing.GraphicsUnit]::Pixel)
      $ctx.DrawImage($im,[System.Drawing.Rectangle]::new(0,$half,$nw,$half),0,($h-$strip),$w,$strip,[System.Drawing.GraphicsUnit]::Pixel)
    } else { $ctx.DrawImage($im,0,0,$nw,$nh) }
    $canvas.Save($buf,[System.Drawing.Imaging.ImageFormat]::Bmp)
    $buf.Position=0
    $ras=[System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($buf)
    $dec=Resolve-WinRT ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($ras)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $bmp=Resolve-WinRT ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $res=Resolve-WinRT ($engines[$lang].RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
    foreach ($line in $res.Lines) { $line.Text }
  } finally {
    if ($null -ne $bmp) {$bmp.Dispose()}
    if ($null -ne $ras) {$ras.Dispose()}
    $buf.Dispose();$ctx.Dispose();$canvas.Dispose()
  }
}
# Recover thin light/dark text on busy backgrounds. Compose the top and# bottom bands at high contrast, retaining the full width to keep context.function Read-Bands($im,$target,$cut) {  $w=$im.Width; $h=$im.Height  if($w -lt 20 -or $h -lt 20) { return }  $strip=[Math]::Min([int]($h*0.18),[int]($w*0.36))  $scale=[Math]::Min(3.0,$target/[Math]::Max($w,2*$strip))  $nw=[Math]::Max(1,[int]($w*$scale)); $nh=[Math]::Max(1,[int]($strip*$scale))  $canvas=[System.Drawing.Bitmap]::new($nw,2*$nh)  $attrs=[System.Drawing.Imaging.ImageAttributes]::new()  $ctx=[System.Drawing.Graphics]::FromImage($canvas)  try {    $ctx.Clear([System.Drawing.Color]::White)    $ctx.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic    $mat=[System.Drawing.Imaging.ColorMatrix]::new()    $k=8.0    if($cut -gt 0.5) {$k=-8.0}    $channel=@(.33,.34,.33)    $mat.Matrix00=$mat.Matrix01=$mat.Matrix02=$k*$channel[0]    $mat.Matrix10=$mat.Matrix11=$mat.Matrix12=$k*$channel[1]    $mat.Matrix20=$mat.Matrix21=$mat.Matrix22=$k*$channel[2]    $mat.Matrix40=$mat.Matrix41=$mat.Matrix42=0.5-$k*$cut    $attrs.SetColorMatrix($mat)    $ctx.DrawImage($im,[System.Drawing.Rectangle]::new(0,0,$nw,$nh),0,0,$w,$strip,[System.Drawing.GraphicsUnit]::Pixel,$attrs)    $ctx.DrawImage($im,[System.Drawing.Rectangle]::new(0,$nh,$nw,$nh),0,($h-$strip),$w,$strip,[System.Drawing.GraphicsUnit]::Pixel,$attrs)    Read-Raster $canvas $target $false 0  } finally {    $ctx.Dispose();$attrs.Dispose();$canvas.Dispose()  }}# Check both reading directions on the left and right edges. Rotate only# narrow strips on a temporary bitmap, never the source image.function Read-Vertical($im,$lang) {  $w=$im.Width; $h=$im.Height  if ([Math]::Min($w,$h) -lt 40) {return}  $sw=[Math]::Min([int]($w*.20),[int]($h*.30))  $scale=[Math]::Min(2.4,1800.0/$h)  $height=[int]($h*$scale)  $width=[Math]::Max(10,[int]($sw*$scale))  $sides=[System.Drawing.Bitmap]::new($width*2,$height)  $graphics=[System.Drawing.Graphics]::FromImage($sides)  try {    $graphics.Clear([System.Drawing.Color]::White)    $graphics.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic    $graphics.DrawImage($im,[System.Drawing.Rectangle]::new(0,0,$width,$height),0,0,$sw,$h,[System.Drawing.GraphicsUnit]::Pixel)    $graphics.DrawImage($im,[System.Drawing.Rectangle]::new($width,0,$width,$height),($w-$sw),0,$sw,$h,[System.Drawing.GraphicsUnit]::Pixel)    $graphics.Dispose()    $graphics=$null    $sides.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone)    $first=@(Read-Raster $sides $height $false $lang)    $first    if (!(Has-Caption $first)) {      $sides.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipNone)      Read-Raster $sides $height $false $lang    }  } finally {    if ($null -ne $graphics){$graphics.Dispose()}    $sides.Dispose()  }}# A clear caption in the full-width passes needs no extra edge crops. A# negated or educational sentence is still checked in full by inspect_lines.function Has-Caption($lines) {  foreach($line in $lines) {    $s=$line -replace '[\s._-]+',''    if ($s -match '(?i)^(?:(?:\u672c)?(?:\u56fe|\u56fe\u7247|\u4f5c\u54c1|\u5185\u5bb9)?\u7531)?(?:a[i1l|\u4e28\u5de5\u300a\u3008]|\u4eba\u5de5\u667a\u80fd)(?:\u751f\u6210|\u5408\u6210|\u7ed8\u5236|generated|created|gc)(?:\u56fe\u7247|\u5185\u5bb9)?$|^(generated|created|made)(by|with|using)a[i1l]$') {return $true}  }  return $false}while ($null -ne ($inputLine=[Console]::ReadLine())) {
  $stream=$null; $src=$null
  try {
    if(!$engines.Count) { throw 'Install the Windows Chinese/English OCR language features first.' }
    $stream=[System.IO.MemoryStream]::new([Convert]::FromBase64String($inputLine))
    $src=[System.Drawing.Image]::FromStream($stream)
    if($src.Width*$src.Height -gt 24000000) {throw '24 megapixel limit'}
    $lines=@(Read-Raster $src 1700 $false 0)
    if ($engines.Count -gt 1 -and !(Has-Caption $lines)) { $lines+=@(Read-Raster $src 1950 $false 1) }
    if (!(Has-Caption $lines)) { $lines+=@(Read-Raster $src ([Math]::Min($limit,2600)) $true 0) }
    if (!(Has-Caption $lines)) { $lines+=@(Read-Vertical $src 0) }
    if (!(Has-Caption $lines)) {      $target=[Math]::Min(2350, $limit)      $lines+=@(Read-Bands $src $target .80)      if (!(Has-Caption $lines)) { $lines+=@(Read-Bands $src $target .15) }    }    if (!(Has-Caption $lines)) {      $lines+=@(Read-Raster $src 2050 2 0)      $lines+=@(Read-Raster $src $limit 3 0)      if ($engines.Count -gt 1 -and !(Has-Caption $lines)) { $lines+=@(Read-Raster $src 2300 $true 1) }    }    $out=@{ok=$true;lines=@($lines | Select-Object -Unique);languages=@($engines | ForEach-Object {$_.RecognizerLanguage.LanguageTag})}
  } catch { $out=@{ok=$false;error=$_.Exception.Message;line=$_.InvocationInfo.ScriptLineNumber} }
  finally { if($null -ne $src){$src.Dispose()}; if($null -ne $stream){$stream.Dispose()};$inputLine=$null }
  [Console]::WriteLine(($out | ConvertTo-Json -Compress -Depth 5))
}
