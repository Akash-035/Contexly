export function validatePdf(file: File | undefined): string | null {
  if (!file) return "Choose a PDF file.";
  if (file.type !== "application/pdf") return "Only PDF files are allowed.";
  if (file.size > 10 * 1024 * 1024)
    return "Choose a PDF no larger than 10 MiB.";
  return null;
}
export function validWebUrl(value: string): boolean {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}
export function validYoutubeUrl(value: string): boolean {
  if (!validWebUrl(value)) return false;
  const host = new URL(value).hostname.toLowerCase();
  return (
    host === "youtu.be" ||
    host === "youtube.com" ||
    host.endsWith(".youtube.com")
  );
}
