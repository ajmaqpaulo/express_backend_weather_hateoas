import { getCityById } from './citiesService.js';

/**
 * Produces a deterministic 3-day forecast for a city. There is no external
 * weather provider in this demo — the forecast is derived from the city id
 * with a stable seed so the response is reproducible.
 *
 * In a real product this is where you'd call OpenWeather / Open-Meteo and
 * apply caching with stale-while-revalidate.
 *
 * @param {number} cityId
 */
export async function getForecastForCity(cityId) {
  const city = await getCityById(cityId);

  const days = [];
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);

  const conditions = ['Clear', 'Partly Cloudy', 'Cloudy', 'Light Rain', 'Showers', 'Thunderstorm'];

  for (let d = 0; d < 3; d++) {
    const date = new Date(start.getTime() + d * 24 * 3600 * 1000);
    const seed = (city.id * 17 + d * 7) % 100;
    const high = 18 + (seed % 14);
    const low = high - 6 - ((seed / 4) | 0) % 4;
    days.push({
      date: date.toISOString().slice(0, 10),
      highC: high,
      lowC: low,
      condition: conditions[(city.id + d) % conditions.length],
      precipitationPct: (seed * 3) % 100,
    });
  }

  return {
    cityId: city.id,
    cityName: city.name,
    days,
  };
}
