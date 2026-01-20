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
const temp = weatherData.main.temp;
const feelsLike = weatherData.main.feels_like;
const description = weatherData.weather[0].description;
const humidity = weatherData.main.humidity;
const windSpeed = weatherData.wind.speed;
const cityName = weatherData.name;

// Get current date
const today = new Date();
const dateStr = today.toLocaleDateString('en-US', { 
  weekday: 'long', 
  year: 'numeric', 
  month: 'long', 
  day: 'numeric' 
});

// Create personalized email content
const emailSubject = \`🌤️ Good Morning! Weather Report for \${cityName} - \${dateStr}\`;

const emailBody = \`
<html>
  <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
    <div style="max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f4f4f4;">
      <h1 style="color: #2c3e50; text-align: center;">☀️ Good Morning!</h1>
      <h2 style="color: #3498db; text-align: center;">Weather Report for \${cityName}</h2>
      <p style="text-align: center; color: #7f8c8d;">\${dateStr}</p>
      
      <div style="background-color: white; padding: 20px; border-radius: 10px; margin-top: 20px;">
        <h3 style="color: #2c3e50; border-bottom: 2px solid #3498db; padding-bottom: 10px;">Current Conditions</h3>
        
        <div style="margin: 15px 0;">
          <p style="font-size: 18px; margin: 10px 0;">
            <strong>🌡️ Temperature:</strong> \${temp.toFixed(1)}°C
          </p>
          <p style="font-size: 16px; margin: 10px 0; color: #7f8c8d;">
            Feels like: \${feelsLike.toFixed(1)}°C
          </p>
        </div>
        
        <div style="margin: 15px 0;">
          <p style="font-size: 18px; margin: 10px 0;">
            <strong>☁️ Conditions:</strong> \${description.charAt(0).toUpperCase() + description.slice(1)}
          </p>
        </div>
        
        <div style="margin: 15px 0;">
          <p style="font-size: 16px; margin: 10px 0;">
            <strong>💧 Humidity:</strong> \${humidity}%
          </p>
        </div>
        
        <div style="margin: 15px 0;">
          <p style="font-size: 16px; margin: 10px 0;">
            <strong>💨 Wind Speed:</strong> \${windSpeed} m/s
          </p>
        </div>
      </div>
      
      <div style="margin-top: 20px; padding: 15px; background-color: #ecf0f1; border-radius: 5px;">
        <p style="margin: 0; font-style: italic; color: #7f8c8d; text-align: center;">
          Have a wonderful day! 🌟
        </p>
      </div>
    </div>
  </body>
</html>
\`;

// Return formatted data for email node
return [{
  json: {
    subject: emailSubject,
    body: emailBody,
    cityName: cityName,
    temperature: temp,
    description: description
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
          fromEmail: placeholder('Your email address (e.g., weather@example.com)'),
          toEmail: placeholder('Recipient email address (e.g., user@example.com)'),
          subject: '={{ $json.subject }}',
          emailFormat: 'html',
          html: '={{ $json.body }}'
        },
        credentials: {
          smtp: newCredential('SMTP Email Account')
        },
        position: [1140, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York'
  });