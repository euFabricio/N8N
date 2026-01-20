return workflow('weather-email-automation', 'Daily Weather Email')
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
          url: 'https://api.openweathermap.org/data/2.5/weather',
          sendQuery: true,
          specifyQuery: 'keypair',
          queryParameters: {
            parameters: [
              {
                name: 'q',
                value: placeholder('Your city name (e.g., London, New York)')
              },
              {
                name: 'appid',
                value: placeholder('Your OpenWeather API key')
              },
              {
                name: 'units',
                value: 'metric'
              }
            ]
          }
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
        name: 'Format Weather Data',
        parameters: {
          mode: 'runOnceForAllItems',
          language: 'javaScript',
          jsCode: `const weather = $input.first().json;

const weatherData = {
  location: weather.name,
  country: weather.sys.country,
  temperature: Math.round(weather.main.temp),
  feelsLike: Math.round(weather.main.feels_like),
  tempMin: Math.round(weather.main.temp_min),
  tempMax: Math.round(weather.main.temp_max),
  humidity: weather.main.humidity,
  pressure: weather.main.pressure,
  description: weather.weather[0].description,
  mainWeather: weather.weather[0].main,
  windSpeed: Math.round(weather.wind.speed * 3.6), // Convert m/s to km/h
  windDirection: weather.wind.deg,
  clouds: weather.clouds.all,
  visibility: Math.round(weather.visibility / 1000), // Convert to km
  sunrise: new Date(weather.sys.sunrise * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
  sunset: new Date(weather.sys.sunset * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
};

return [{ json: weatherData }];`
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Generate Fun Weather Report',
        parameters: {
          text: `You are a cheerful weather reporter with a fun personality. Based on the following weather data, write a short, engaging email body that helps someone decide what to wear and plan their day.

Weather Data:
- Location: {{ $json.location }}, {{ $json.country }}
- Temperature: {{ $json.temperature }}°C (feels like {{ $json.feelsLike }}°C)
- Min/Max: {{ $json.tempMin }}°C / {{ $json.tempMax }}°C
- Conditions: {{ $json.description }}
- Humidity: {{ $json.humidity }}%
- Wind: {{ $json.windSpeed }} km/h
- Clouds: {{ $json.clouds }}%
- Visibility: {{ $json.visibility }} km
- Sunrise: {{ $json.sunrise }}
- Sunset: {{ $json.sunset }}

Write a fun, personalized weather report that:
1. Describes how the day will feel
2. Suggests what to wear (layers, jacket, sunglasses, umbrella, etc.)
3. Gives tips for planning outdoor activities
4. Adds personality and humor to make it enjoyable to read
5. Keeps it concise (3-4 short paragraphs)

Format it as HTML with proper paragraphs and styling. Make it visually appealing.`,
          hasOutputParser: false,
          options: {}
        },
        subnodes: {
          model: node({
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
        position: [1140, 300]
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
          subject: '🌤️ Your Daily Weather Report - {{ $now.toFormat("MMMM d, yyyy") }}',
          emailType: 'html',
          message: '={{ $json.output }}',
          options: {}
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail OAuth2')
        },
        position: [1440, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York'
  });