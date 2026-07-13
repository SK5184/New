import React, { useState, useEffect } from "react";

export default function WeatherWidget() {
  const [weatherData, setWeatherData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Both CRA and Vite env formats for compatibility, plus fallback since DevServer restart is often required for .env
    const API_KEY = process.env.REACT_APP_OPENWEATHER_API_KEY || "05ac566fe12e2c3fe04ce58c031083cc";
    // We will use Chennai / India as default for a laboratory/hospital context unless geo-located
    const CITY = "Chennai"; 

    if (!API_KEY || API_KEY === "YOUR_API_KEY") {
      setError("API key is missing or invalid.");
      setLoading(false);
      return;
    }

    const fetchWeather = async () => {
      try {
        const response = await fetch(
          `https://api.openweathermap.org/data/2.5/weather?q=${CITY}&appid=${API_KEY}&units=metric`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch weather data");
        }
        const data = await response.json();
        setWeatherData(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchWeather();
  }, []);

  if (loading) return <div>Loading weather...</div>;
  if (error) return <div style={{ color: "red", fontSize: 13, padding: 12, border: "1px solid red", borderRadius: 8 }}>Error: {error}</div>;

  return (
    <div style={{
      background: "#FAFAF8",
      border: "0.5px solid #E0DDD6",
      borderRadius: "12px",
      padding: "20px",
      display: "inline-block",
      fontFamily: "'Inter', sans-serif",
      color: "#2C2C2A"
    }}>
      <h3 style={{ margin: "0 0 10px 0", fontSize: "16px" }}>Current Weather in {weatherData.name}</h3>
      <div style={{ display: "flex", alignItems: "center", gap: "15px" }}>
        <img 
          src={`http://openweathermap.org/img/wn/${weatherData.weather[0].icon}@2x.png`} 
          alt={weatherData.weather[0].description}
          style={{ width: "60px", height: "60px", background: "#E1F5EE", borderRadius: "50%" }}
        />
        <div>
          <div style={{ fontSize: "28px", fontWeight: "bold", color: "#0F6E56" }}>{Math.round(weatherData.main.temp)}°C</div>
          <div style={{ textTransform: "capitalize", color: "#5F5E5A", fontSize: "13px" }}>{weatherData.weather[0].description}</div>
        </div>
      </div>
      <div style={{ marginTop: "16px", fontSize: "12px", display: "flex", gap: "20px", color: "#888780", borderTop: "0.5px solid #E0DDD6", paddingTop: "12px" }}>
        <span>💧 Humidity: {weatherData.main.humidity}%</span>
        <span>🌬️ Wind: {weatherData.wind.speed} m/s</span>
      </div>
    </div>
  );
}
