return workflow('weather-email-automation', 'Daily Weather Email Report')
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Every Morning at 5 AM',
        parameters: {
          rule: {
            interval: [
              {
                field: 'days',
                daysInterval: 1,
                triggerAtHour: 5,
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
        name: 'Fetch Weather from OpenWeather',
        parameters: {
          authentication: 'none',
          method: 'GET',
          url: '=https://api.openweathermap.org/data/2.5/weather?q={{ $json.location || "' + placeholder('Your city name (e.g., London, New York)') + '" }}&appid=' + placeholder('Your OpenWeather API key') + '&units=metric',
          sendQuery: false,
          sendHeaders: false,
          sendBody: false,
          options: {}
        },
        position: [540, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'AI Weather Report Generator',
        parameters: {
          text: `You are a fun and personable weather reporter. Based on the weather data provided, create a short, engaging email body that describes today's weather with personality and helpful advice.\n\nWeather Data:\n- Temperature: {{ $json.main.temp }}°C (Feels like: {{ $json.main.feels_like }}°C)\n- Conditions: {{ $json.weather[0].description }}\n- Humidity: {{ $json.main.humidity }}%\n- Wind Speed: {{ $json.wind.speed }} m/s\n- Pressure: {{ $json.main.pressure }} hPa\n- Visibility: {{ $json.visibility }} meters\n- Cloudiness: {{ $json.clouds.all }}%\n{{ $json.rain ? "- Rain (last hour): " + $json.rain["1h"] + " mm" : "" }}\n{{ $json.snow ? "- Snow (last hour): " + $json.snow["1h"] + " mm" : "" }}\n\nCreate a friendly, conversational weather report that:\n1. Describes how the day will feel (hot, cold, comfortable, etc.)\n2. Gives clothing recommendations (jacket, umbrella, sunglasses, etc.)\n3. Suggests how the weather might affect daily plans\n4. Adds a touch of humor or personality\n5. Keeps it concise (3-4 short paragraphs max)\n\nDo not include a subject line - just the email body content.`,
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
                  temperature: 0.8,
                  maxTokens: 500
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
          subject: '=🌤️ Your Weather Forecast for {{ $now.toFormat("MMMM d, yyyy") }}',
          emailType: 'html',
          message: '={{ $json.output }}',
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
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });