const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestJson(path, options = {}, { retries = 2, timeoutMs = 20000 } = {}) {
  let lastError = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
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
        throw new Error(message);
      }

      return await response.json();
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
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
  return requestJson('/api/timetable/generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function parseLeaveRules(payload) {
  return requestJson('/api/rules/parse', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function planSubstitutions(payload) {
  return requestJson('/api/substitutions/plan', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export { API_BASE_URL };
