/**
 * 后端 Content-Disposition 里的中文文件名经常被编码两层（%25E6... → %E6... → 新）。
 * clklog-v2 用 decodeURI 再 decodeURIComponent。这里最多解两层，解不动就停。
 */
export function decodeDownloadFileName(raw: string) {
  let name = raw.trim().replace(/^(?:UTF-8|utf-8)''/, '').replace(/^"|"$/g, '')
  for (let i = 0; i < 2; i++) {
    if (!/%[0-9A-Fa-f]{2}/.test(name)) break
    try {
      const next = decodeURIComponent(name)
      if (next === name) break
      name = next
    } catch {
      break
    }
  }
  return name
}

export function fileNameFromDisposition(disposition: string, fallback = 'export') {
  const star = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(disposition)
  if (star?.[1]) return decodeDownloadFileName(star[1])
  const plain = /filename="?([^";]+)"?/i.exec(disposition)
  if (plain?.[1]) return decodeDownloadFileName(plain[1])
  return fallback
}

export function blobDownloads(data: BlobPart, fileName: string) {
  if (!data) return
  const url = window.URL.createObjectURL(new Blob([data]))
  const link = document.createElement('a')
  link.style.display = 'none'
  link.href = url
  link.setAttribute('download', fileName)
  document.body.appendChild(link)
  link.click()
  window.URL.revokeObjectURL(url)
  document.body.removeChild(link)
}
