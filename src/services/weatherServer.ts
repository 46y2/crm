import type { WeatherForecastDay, WeatherTodayInfo } from '../types.ts';

const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

const CARDINAL_ES: Record<string, string> = {
  NORTH: 'N',
  NORTH_NORTHEAST: 'NNE',
  NORTHEAST: 'NE',
  EAST_NORTHEAST: 'ENE',
  EAST: 'E',
  EAST_SOUTHEAST: 'ESE',
  SOUTHEAST: 'SE',
  SOUTH_SOUTHEAST: 'SSE',
  SOUTH: 'S',
  SOUTH_SOUTHWEST: 'SSO',
  SOUTHWEST: 'SO',
  WEST_SOUTHWEST: 'OSO',
  WEST: 'O',
  WEST_NORTHWEST: 'ONO',
  NORTHWEST: 'NO',
  NORTH_NORTHWEST: 'NNO',
};

function formatWindCardinal(cardinal?: string): string | undefined {
  const key = String(cardinal || '').toUpperCase().trim();
  if (!key) return undefined;
  return CARDINAL_ES[key] || key.slice(0, 3);
}

function formatForecastDayInfo(
  displayDate: { year?: number; month?: number; day?: number } | undefined,
  index: number
): { dateIso: string; dayLabel: string } {
  const y = Number(displayDate?.year);
  const m = Number(displayDate?.month);
  const d = Number(displayDate?.day);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d) || y < 2000) {
    return {
      dateIso: `day-${index}`,
      dayLabel: index === 0 ? 'Hoy' : index === 1 ? 'Mañana' : `Día ${index + 1}`,
    };
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  const dateIso = `${y}-${pad(m)}-${pad(d)}`;
  if (index === 0) return { dateIso, dayLabel: 'Hoy' };
  if (index === 1) return { dateIso, dayLabel: 'Mañana' };
  const utcDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const raw = utcDate.toLocaleDateString('es-CL', {
    weekday: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const formatted = raw.replace(/\./g, '').trim();
  return {
    dateIso,
    dayLabel: formatted.charAt(0).toUpperCase() + formatted.slice(1),
  };
}

const WEATHER_TYPE_ES: Record<string, string> = {
  CLEAR: 'Despejado',
  MOSTLY_CLEAR: 'Mayormente despejado',
  PARTLY_CLOUDY: 'Parcialmente nublado',
  MOSTLY_CLOUDY: 'Mayormente nublado',
  CLOUDY: 'Nublado',
  WINDY: 'Ventoso',
  WIND_AND_RAIN: 'Viento y lluvia',
  LIGHT_RAIN_SHOWERS: 'Chubascos débiles',
  CHANCE_OF_SHOWERS: 'Probabilidad de chubascos',
  SCATTERED_SHOWERS: 'Chubascos aislados',
  RAIN_SHOWERS: 'Chubascos',
  HEAVY_RAIN_SHOWERS: 'Chubascos intensos',
  LIGHT_TO_MODERATE_RAIN: 'Lluvia ligera a moderada',
  MODERATE_TO_HEAVY_RAIN: 'Lluvia moderada a intensa',
  RAIN: 'Lluvia',
  LIGHT_RAIN: 'Lluvia ligera',
  HEAVY_RAIN: 'Lluvia intensa',
  RAIN_PERIODICALLY_HEAVY: 'Lluvia intermitente',
  LIGHT_SNOW_SHOWERS: 'Chubascos de nieve',
  CHANCE_OF_SNOW_SHOWERS: 'Probabilidad de nieve',
  SCATTERED_SNOW_SHOWERS: 'Nieve aislada',
  SNOW_SHOWERS: 'Nevadas',
  HEAVY_SNOW_SHOWERS: 'Nevadas intensas',
  LIGHT_TO_MODERATE_SNOW: 'Nieve ligera a moderada',
  MODERATE_TO_HEAVY_SNOW: 'Nieve moderada a intensa',
  SNOW: 'Nieve',
  LIGHT_SNOW: 'Nieve ligera',
  HEAVY_SNOW: 'Nieve intensa',
  SNOWSTORM: 'Tormenta de nieve',
  SNOW_PERIODICALLY_HEAVY: 'Nevadas intermitentes',
  HEAVY_SNOW_STORM: 'Tormenta fuerte de nieve',
  BLOWING_SNOW: 'Ventisca de nieve',
  RAIN_AND_SNOW: 'Aguanieve',
  HAIL: 'Granizo',
  HAIL_SHOWERS: 'Granizada',
  THUNDERSTORM: 'Tormenta eléctrica',
  THUNDERSHOWER: 'Tormenta con lluvia',
  LIGHT_THUNDERSTORM_RAIN: 'Tormenta eléctrica ligera',
  SCATTERED_THUNDERSTORMS: 'Tormentas aisladas',
  HEAVY_THUNDERSTORM: 'Tormenta eléctrica intensa',
  FOG: 'Niebla',
  MIST: 'Neblina',
  HAZE: 'Bruma',
};

export class WeatherServiceError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 400, code?: string) {
    super(message);
    this.name = 'WeatherServiceError';
    this.status = status;
    this.code = code;
  }
}

