return workflow('portugal-news-automation', 'Portugal News Filter & Translator')
  .add(
    trigger({
      type: 'n8n-nodes-base.telegramTrigger',
      version: 1.2,
      config: {
        name: 'Telegram Trigger',
        parameters: {
          updates: ['message']
        },
        credentials: {
          telegramApi: newCredential('Telegram Bot API')
        },
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Portugal News Analyzer',
        parameters: {
          text: '={{ $json.message.text }}',
          options: {
            systemMessage: `You are a news analysis assistant specialized in Portuguese content. Your role is to:

1. Analyze incoming news messages to determine if they are about Portugal (Portuguese politics, economy, culture, sports, events, or any topic directly related to Portugal)
2. If the news is about Portugal, translate it to Portuguese
3. Return your analysis in the exact JSON format specified

Be thorough in your analysis - news mentioning Portuguese people, companies, locations, or events should be considered as being about Portugal.`
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4o-mini',
                options: {
                  temperature: 0.3
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          }),
          outputParser: node({
            type: '@n8n/n8n-nodes-langchain.outputParserStructured',
            version: 1.3,
            config: {
              name: 'Structured Output',
              parameters: {
                jsonSchemaExample: {
                  isAboutPortugal: true,
                  portugueseTranslation: 'Notícia traduzida em português aqui',
                  reasoning: 'Brief explanation of why this is/isn\'t about Portugal'
                },
                autoFix: true
              }
            }
          })
        },
        position: [540, 300]
      }
    })
  )
  .then(
    ifBranch([
      // True branch: News is about Portugal - send to channel
      node({
        type: 'n8n-nodes-base.telegram',
        version: 1.2,
        config: {
          name: 'Send to Portugal Channel',
          parameters: {
            resource: 'message',
            operation: 'sendMessage',
            chatId: placeholder('Your Telegram channel ID (e.g., @your_channel)'),
            text: '={{ $json.output.portugueseTranslation }}',
            additionalFields: {
              parse_mode: 'HTML',
              disable_web_page_preview: false
            }
          },
          credentials: {
            telegramApi: newCredential('Telegram Bot API')
          },
          position: [1140, 200]
        }
      }),
      // False branch: Not about Portugal - do nothing
      null
    ], {
      name: 'Is About Portugal?',
      parameters: {
        conditions: {
          options: {
            caseSensitive: true,
            leftValue: '',
            typeValidation: 'strict'
          },
          conditions: [{
            leftValue: '={{ $json.output.isAboutPortugal }}',
            rightValue: true,
            operator: { type: 'boolean', operation: 'true' }
          }]
        }
      },
      position: [840, 300]
    })
  )
  .settings({
    timezone: 'Europe/Lisbon',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });