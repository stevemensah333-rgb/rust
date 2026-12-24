// Saves a .rustcoast file (backup, class pack or results) through a temporary
// object URL. Everything stays on the device; the browser does the saving.
export function downloadJsonText(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