export interface GeocodedLocation {
  label: string;
  formattedAddress: string;
  lat: number;
  lng: number;
}

const geocodeCache = new Map<string, { value: GeocodedLocation; expiresAt: number }>();
const weatherCache = new Map<string, { value: WeatherTodayInfo; expiresAt: number }>();

const GEOCODE_TTL_MS = 6 * 60 * 60 * 1000;
const WEATHER_TTL_MS = 20 * 60 * 1000;

function pruneCache<T>(cache: Map<string, { value: T; expiresAt: number }>, maxEntries = 200) {
  const now = Date.now();
  for (const [k, entry] of cache.entries()) {
    if (entry.expiresAt <= now) cache.delete(k);
  }
  while (cache.size >= maxEntries) {
    const firstKey = cache.keys().next().value;
    if (!firstKey) break;
    cache.delete(firstKey);
  }
}

function getGoogleMapsApiKey(): string {
  return String(
    process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || ''
  ).trim();
}

function isQuotaError(status: number, payload: unknown): boolean {
  if (status === 429) return true;
  if (!payload || typeof payload !== 'object') return false;
  const obj = payload as Record<string, unknown>;
  const errObj = (obj.error && typeof obj.error === 'object' ? obj.error : obj) as Record<
    string,
    unknown
  >;
  const errStatus = String(errObj.status || obj.status || '').toUpperCase();
  const msg = String(errObj.message || obj.error_message || '').toLowerCase();
  return (
    errStatus === 'RESOURCE_EXHAUSTED' ||
    errStatus === 'OVER_QUERY_LIMIT' ||
    msg.includes('quota') ||
    msg.includes('rate limit')
  );
}

