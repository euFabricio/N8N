return workflow('morning-weather-report', 'Morning Weather Report Email')
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Every Morning at 7 AM',
        parameters: {
          rule: {
            interval: [
              {
                field: 'days',
                daysInterval: 1,
                triggerAtHour: 7,
                triggerAtMinute: 0
              }
            ]
          }
        },
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Fetch Weather Data',
        parameters: {
          authentication: 'none',
          method: 'GET',
          url: placeholder('OpenWeather API URL (e.g., https://api.openweathermap.org/data/2.5/weather?q=London&appid=YOUR_API_KEY&units=metric)'),
          sendQuery: false,
          sendHeaders: false,
          sendBody: false
        },
        position: [540, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Format Weather Email',
        parameters: {
          mode: 'runOnceForAllItems',
          language: 'javaScript',
          jsCode: `// Extract weather data from API response
const weatherData = $input.first();
const city = weatherData.name;
const temp = Math.round(weatherData.main.temp);
const feelsLike = Math.round(weatherData.main.feels_like);
const description = weatherData.weather[0].description;
const humidity = weatherData.main.humidity;
const windSpeed = weatherData.wind.speed;
const icon = weatherData.weather[0].icon;

// Get current date
const today = new Date();
const dateStr = today.toLocaleDateString('en-US', { 
  weekday: 'long', 
  year: 'numeric', 
  month: 'long', 
  day: 'numeric' 
});

// Create personalized greeting based on temperature
let greeting = '';
if (temp < 10) {
  greeting = '🧥 Bundle up! It\\'s quite chilly today.';
} else if (temp < 20) {
  greeting = '🧥 You might want a light jacket today.';
} else if (temp < 30) {
  greeting = '😊 Perfect weather for a great day!';
} else {
  greeting = '☀️ It\\'s going to be hot! Stay hydrated.';
}

// Create HTML email content
const htmlContent = \`
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center; }
    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
    .weather-main { font-size: 48px; font-weight: bold; margin: 20px 0; }
    .weather-desc { font-size: 24px; text-transform: capitalize; }
    .details { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-top: 20px; }
    .detail-item { background: white; padding: 15px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .detail-label { font-size: 12px; color: #666; text-transform: uppercase; }
    .detail-value { font-size: 20px; font-weight: bold; color: #667eea; }
    .greeting { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; border-radius: 4px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🌤️ Good Morning!</h1>
      <p>${dateStr}</p>
    </div>
    <div class="content">
      <h2>Weather in ${city}</h2>
      <div class="weather-main">${temp}°C</div>
      <div class="weather-desc">${description}</div>
      
      <div class="greeting">
        ${greeting}
      </div>
      
      <div class="details">
        <div class="detail-item">
          <div class="detail-label">Feels Like</div>
          <div class="detail-value">${feelsLike}°C</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Humidity</div>
          <div class="detail-value">${humidity}%</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Wind Speed</div>
          <div class="detail-value">${windSpeed} m/s</div>
        </div>
        <div class="detail-item">
          <div class="detail-label">Conditions</div>
          <div class="detail-value">${description}</div>
        </div>
      </div>
      
      <p style="margin-top: 30px; color: #666; font-size: 14px;">
        Have a wonderful day! 🌟
      </p>
    </div>
  </div>
</body>
</html>
\`;

// Create plain text version
const textContent = \`
Good Morning! ${dateStr}

Weather in ${city}
==================

Temperature: ${temp}°C (feels like ${feelsLike}°C)
Conditions: ${description}
Humidity: ${humidity}%
Wind Speed: ${windSpeed} m/s

${greeting}

Have a wonderful day!
\`;

return [{
  json: {
    subject: \`🌤️ Your Morning Weather Report - ${city} (${temp}°C)\`,
    htmlContent: htmlContent,
    textContent: textContent,
    city: city,
    temperature: temp
  }
}];`
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.emailSend',
      version: 2.1,
      config: {
        name: 'Send Weather Email',
        parameters: {
          resource: 'email',
          operation: 'send',
          fromEmail: placeholder('Your email address (e.g., weather@yourdomain.com)'),
          toEmail: placeholder('Recipient email address (e.g., you@example.com)'),
          subject: '={{ $json.subject }}',
          emailFormat: 'both',
          text: '={{ $json.textContent }}',
          html: '={{ $json.htmlContent }}'
        },
        credentials: {
          smtp: newCredential('SMTP Email Account')
        },
        position: [1140, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });