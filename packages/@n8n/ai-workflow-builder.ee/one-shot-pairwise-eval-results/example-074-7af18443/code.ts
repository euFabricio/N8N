return workflow('weather-email-automation', 'Daily Weather Email Report')
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Every Morning at 5 AM',
        parameters: {
          rule: {
            interval: [{
              field: 'days',
              daysInterval: 1,
              triggerAtHour: 5,
              triggerAtMinute: 0
            }]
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
        name: 'Fetch Weather from OpenWeather',
        parameters: {
          authentication: 'none',
          method: 'GET',
          url: placeholder('OpenWeather API URL - e.g., https://api.openweathermap.org/data/2.5/weather?q=YourCity&appid=YOUR_API_KEY&units=metric'),
          sendQuery: false,
          sendHeaders: false,
          sendBody: false
        },
        position: [540, 300],
        notes: 'Get your free API key from https://openweathermap.org/api\n\nExample URL format:\nhttps://api.openweathermap.org/data/2.5/weather?q=London&appid=YOUR_API_KEY&units=metric'
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.chainLlm',
      version: 1.9,
      config: {
        name: 'Generate Fun Weather Report',
        parameters: {
          promptType: 'define',
          text: `You are a cheerful weather reporter with a fun personality. Based on the weather data below, write a short, engaging email body that helps someone decide what to wear and plan their day.

Weather Data:
- Location: {{ $json.name }}, {{ $json.sys.country }}
- Temperature: {{ $json.main.temp }}°C (Feels like: {{ $json.main.feels_like }}°C)
- Conditions: {{ $json.weather[0].main }} - {{ $json.weather[0].description }}
- Humidity: {{ $json.main.humidity }}%
- Wind Speed: {{ $json.wind.speed }} m/s
- Sunrise: {{ new Date($json.sys.sunrise * 1000).toLocaleTimeString() }}
- Sunset: {{ new Date($json.sys.sunset * 1000).toLocaleTimeString() }}

Write a fun, personalized weather report (3-4 paragraphs) that:
1. Greets the reader warmly and describes how the day will feel
2. Gives specific clothing recommendations based on temperature and conditions
3. Suggests activities or things to watch out for (umbrella, sunglasses, etc.)
4. Ends with an encouraging note

Use emojis where appropriate and keep it upbeat and helpful!`
        },
        subnodes: {
          model: languageModel({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'GPT-4o-mini',
              parameters: {
                model: 'gpt-4o-mini',
                options: {
                  temperature: 0.8
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          })
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.gmail',
      version: 2.2,
      config: {
        name: 'Send Weather Email',
        parameters: {
          resource: 'message',
          operation: 'send',
          sendTo: placeholder('Your email address'),
          subject: '🌤️ Your Daily Weather Report - {{ new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) }}',
          emailType: 'html',
          message: `<html>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
    <h1 style="color: white; margin: 0; font-size: 28px;">☀️ Good Morning!</h1>
    <p style="color: #f0f0f0; margin: 10px 0 0 0; font-size: 16px;">Here's your weather forecast</p>
  </div>
  
  <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
    {{ $json.output }}
    
    <hr style="border: none; border-top: 2px solid #e0e0e0; margin: 30px 0;">
    
    <div style="background: white; padding: 20px; border-radius: 8px; margin-top: 20px;">
      <h3 style="margin-top: 0; color: #667eea;">📊 Quick Stats</h3>
      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>🌡️ Temperature:</strong></td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">{{ $('Fetch Weather from OpenWeather').item.json.main.temp }}°C</td>
        </tr>
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>🤔 Feels Like:</strong></td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">{{ $('Fetch Weather from OpenWeather').item.json.main.feels_like }}°C</td>
        </tr>
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>💧 Humidity:</strong></td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">{{ $('Fetch Weather from OpenWeather').item.json.main.humidity }}%</td>
        </tr>
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>💨 Wind:</strong></td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">{{ $('Fetch Weather from OpenWeather').item.json.wind.speed }} m/s</td>
        </tr>
        <tr>
          <td style="padding: 8px;"><strong>☁️ Conditions:</strong></td>
          <td style="padding: 8px; text-align: right;">{{ $('Fetch Weather from OpenWeather').item.json.weather[0].description }}</td>
        </tr>
      </table>
    </div>
    
    <p style="text-align: center; color: #888; font-size: 12px; margin-top: 30px;">
      Powered by OpenWeather & OpenAI • Sent with ❤️ by n8n
    </p>
  </div>
</body>
</html>`,
          options: {}
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail OAuth2')
        },
        position: [1140, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York'
  });