function buildCompactLocationLabel(result: {
  formattedAddress?: string;
  postalAddress?: { locality?: string; administrativeArea?: string; regionCode?: string };
  addressComponents?: Array<{
    longText?: string;
    shortText?: string;
    long_name?: string;
    short_name?: string;
    types?: string[];
  }>;
}): string {
  const pa = result.postalAddress;
  if (pa?.locality) {
    return [pa.locality, pa.regionCode].filter(Boolean).join(', ');
  }
  if (Array.isArray(result.addressComponents) && result.addressComponents.length > 0) {
    const findComp = (t: string) =>
      result.addressComponents!.find((c) => Array.isArray(c.types) && c.types.includes(t));
    const locality =
      findComp('locality') || findComp('administrative_area_level_2') || findComp('administrative_area_level_1');
    const country = findComp('country');
    const cityName = locality?.longText || locality?.long_name || '';
    const countryName = country?.shortText || country?.short_name || country?.longText || country?.long_name || '';
    if (cityName) {
      return [cityName, countryName].filter(Boolean).join(', ');
    }
  }
  const formatted = String(result.formattedAddress || '').trim();
  if (!formatted) return 'Ubicación configurada';
  const parts = formatted
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]}, ${parts[parts.length - 1]}`;
  }
  return parts[0] || formatted;
}

export async function geocodeAddressServer(rawAddress: string): Promise<GeocodedLocation> {
  const clean = String(rawAddress || '').trim().replace(/\s+/g, ' ');
  if (clean.length < 2 || clean.length > 160) {
    throw new WeatherServiceError('Ingresa una ciudad o dirección válida (ej. Santiago, Chile).', 400);
  }

  const cacheKey = clean.toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    throw new WeatherServiceError(
      'Falta configurar la clave de Google Maps Platform en el servidor.',
      503
    );
  }

  // Primary: Geocoding API v4
  const v4Url = `https://geocode.googleapis.com/v4/geocode/address/${encodeURIComponent(
    clean
  )}?languageCode=es`;
  const v4Resp = await fetch(v4Url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'results.placeId,results.location,results.formattedAddress,results.postalAddress',
      'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
    },
  });

  const v4Json = (await v4Resp.json().catch(() => ({}))) as {
    results?: Array<{
      location?: { latitude?: number; longitude?: number };
      formattedAddress?: string;
      postalAddress?: { locality?: string; administrativeArea?: string; regionCode?: string };
    }>;
    error?: unknown;
  };

  if (isQuotaError(v4Resp.status, v4Json)) {
    throw new WeatherServiceError(
      'Cuota de Google Maps Platform alcanzada temporalmente.',
      429,
      'GMP_QUOTA_EXCEEDED'
    );
  }

  if (v4Resp.ok && Array.isArray(v4Json.results) && v4Json.results.length > 0) {
    const first = v4Json.results[0];
    const lat = Number(first.location?.latitude);
    const lng = Number(first.location?.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const value: GeocodedLocation = {
        label: buildCompactLocationLabel(first),
        formattedAddress: String(first.formattedAddress || clean),
        lat,
        lng,
      };
      pruneCache(geocodeCache);
      geocodeCache.set(cacheKey, { value, expiresAt: Date.now() + GEOCODE_TTL_MS });
      return value;
    }
  }

  // Fallback to standard Geocoding REST API if v4 returns 403/404 or empty
  if (!v4Resp.ok && v4Resp.status !== 400) {
    const legacyUrl = new URL('https://maps.googleapis.com/maps/api/geocode/json');
    legacyUrl.searchParams.set('address', clean);
    legacyUrl.searchParams.set('language', 'es');
    legacyUrl.searchParams.set('key', apiKey);
    const legacyResp = await fetch(legacyUrl.toString(), {
      method: 'GET',
      headers: { 'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID },
    });
    const legacyJson = (await legacyResp.json().catch(() => ({}))) as {
      status?: string;
      results?: Array<{
        formatted_address?: string;
        geometry?: { location?: { lat?: number; lng?: number } };
        address_components?: Array<{ long_name?: string; short_name?: string; types?: string[] }>;
      }>;
    };
    if (isQuotaError(legacyResp.status, legacyJson)) {
      throw new WeatherServiceError(
        'Cuota de Google Maps Platform alcanzada temporalmente.',
        429,
        'GMP_QUOTA_EXCEEDED'
      );
    }
    const first = legacyJson.results?.[0];
    const lat = Number(first?.geometry?.location?.lat);
    const lng = Number(first?.geometry?.location?.lng);
    if (legacyResp.ok && first && Number.isFinite(lat) && Number.isFinite(lng)) {
      const value: GeocodedLocation = {
        label: buildCompactLocationLabel({
          formattedAddress: first.formatted_address,
          addressComponents: first.address_components,
        }),
        formattedAddress: String(first.formatted_address || clean),
        lat,
        lng,
      };
      pruneCache(geocodeCache);
      geocodeCache.set(cacheKey, { value, expiresAt: Date.now() + GEOCODE_TTL_MS });
      return value;
    }
  }

  throw new WeatherServiceError(
    `No se encontró la ubicación "${clean}". Intenta indicar ciudad y país (ej. Santiago, Chile).`,
    404
  );
}

export async function reverseGeocodeCoordsServer(
  lat: number,
  lng: number
): Promise<GeocodedLocation> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new WeatherServiceError('Coordenadas geográficas inválidas.', 400);
  }

  const cacheKey = `rev:${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    throw new WeatherServiceError(
      'Falta configurar la clave de Google Maps Platform en el servidor.',
      503
    );
  }

  const url = new URL('https://geocode.googleapis.com/v4/geocode/location');
  url.searchParams.set('location.latitude', String(lat));
  url.searchParams.set('location.longitude', String(lng));
  url.searchParams.set('languageCode', 'es');

  const resp = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'results.placeId,results.formattedAddress,results.addressComponents,results.postalAddress',
      'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
    },
  });

  const json = (await resp.json().catch(() => ({}))) as {
    results?: Array<{
      formattedAddress?: string;
      postalAddress?: { locality?: string; administrativeArea?: string; regionCode?: string };
      addressComponents?: Array<{ longText?: string; shortText?: string; types?: string[] }>;
    }>;
  };

  if (isQuotaError(resp.status, json)) {
    throw new WeatherServiceError(
      'Cuota de Google Maps Platform alcanzada temporalmente.',
      429,
      'GMP_QUOTA_EXCEEDED'
    );
  }

  if (resp.ok && Array.isArray(json.results) && json.results.length > 0) {
    const first = json.results[0];
    const value: GeocodedLocation = {
      label: buildCompactLocationLabel(first),
      formattedAddress: String(first.formattedAddress || `${lat.toFixed(2)}, ${lng.toFixed(2)}`),
      lat,
      lng,
    };
    pruneCache(geocodeCache);
    geocodeCache.set(cacheKey, { value, expiresAt: Date.now() + GEOCODE_TTL_MS });
    return value;
  }

  if (!resp.ok && resp.status !== 400) {
    const legacyUrl = new URL('https://maps.googleapis.com/maps/api/geocode/json');
    legacyUrl.searchParams.set('latlng', `${lat},${lng}`);
    legacyUrl.searchParams.set('language', 'es');
    legacyUrl.searchParams.set('key', apiKey);
    const legacyResp = await fetch(legacyUrl.toString(), {
      method: 'GET',
      headers: { 'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID },
    });
    const legacyJson = (await legacyResp.json().catch(() => ({}))) as {
      results?: Array<{
        formatted_address?: string;
        address_components?: Array<{ long_name?: string; short_name?: string; types?: string[] }>;
      }>;
    };
    if (isQuotaError(legacyResp.status, legacyJson)) {
      throw new WeatherServiceError(
        'Cuota de Google Maps Platform alcanzada temporalmente.',
        429,
        'GMP_QUOTA_EXCEEDED'
      );
    }
    const first = legacyJson.results?.[0];
    if (legacyResp.ok && first) {
      const value: GeocodedLocation = {
        label: buildCompactLocationLabel({
          formattedAddress: first.formatted_address,
          addressComponents: first.address_components,
        }),
        formattedAddress: String(first.formatted_address || `${lat.toFixed(2)}, ${lng.toFixed(2)}`),
        lat,
        lng,
      };
      pruneCache(geocodeCache);
      geocodeCache.set(cacheKey, { value, expiresAt: Date.now() + GEOCODE_TTL_MS });
      return value;
    }
  }

  return {
    label: `${lat.toFixed(2)}, ${lng.toFixed(2)}`,
    formattedAddress: `${lat.toFixed(2)}, ${lng.toFixed(2)}`,
    lat,
    lng,
  };
}

