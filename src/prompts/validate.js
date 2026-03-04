export function validateUrl(input) {
  const str = input.trim();
  if (!str) return 'URL is required';
  try {
    const url = new URL(str);
    if (!['http:', 'https:'].includes(url.protocol)) {
      return 'URL must use http or https protocol';
    }
    return true;
  } catch {
    return 'Please enter a valid URL (e.g. https://example.com/api)';
  }
}

export function validatePositiveInt(input) {
  const n = parseInt(input, 10);
  if (isNaN(n) || n < 1) return 'Please enter a positive integer';
  return true;
}

export function validatePositiveNumber(input) {
  const n = parseFloat(input);
  if (isNaN(n) || n <= 0) return 'Please enter a positive number';
  return true;
}

export function validateHeader(input) {
  if (!input.trim()) return true; // empty = done adding headers
  if (!input.includes(':')) return 'Format must be "Header-Name: value"';
  return true;
}
