/**
 * Tokenizes a cURL command string, respecting single/double quotes,
 * $'...' ANSI-C quoting, and backslash line continuations.
 */
function tokenize(input) {
  // Normalize line continuations (trailing backslash + newline)
  const src = input.replace(/\\\n\s*/g, ' ').trim();

  const tokens = [];
  let i = 0;

  while (i < src.length) {
    // Skip whitespace
    while (i < src.length && /\s/.test(src[i])) i++;
    if (i >= src.length) break;

    if (src[i] === "'" && src[i + 1] !== undefined) {
      // Single-quoted: no escape processing
      i++;
      let str = '';
      while (i < src.length && src[i] !== "'") str += src[i++];
      i++; // closing quote
      tokens.push(str);
    } else if (src[i] === '$' && src[i + 1] === "'") {
      // $'...' ANSI-C quoting
      i += 2;
      let str = '';
      while (i < src.length && src[i] !== "'") {
        if (src[i] === '\\' && i + 1 < src.length) {
          i++;
          const esc = src[i];
          str += esc === 'n' ? '\n' : esc === 't' ? '\t' : esc === 'r' ? '\r' : esc;
        } else {
          str += src[i];
        }
        i++;
      }
      i++; // closing quote
      tokens.push(str);
    } else if (src[i] === '"') {
      // Double-quoted: process common escape sequences
      i++;
      let str = '';
      while (i < src.length && src[i] !== '"') {
        if (src[i] === '\\' && i + 1 < src.length) {
          i++;
          const esc = src[i];
          str += esc === 'n' ? '\n' : esc === 't' ? '\t' : esc === 'r' ? '\r' : esc;
        } else {
          str += src[i];
        }
        i++;
      }
      i++; // closing quote
      tokens.push(str);
    } else {
      // Unquoted token
      let str = '';
      while (i < src.length && !/\s/.test(src[i])) str += src[i++];
      tokens.push(str);
    }
  }

  return tokens;
}

/** Strip a single layer of surrounding quotes from a string if present. */
function unquote(s) {
  if (
    (s.startsWith("'") && s.endsWith("'")) ||
    (s.startsWith('"') && s.endsWith('"'))
  ) {
    return s.slice(1, -1);
  }
  return s;
}

// Flags that consume a following value but we don't use
const SKIP_VALUE_FLAGS = new Set([
  '-o', '--output', '-u', '--user', '-A', '--user-agent',
  '--connect-timeout', '--max-time', '-m', '-e', '--referer',
  '--cacert', '--cert', '--key', '-b', '--cookie', '-c', '--cookie-jar',
  '--proxy', '-x', '--proxy', '-w', '--write-out', '--limit-rate',
  '--dns-servers', '--resolve', '--interface',
]);

// Flags that are standalone (no value)
const SKIP_LONE_FLAGS = new Set([
  '-s', '--silent', '-v', '--verbose', '-L', '--location',
  '-k', '--insecure', '-i', '--include', '-g', '--globoff',
  '--compressed', '-f', '--fail', '-S', '--show-error',
  '-n', '--netrc', '-N', '--no-buffer', '--http1.0', '--http1.1',
  '--http2', '-4', '--ipv4', '-6', '--ipv6', '--no-keepalive',
  '--tcp-nodelay',
]);

/**
 * Parses a cURL command string into { url, method, headers, body }.
 * Throws if the input doesn't look like a cURL command or has no URL.
 */
export function parseCurl(input) {
  const tokens = tokenize(input.trim());

  if (tokens.length === 0) throw new Error('Empty input');

  // Allow leading "curl" or "\curl" (escaped curl)
  if (!/^\\?curl$/i.test(tokens[0])) {
    throw new Error('Command must start with "curl"');
  }

  let url = null;
  let method = null;
  const headers = {};
  let body = null;

  let i = 1;
  while (i < tokens.length) {
    const tok = tokens[i];

    // Handle --flag=value syntax (including --flag='value' and --flag="value")
    let flag = tok;
    let inlineValue = null;
    if (tok.startsWith('-') && tok.includes('=')) {
      const eqIdx = tok.indexOf('=');
      flag = tok.slice(0, eqIdx);
      inlineValue = unquote(tok.slice(eqIdx + 1));
    }

    // Helper: get next value (inline or next token)
    const nextVal = () => {
      if (inlineValue !== null) return inlineValue;
      i++;
      return tokens[i] ?? '';
    };

    if (flag === '--url') {
      url = nextVal();
    } else if (flag === '-X' || flag === '--request') {
      method = nextVal().toUpperCase();
    } else if (flag === '--head' || flag === '-I') {
      method = 'HEAD';
    } else if (flag === '-H' || flag === '--header') {
      const hdr = nextVal();
      const colon = hdr.indexOf(':');
      if (colon > 0) {
        headers[hdr.slice(0, colon).trim()] = hdr.slice(colon + 1).trim();
      }
    } else if (
      flag === '-d' || flag === '--data' || flag === '--data-raw' ||
      flag === '--data-ascii' || flag === '--data-binary'
    ) {
      body = nextVal();
      if (!method) method = 'POST';
    } else if (flag === '--data-urlencode') {
      body = nextVal();
      if (!method) method = 'POST';
    } else if (flag === '--json') {
      // curl 7.82+ shorthand: sets body, Content-Type, and Accept
      body = nextVal();
      method = method ?? 'POST';
      headers['Content-Type'] = headers['Content-Type'] ?? 'application/json';
      headers['Accept'] = headers['Accept'] ?? 'application/json';
    } else if (SKIP_VALUE_FLAGS.has(flag)) {
      nextVal(); // consume and discard
    } else if (SKIP_LONE_FLAGS.has(flag)) {
      // no value to consume
    } else if (!tok.startsWith('-')) {
      // Bare positional argument — treat as URL if we don't have one yet
      if (!url) url = tok;
    }
    // Unknown flags: silently skip

    i++;
  }

  if (!url) throw new Error('Could not find a URL in the cURL command');

  // Validate the URL is parseable
  try {
    new URL(url);
  } catch {
    throw new Error(`Parsed URL does not appear valid: ${url}`);
  }

  if (!method) method = body ? 'POST' : 'GET';

  return { url, method: method.toUpperCase(), headers, body: body ?? null };
}
