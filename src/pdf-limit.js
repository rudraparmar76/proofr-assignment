// The JSON upload adds about 33% in base64. Keep it below Vercel's 4.5 MB limit.
export const pdfBytes = 3 * 1024 * 1024;
export const pdfSizeMessage = "Choose a PDF of up to 3 MB or paste its text.";
