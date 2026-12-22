// Deletes what the old prototype left in visitors' browsers. Remove this file and its script tag after March 2027.
try {
  for (const k of Object.keys(localStorage)) if (k.startsWith('hvac_platform_')) localStorage.removeItem(k)
} catch {}
