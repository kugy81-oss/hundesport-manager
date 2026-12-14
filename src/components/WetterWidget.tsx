import { useEffect, useState } from 'react';
import { Cloud, CloudRain, Sun, Thermometer, Wind } from 'lucide-react';

interface DayForecast {
  date: string;
  max: number;
  min: number;
  rainProb: number;
  code: number;
}

interface WeatherData {
  currentTemp: number;
  currentWind: number;
  currentCode: number;
  days: DayForecast[];
}

const CACHE_KEY = 'hm_weather_lif_v1';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 Minuten

function weatherIcon(code: number, cls = 'h-4 w-4') {
  if (code >= 51) return <CloudRain className={`${cls} text-sky-600`} />;
  if (code >= 2) return <Cloud className={`${cls} text-slate-500`} />;
  return <Sun className={`${cls} text-amber-500`} />;
}

function fmtShortDay(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()];
}

export function WetterWidget() {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as { ts: number; data: WeatherData };
        if (Date.now() - parsed.ts < CACHE_TTL_MS && parsed.data) {
          setWeather(parsed.data);
          return;
        }
      }
    } catch {
      // ignore cache errors
    }

    // Open-Meteo (kostenlos, ohne API-Key) für Lichtenfels (50.1469, 11.0669)
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=50.1469&longitude=11.0669&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Europe%2FBerlin&forecast_days=3';

    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled || !json?.current || !json?.daily) return;
        const data: WeatherData = {
          currentTemp: Math.round(json.current.temperature_2m),
          currentWind: Math.round(json.current.wind_speed_10m),
          currentCode: json.current.weather_code,
          days: (json.daily.time || []).slice(0, 3).map((date: string, i: number) => ({
            date,
            max: Math.round(json.daily.temperature_2m_max[i]),
            min: Math.round(json.daily.temperature_2m_min[i]),
            rainProb: Math.round(json.daily.precipitation_probability_max[i] ?? 0),
            code: json.daily.weather_code[i],
          })),
        };
        setWeather(data);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
        } catch {
          // ignore
        }
      })
      .catch(() => {
        // Offline – Widget einfach ausblenden
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!weather) return null;

  const glHeatWarning = weather.currentTemp >= 22 || (weather.days[0]?.max ?? 0) >= 24;

  return (
    <button
      type="button"
      onClick={() => setExpanded((v) => !v)}
      className="w-full rounded-2xl bg-white px-3.5 py-2.5 text-left shadow-sm ring-1 ring-slate-200/80 transition hover:bg-slate-50/70"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
          {weatherIcon(weather.currentCode, 'h-4 w-4')}
          <span>Lichtenfels</span>
          <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
            <Thermometer className="h-3 w-3 text-teal-700" />
            {weather.currentTemp} °C
          </span>
          <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-500">
            <Wind className="h-3 w-3" /> {weather.currentWind} km/h
          </span>
          {glHeatWarning && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              ⚠️ Warm
            </span>
          )}
        </div>
        <span className="text-[11px] font-semibold text-slate-400">
          {expanded ? '▲' : '3 Tage ▾'}
        </span>
      </div>

      {expanded && (
        <div className="mt-2.5 grid grid-cols-3 gap-1.5 border-t border-slate-100 pt-2.5">
          {weather.days.map((d) => (
            <div
              key={d.date}
              className="flex items-center justify-between rounded-xl bg-slate-50 px-2.5 py-1.5 text-[11px] ring-1 ring-slate-100"
            >
              <span className="font-bold text-slate-600">{fmtShortDay(d.date)}</span>
              {weatherIcon(d.code, 'h-3.5 w-3.5')}
              <span className="font-extrabold text-slate-800">{d.max}°</span>
              <span className="text-[10px] text-sky-600">{d.rainProb}%</span>
            </div>
          ))}
        </div>
      )}
    </button>
  );
}
