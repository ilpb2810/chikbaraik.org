$ErrorActionPreference = "Stop"

$root = $PSScriptRoot.TrimEnd([IO.Path]::DirectorySeparatorChar)
$rootPrefix = $root + [IO.Path]::DirectorySeparatorChar
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:8080/")
$listener.Start()

Write-Host "Serving $root at http://127.0.0.1:8080/ (Ctrl+C to stop)"

try {
  while ($listener.IsListening) {
    $context = $listener.GetContext()
    $response = $context.Response
    $response.Headers["X-Content-Type-Options"] = "nosniff"
    $response.Headers["Cache-Control"] = "no-store"

    if ($context.Request.HttpMethod -notin @("GET", "HEAD")) {
      $response.StatusCode = 405
      $bytes = [Text.Encoding]::UTF8.GetBytes("Method Not Allowed")
    } else {
      $relativePath = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath.TrimStart("/"))

      if ([string]::IsNullOrWhiteSpace($relativePath)) {
        $relativePath = "index.html"
      }

      $filePath = [IO.Path]::GetFullPath((Join-Path $root $relativePath))

      if (-not $filePath.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase) -or
          -not (Test-Path -LiteralPath $filePath -PathType Leaf)) {
        $response.StatusCode = 404
        $bytes = [Text.Encoding]::UTF8.GetBytes("Not Found")
      } else {
        $extension = [IO.Path]::GetExtension($filePath).ToLowerInvariant()
        $response.ContentType = switch ($extension) {
          ".html" { "text/html; charset=utf-8" }
          ".css" { "text/css; charset=utf-8" }
          ".js" { "text/javascript; charset=utf-8" }
          ".svg" { "image/svg+xml" }
          ".png" { "image/png" }
          ".jpg" { "image/jpeg" }
          ".jpeg" { "image/jpeg" }
          ".webp" { "image/webp" }
          default { "application/octet-stream" }
        }
        $response.StatusCode = 200
        $bytes = [IO.File]::ReadAllBytes($filePath)
      }
    }

    $response.ContentLength64 = $bytes.Length
    if ($context.Request.HttpMethod -ne "HEAD") {
      $response.OutputStream.Write($bytes, 0, $bytes.Length)
    }
    $response.Close()
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
