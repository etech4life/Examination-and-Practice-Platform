// Prints only the certificate (.ur-certificate-print) on A4 landscape with no
// margins. "Download PDF" uses the same path: the browser's vector print, so
// the PDF keeps real text, the logo, borders and a sharp QR code. The page
// title becomes the suggested PDF file name.
//
// Printing waits for the web fonts and the logo images first; otherwise a
// slow connection could put a fallback font or a blank logo into the PDF.
async function assetsReady(timeoutMs = 4000) {
  const images = Array.from(document.querySelectorAll<HTMLImageElement>('.ur-certificate-print img'));
  const waits: Promise<unknown>[] = [
    document.fonts?.ready ?? Promise.resolve(),
    ...images.map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => undefined))),
  ];
  await Promise.race([Promise.all(waits), new Promise((resolve) => setTimeout(resolve, timeoutMs))]);
}

export async function printCertificate(fileName?: string) {
  await assetsReady();
  const pageStyle = document.createElement('style');
  pageStyle.textContent = '@page { size: A4 landscape; margin: 0; }';
  document.head.appendChild(pageStyle);
  const title = document.title;
  if (fileName) document.title = fileName;
  document.body.classList.add('printing-certificate');
  const cleanup = () => {
    document.body.classList.remove('printing-certificate');
    pageStyle.remove();
    document.title = title;
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
}
