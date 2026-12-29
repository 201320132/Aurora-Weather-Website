// telegram-weather.js

const { Telegraf } = require("telegraf");

const BOT_TOKEN = process.env.BOT_TOKEN;
const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY;
const DASHBOARD_URL = process.env.DASHBOARD_URL;

if (!BOT_TOKEN) {
  throw new Error("متغیر BOT_TOKEN تنظیم نشده است.");
}

if (!OPENWEATHER_API_KEY) {
  throw new Error("متغیر OPENWEATHER_API_KEY تنظیم نشده است.");
}

if (!DASHBOARD_URL) {
  throw new Error("متغیر DASHBOARD_URL تنظیم نشده است.");
}

const bot = new Telegraf(BOT_TOKEN);

const OPENWEATHER_URL =
  "https://api.openweathermap.org/data/2.5";

async function getWeatherData(url) {
  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "OpenWeather request failed");
  }

  return data;
}

function getAirQualityName(aqi) {
  const names = {
    1: "خوب",
    2: "قابل قبول",
    3: "متوسط",
    4: "ناسالم",
    5: "بسیار ناسالم"
  };

  return names[aqi] || "نامشخص";
}

bot.start(async ctx => {
  await ctx.reply(
    "به ربات Aurora Weather خوش آمدید.\n\n" +
    "برای دریافت آب‌وهوا نام شهر را وارد کنید:\n" +
    "/weather Tehran"
  );
});

bot.command("weather", async ctx => {
  const city = ctx.message.text
    .replace(/^\/weather(@\w+)?\s*/i, "")
    .trim();

  if (!city) {
    return ctx.reply(
      "لطفاً نام شهر را وارد کنید.\n\nمثال:\n/weather Tehran"
    );
  }

  const loadingMessage = await ctx.reply(
    "در حال دریافت اطلاعات آب‌وهوا..."
  );

  try {
    const currentUrl =
      `${OPENWEATHER_URL}/weather` +
      `?q=${encodeURIComponent(city)}` +
      `&appid=${OPENWEATHER_API_KEY}` +
      `&units=metric&lang=fa`;

    const current = await getWeatherData(currentUrl);

    const lat = current.coord.lat;
    const lon = current.coord.lon;

    const commonParams =
      `lat=${encodeURIComponent(lat)}` +
      `&lon=${encodeURIComponent(lon)}` +
      `&appid=${OPENWEATHER_API_KEY}` +
      `&units=metric&lang=fa`;

    const forecastUrl =
      `${OPENWEATHER_URL}/forecast?${commonParams}`;

    const airUrl =
      `${OPENWEATHER_URL}/air_pollution?${commonParams}`;

    const [forecast, air] = await Promise.all([
      getWeatherData(forecastUrl),
      getWeatherData(airUrl).catch(() => null)
    ]);

    // هشت بازه سه‌ساعته ابتدایی برای برآورد بازه نزدیک پیش‌رو
    const upcoming = forecast.list.slice(0, 8);

    const temperatures = upcoming.map(
      item => item.main.temp
    );

    const maxTemp = temperatures.length
      ? Math.round(Math.max(...temperatures))
      : "—";

    const minTemp = temperatures.length
      ? Math.round(Math.min(...temperatures))
      : "—";

    const aqi = air?.list?.[0]?.main?.aqi;

    const airText = aqi
      ? `\nکیفیت هوا: ${getAirQualityName(aqi)} (${aqi}/5)`
      : "\nکیفیت هوا: در دسترس نیست";

    const message =
      `آب‌وهوای ${current.name}` +
      `${current.sys?.country ? `، ${current.sys.country}` : ""}\n\n` +

      `دما: ${Math.round(current.main.temp)}°C\n` +
      `وضعیت: ${current.weather[0].description}\n` +
      `دمای احساسی: ${Math.round(current.main.feels_like)}°C\n` +
      `بیشینه بازه‌های پیش‌رو: ${maxTemp}°C\n` +
      `کمینه بازه‌های پیش‌رو: ${minTemp}°C\n` +
      `رطوبت: ${current.main.humidity}%\n` +
      `سرعت باد: ${current.wind.speed} m/s` +
      airText;

    const dashboardLink =
      `${DASHBOARD_URL.replace(/\/+$/, "")}/?city=` +
      encodeURIComponent(current.name);

    await ctx.telegram.editMessageText(
      ctx.chat.id,
      loadingMessage.message_id,
      undefined,
      message,
      {
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "پیش‌بینی‌های امروز و روزهای آینده",
                url: dashboardLink
              }
            ]
          ]
        }
      }
    );

  } catch (error) {
    console.error("Weather command failed:", error.message);

    await ctx.telegram.editMessageText(
      ctx.chat.id,
      loadingMessage.message_id,
      undefined,
      "دریافت اطلاعات آب‌وهوا ناموفق بود. نام شهر را بررسی کن و دوباره تلاش کن."
    );
  }
});

bot.launch();

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
