export async function saveExportFile(name: string, text: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mimeType + ";charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  try {
    link.click();
    return "Download started. Check your browser’s downloads.";
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function shareExportFile(name: string, text: string, mimeType: string) {
  const files = [new File([text], name, { type: mimeType })];
  if (!navigator.canShare?.({ files })) throw new Error("This browser cannot share files. Use Download instead.");
  try {
    await navigator.share({ files });
  } catch (error) {
    if (!(error instanceof Error && error.name === "AbortError")) throw error;
  }
}
