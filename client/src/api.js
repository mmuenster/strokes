const BASE = '/api';

async function req(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}

export const api = {
  courses: {
    list: () => req('GET', '/courses'),
    get: (id) => req('GET', `/courses/${id}`),
    lookup: (body) => req('POST', '/courses/lookup', body),
    fetchScorecard: (body) => req('POST', '/courses/fetch-scorecard', body),
    create: (body) => req('POST', '/courses', body),
  },
  rounds: {
    list: () => req('GET', '/rounds'),
    get: (id) => req('GET', `/rounds/${id}`),
    create: (body) => req('POST', '/rounds', body),
    update: (id, body) => req('PUT', `/rounds/${id}`, body),
    delete: (id) => req('DELETE', `/rounds/${id}`),
  },
  holes: {
    create: (roundId, body) => req('POST', `/rounds/${roundId}/holes`, body),
    update: (id, body) => req('PUT', `/holes/${id}`, body),
    delete: (id) => req('DELETE', `/holes/${id}`),
    suggestPickup: (id) => req('GET', `/holes/${id}/pickup`),
    pickUp: (id, score) => req('PUT', `/holes/${id}/pickup`, { score }),
    undoPickup: (id) => req('DELETE', `/holes/${id}/pickup`),
  },
  clubs: {
    list: () => req('GET', '/clubs'),
    create: (body) => req('POST', '/clubs', body),
    reorder: (ids) => req('PUT', '/clubs/order', { ids }),
    restore: (id) => req('PUT', `/clubs/${id}/restore`),
    delete: (id) => req('DELETE', `/clubs/${id}`),
  },
  shots: {
    list: (holeId) => req('GET', `/holes/${holeId}/shots`),
    create: (holeId, body) => req('POST', `/holes/${holeId}/shots`, body),
    update: (id, body) => req('PUT', `/shots/${id}`, body),
    delete: (id) => req('DELETE', `/shots/${id}`),
  },
};
