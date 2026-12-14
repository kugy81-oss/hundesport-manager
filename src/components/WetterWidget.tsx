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
    <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200/80">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 ring-1 ring-sky-100">
            {weatherIcon(weather.currentCode, 'h-5 w-5')}
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
              <span>Platzwetter Lichtenfels</span>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                <Thermometer className="h-3 w-3 text-teal-700" />
                {weather.currentTemp} °C
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-0.5">
                <Wind className="h-3 w-3" /> {weather.currentWind} km/h
              </span>
              {glHeatWarning && (
                <span className="font-semibold text-amber-700">
                  ⚠️ Warm – Geländelauf / Wasser beachten!
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {weather.days.map((d) => (
            <div
              key={d.date}
              className="flex flex-col items-center rounded-xl bg-slate-50 px-2 py-1 text-[10px] ring-1 ring-slate-100"
            >
              <span className="font-bold text-slate-500">{fmtShortDay(d.date)}</span>
              {weatherIcon(d.code, 'my-0.5 h-3.5 w-3.5')}
              <span className="font-extrabold text-slate-800">{d.max}°</span>
              <span className="text-[9px] text-sky-600">{d.rainProb}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
