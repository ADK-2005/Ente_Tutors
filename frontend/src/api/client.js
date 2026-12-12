const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestJson(path, options = {}, { retries = 1, timeoutMs = 30000 } = {}) {
  let lastError = null;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const response = await fetch(`${API_BASE_URL}${path}`, {
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers || {}),
        },
        ...options,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!response.ok) {
        let message = `HTTP ${response.status}`;
        try {
          const errBody = await response.json();
          message = errBody.detail || errBody.message || message;
        } catch {
          // Ignore JSON parse errors on non-JSON error pages
        }
        const httpErr = new Error(message);
        httpErr.status = response.status;
        throw httpErr;
      }

      return await response.json();
    } catch (err) {
      clearTimeout(timer);
      lastError = timedOut
        ? new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s. Please try again.`)
        : err;

      // Do not retry client errors (4xx) or explicit timeouts
      if ((err.status && err.status >= 400 && err.status < 500) || timedOut) {
        break;
      }

      if (attempt < retries) {
        await sleep(1500 * (attempt + 1));
      }
    }
  }

  throw lastError || new Error('Request failed');
}

export async function pingHealth({ retries = 6 } = {}) {
  return requestJson('/health', { method: 'GET' }, { retries, timeoutMs: 12000 });
}

export async function fetchSampleSchool() {
  return requestJson('/api/sample-school', { method: 'GET' }, { retries: 2, timeoutMs: 25000 });
}

export async function generateTimetable(payload) {
  return requestJson(
    '/api/timetable/generate',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    { retries: 1, timeoutMs: 45000 },
  );
}

export async function parseLeaveRules(payload) {
  return requestJson(
    '/api/rules/parse',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    { retries: 0, timeoutMs: 65000 },
  );
}

export async function planSubstitutions(payload) {
  return requestJson(
    '/api/substitutions/plan',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    { retries: 0, timeoutMs: 90000 },
  );
}

export { API_BASE_URL };