function translateWeatherType(type?: string, fallbackText?: string): string {
  const key = String(type || '').trim().toUpperCase();
  if (key && WEATHER_TYPE_ES[key]) return WEATHER_TYPE_ES[key];
  return String(fallbackText || 'Pronóstico del día').trim();
}

export async function fetchTodayWeatherServer(params: {
  lat?: number | null;
  lng?: number | null;
  ubicacion?: string;
}): Promise<WeatherTodayInfo> {
  let lat = typeof params.lat === 'number' && Number.isFinite(params.lat) ? params.lat : NaN;
  let lng = typeof params.lng === 'number' && Number.isFinite(params.lng) ? params.lng : NaN;
  let locationLabel = String(params.ubicacion || '').trim();

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    if (!locationLabel) {
      throw new WeatherServiceError('Configura tu ubicación geográfica para consultar el clima.', 400);
    }
    const geo = await geocodeAddressServer(locationLabel);
    lat = geo.lat;
    lng = geo.lng;
    locationLabel = geo.label || locationLabel;
  }

  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new WeatherServiceError('Coordenadas geográficas fuera de rango.', 400);
  }

  if (!locationLabel) {
    try {
      const rev = await reverseGeocodeCoordsServer(lat, lng);
      locationLabel = rev.label;
    } catch {
      locationLabel = `${lat.toFixed(2)}, ${lng.toFixed(2)}`;
    }
  }

  const roundedLat = lat.toFixed(2);
  const roundedLng = lng.toFixed(2);
  const cacheKey = `v2:${roundedLat},${roundedLng}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.value, locationLabel };
  }

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    throw new WeatherServiceError(
      'Falta configurar la clave de Google Maps Platform en el servidor.',
      503
    );
  }

  const dailyUrl = new URL('https://weather.googleapis.com/v1/forecast/days:lookup');
  dailyUrl.searchParams.set('key', apiKey);
  dailyUrl.searchParams.set('location.latitude', String(lat));
  dailyUrl.searchParams.set('location.longitude', String(lng));
  dailyUrl.searchParams.set('days', '5');
  dailyUrl.searchParams.set('pageSize', '5');

  const currentUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
  currentUrl.searchParams.set('key', apiKey);
  currentUrl.searchParams.set('location.latitude', String(lat));
  currentUrl.searchParams.set('location.longitude', String(lng));
  currentUrl.searchParams.set('unitsSystem', 'METRIC');

  const [dailySettled, currentSettled] = await Promise.allSettled([
    fetch(dailyUrl.toString(), {
      method: 'GET',
      headers: { 'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID },
    }),
    fetch(currentUrl.toString(), {
      method: 'GET',
      headers: { 'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID },
    }),
  ]);

  if (dailySettled.status !== 'fulfilled') {
    throw new WeatherServiceError('No se pudo conectar con Google Weather API.', 502);
  }

  interface RawDaySegmentForecast {
    weatherCondition?: {
      type?: string;
      iconBaseUri?: string;
      description?: { text?: string };
    };
    relativeHumidity?: number;
    uvIndex?: number;
    precipitation?: {
      probability?: { percent?: number; type?: string };
    };
    wind?: {
      direction?: { degrees?: number; cardinal?: string };
      speed?: { value?: number; unit?: string };
    };
  }

  const dailyResp = dailySettled.value;
  const dailyJson = (await dailyResp.json().catch(() => ({}))) as {
    forecastDays?: Array<{
      displayDate?: { year?: number; month?: number; day?: number };
      maxTemperature?: { degrees?: number };
      minTemperature?: { degrees?: number };
      daytimeForecast?: RawDaySegmentForecast;
      nighttimeForecast?: RawDaySegmentForecast;
    }>;
    error?: { message?: string; status?: string };
  };

  if (isQuotaError(dailyResp.status, dailyJson)) {
    throw new WeatherServiceError(
      'Cuota de Google Maps Platform alcanzada temporalmente.',
      429,
      'GMP_QUOTA_EXCEEDED'
    );
  }

  if (!dailyResp.ok || !Array.isArray(dailyJson.forecastDays) || dailyJson.forecastDays.length === 0) {
    throw new WeatherServiceError(
      dailyJson.error?.message || 'No hay pronóstico disponible para esta ubicación.',
      dailyResp.status >= 400 && dailyResp.status < 500 ? dailyResp.status : 502
    );
  }

  let currentTempC: number | undefined;
  let feelsLikeC: number | undefined;
  let humidityPct: number | undefined;
  let precipitationChancePct: number | undefined;
  let windSpeedKmh: number | undefined;
  let windDirectionCardinal: string | undefined;
  let uvIndex: number | undefined;
  let currentCondition:
    | { type?: string; iconBaseUri?: string; description?: { text?: string } }
    | undefined;
  let isDaytime: boolean | undefined;

  if (currentSettled.status === 'fulfilled') {
    const cResp = currentSettled.value;
    const cJson = (await cResp.json().catch(() => ({}))) as {
      isDaytime?: boolean;
      temperature?: { degrees?: number };
      feelsLikeTemperature?: { degrees?: number };
      relativeHumidity?: number;
      uvIndex?: number;
      precipitation?: {
        probability?: { percent?: number };
      };
      wind?: {
        direction?: { cardinal?: string };
        speed?: { value?: number };
      };
      weatherCondition?: { type?: string; iconBaseUri?: string; description?: { text?: string } };
    };
    if (isQuotaError(cResp.status, cJson)) {
      throw new WeatherServiceError(
        'Cuota de Google Maps Platform alcanzada temporalmente.',
        429,
        'GMP_QUOTA_EXCEEDED'
      );
    }
    if (cResp.ok) {
      if (typeof cJson.temperature?.degrees === 'number') {
        currentTempC = Math.round(cJson.temperature.degrees);
      }
      if (typeof cJson.feelsLikeTemperature?.degrees === 'number') {
        feelsLikeC = Math.round(cJson.feelsLikeTemperature.degrees);
      }
      if (typeof cJson.relativeHumidity === 'number') {
        humidityPct = Math.round(cJson.relativeHumidity);
      }
      if (typeof cJson.precipitation?.probability?.percent === 'number') {
        precipitationChancePct = Math.round(cJson.precipitation.probability.percent);
      }
      if (typeof cJson.wind?.speed?.value === 'number') {
        windSpeedKmh = Math.round(cJson.wind.speed.value);
      }
      if (cJson.wind?.direction?.cardinal) {
        windDirectionCardinal = formatWindCardinal(cJson.wind.direction.cardinal);
      }
      if (typeof cJson.uvIndex === 'number') {
        uvIndex = Math.round(cJson.uvIndex);
      }
      if (typeof cJson.isDaytime === 'boolean') {
        isDaytime = cJson.isDaytime;
      }
      if (cJson.weatherCondition) {
        currentCondition = cJson.weatherCondition;
      }
    }
  }

  const forecastDays: WeatherForecastDay[] = dailyJson.forecastDays.slice(0, 5).map((dayItem, idx) => {
    const { dateIso, dayLabel } = formatForecastDayInfo(dayItem.displayDate, idx);
    const primarySeg =
      idx === 0 && isDaytime === false
        ? dayItem.nighttimeForecast || dayItem.daytimeForecast
        : dayItem.daytimeForecast || dayItem.nighttimeForecast;
    const altSeg =
      primarySeg === dayItem.daytimeForecast
        ? dayItem.nighttimeForecast
        : dayItem.daytimeForecast;

    const cond = primarySeg?.weatherCondition || altSeg?.weatherCondition;
    const dayRain = primarySeg?.precipitation?.probability?.percent;
    const nightRain = altSeg?.precipitation?.probability?.percent;
    const bestRain =
      typeof dayRain === 'number' || typeof nightRain === 'number'
        ? Math.max(Number(dayRain ?? 0), Number(nightRain ?? 0))
        : undefined;

    const hum = primarySeg?.relativeHumidity ?? altSeg?.relativeHumidity;
    const windVal = primarySeg?.wind?.speed?.value ?? altSeg?.wind?.speed?.value;
    const windDir = primarySeg?.wind?.direction?.cardinal ?? altSeg?.wind?.direction?.cardinal;

    return {
      dateIso,
      dayLabel,
      conditionType: String(cond?.type || 'CLEAR'),
      description: translateWeatherType(cond?.type, cond?.description?.text),
      maxTempC: Math.round(Number(dayItem.maxTemperature?.degrees ?? currentTempC ?? 0)),
      minTempC: Math.round(Number(dayItem.minTemperature?.degrees ?? currentTempC ?? 0)),
      ...(bestRain !== undefined ? { precipitationChancePct: Math.round(bestRain) } : {}),
      ...(typeof hum === 'number' ? { humidityPct: Math.round(hum) } : {}),
      ...(typeof windVal === 'number' ? { windSpeedKmh: Math.round(windVal) } : {}),
      ...(windDir ? { windDirectionCardinal: formatWindCardinal(windDir) } : {}),
    };
  });

  const today = dailyJson.forecastDays[0];
  const todaySegment =
    isDaytime === false
      ? today.nighttimeForecast || today.daytimeForecast
      : today.daytimeForecast || today.nighttimeForecast;
  const activeCond = currentCondition || todaySegment?.weatherCondition;

  const maxTempC = Math.round(Number(today.maxTemperature?.degrees ?? currentTempC ?? 0));
  const minTempC = Math.round(Number(today.minTemperature?.degrees ?? currentTempC ?? 0));

  const resolvedHumidity =
    humidityPct ??
    (typeof todaySegment?.relativeHumidity === 'number'
      ? Math.round(todaySegment.relativeHumidity)
      : undefined);
  const resolvedRainChance =
    precipitationChancePct ?? forecastDays[0]?.precipitationChancePct;
  const resolvedWindSpeed =
    windSpeedKmh ??
    (typeof todaySegment?.wind?.speed?.value === 'number'
      ? Math.round(todaySegment.wind.speed.value)
      : undefined);
  const resolvedWindCardinal =
    windDirectionCardinal ?? formatWindCardinal(todaySegment?.wind?.direction?.cardinal);
  const resolvedUv =
    uvIndex ??
    (typeof todaySegment?.uvIndex === 'number' ? Math.round(todaySegment.uvIndex) : undefined);

  const weatherInfo: WeatherTodayInfo = {
    locationLabel,
    lat,
    lng,
    conditionType: String(activeCond?.type || 'CLEAR'),
    description: translateWeatherType(activeCond?.type, activeCond?.description?.text),
    maxTempC,
    minTempC,
    ...(currentTempC !== undefined ? { currentTempC } : {}),
    ...(feelsLikeC !== undefined ? { feelsLikeC } : {}),
    ...(resolvedHumidity !== undefined ? { humidityPct: resolvedHumidity } : {}),
    ...(resolvedRainChance !== undefined ? { precipitationChancePct: resolvedRainChance } : {}),
    ...(resolvedWindSpeed !== undefined ? { windSpeedKmh: resolvedWindSpeed } : {}),
    ...(resolvedWindCardinal ? { windDirectionCardinal: resolvedWindCardinal } : {}),
    ...(resolvedUv !== undefined ? { uvIndex: resolvedUv } : {}),
    ...(isDaytime !== undefined ? { isDaytime } : {}),
    ...(activeCond?.iconBaseUri ? { iconBaseUri: activeCond.iconBaseUri } : {}),
    forecastDays,
    updatedAt: new Date().toISOString(),
  };

  pruneCache(weatherCache);
  weatherCache.set(cacheKey, { value: weatherInfo, expiresAt: Date.now() + WEATHER_TTL_MS });
  return weatherInfo;
}
