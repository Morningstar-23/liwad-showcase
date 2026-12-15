export const pad = (n: number) => String(n).padStart(2, '0');
export const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};
