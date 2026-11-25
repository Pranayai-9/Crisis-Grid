// src/services/dataService.ts
const API_BASE = 'http://localhost:8000/api';

export async function fetchLiveIncidents(zoneId?: string) {
  try {
    const url = zoneId ? `${API_BASE}/incidents?zone=${zoneId}` : `${API_BASE}/incidents`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('API fetch failed');
    return await response.json();
  } catch (err) {
    console.warn('Falling back to internal simulation dataset:', err);
    return null; // Triggers fallback inside SimulationContext
  }
}

export async function fetchGeoJSON() {
  const response = await fetch('http://localhost:8000/geo/varuna_zones.json');
  return await response.json();
}