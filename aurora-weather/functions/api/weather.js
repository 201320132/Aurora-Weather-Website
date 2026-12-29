const BASE_URL = "https://api.openweathermap.org/data/2.5";

function sendJson(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=120, s-maxage=120",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export async function onRequestGet({ request, env }) {
  try {
    const apiKey = env.OPENWEATHER_API_KEY;

    if (!apiKey) {
      return sendJson(
        { error: "کلید OpenWeather در تنظیمات سرور تنظیم نشده است." },
        500
      );
    }

    const url = new URL(request.url);

    const city = (url.searchParams.get("city") || "").trim();
    const latValue = url.searchParams.get("lat");
    const lonValue = url.searchParams.get("lon");

    let locationParams;

    // دریافت اطلاعات با نام شهر
    if (city) {
      if (city.length > 80) {
        return sendJson({ error: "نام شهر معتبر نیست." }, 400);
      }

      locationParams = new URLSearchParams({ q: city });

    // دریافت اطلاعات با مختصات جغرافیایی
    } else if (latValue !== null && lonValue !== null) {
      const lat = Number(latValue);
      const lon = Number(lonValue);

      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
      ) {
        return sendJson({ error: "مختصات جغرافیایی نامعتبر است." }, 400);
      }

      locationParams = new URLSearchParams({
        lat: String(lat),
        lon: String(lon)
      });

    } else {
      return sendJson(
        { error: "نام شهر یا مختصات جغرافیایی لازم است." },
        400
      );
    }

    const commonParams = new URLSearchParams(locationParams);

    commonParams.set("appid", apiKey);
    commonParams.set("units", "metric");
    commonParams.set("lang", "fa");

    // آب‌وهوای فعلی
    const currentResponse = await fetch(
      `${BASE_URL}/weather?${commonParams}`
    );

    const current = await currentResponse.json();

    if (!currentResponse.ok) {
      return sendJson(
        { error: current.message || "شهر پیدا نشد یا دریافت اطلاعات ناموفق بود." },
        currentResponse.status === 404 ? 404 : 502
      );
    }

    const coordinates = new URLSearchParams({
      lat: String(current.coord.lat),
      lon: String(current.coord.lon),
      appid: apiKey,
      units: "metric",
      lang: "fa"
    });

    // پیش‌بینی و آلودگی هوا
    const [forecastResponse, airResponse] = await Promise.all([
      fetch(`${BASE_URL}/forecast?${coordinates}`),
      fetch(`${BASE_URL}/air_pollution?${coordinates}`)
    ]);

    const forecast = await forecastResponse.json();

    if (!forecastResponse.ok) {
      return sendJson(
        { error: forecast.message || "دریافت پیش‌بینی ناموفق بود." },
        502
      );
    }

    let air = null;

    if (airResponse.ok) {
      air = await airResponse.json();
    }

    return sendJson({
      current,
      forecast,
      air
    });

  } catch (error) {
    return sendJson(
      { error: "خطای داخلی در دریافت اطلاعات آب‌وهوا." },
      500
    );
  }
}
