return workflow('portugal-news-filter', 'Portugal News Filter & Translator')
  .add(
    trigger({
      type: 'n8n-nodes-base.telegramTrigger',
      version: 1.2,
      config: {
        name: 'Telegram Trigger',
        parameters: {
          updates: ['message', 'channel_post']
        },
        credentials: {
          telegramApi: newCredential('Telegram Bot (Source Channels)')
        },
        position: [240, 300]
      }
    })
    .then(
      node({
        type: '@n8n/n8n-nodes-langchain.agent',
        version: 3.1,
        config: {
          name: 'Analyze & Translate News',
          parameters: {
            text: '={{ $json.message.text }}',
            options: {
              systemMessage: `You are a news analysis and translation assistant specialized in Portuguese content.

Your role:
1. Analyze incoming news to determine if it is about Portugal (topics related to Portugal, Portuguese politics, Portuguese economy, Portuguese culture, events in Portugal, Portuguese people, etc.)
2. If the news is about Portugal, translate it to Portuguese
3. If the news is NOT about Portugal, still provide the analysis but leave the translation empty

Be thorough in your analysis - news mentioning Portugal, Portuguese cities, Portuguese politicians, Portuguese companies, or events happening in Portugal should be considered as "about Portugal".

Provide your response in the structured format with two fields:
- isAboutPortugal: boolean (true/false)
- portugueseTranslation: string (the Portuguese translation if about Portugal, empty string otherwise)`
            }
          },
          subnodes: {
            model: languageModel({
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
                  openAiApi: newCredential('OpenAI Account')
                }
              }
            }),
            outputParser: outputParser({
              type: '@n8n/n8n-nodes-langchain.outputParserStructured',
              version: 1.3,
              config: {
                name: 'Structure Output',
                parameters: {
                  jsonSchemaExample: {
                    isAboutPortugal: true,
                    portugueseTranslation: 'Notícia traduzida em português aqui'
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
      ifBranch(
        [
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
                telegramApi: newCredential('Telegram Bot (Your Channel)')
              },
              position: [1140, 200]
            }
          }),
          // False branch: Not about Portugal - do nothing
          null
        ],
        {
          name: 'Is About Portugal?',
          parameters: {
            conditions: {
              options: {
                caseSensitive: true,
                leftValue: '',
                typeValidation: 'strict'
              },
              conditions: [
                {
                  leftValue: '={{ $json.output.isAboutPortugal }}',
                  rightValue: true,
                  operator: {
                    type: 'boolean',
                    operation: 'true'
                  }
                }
              ]
            }
          },
          position: [840, 300]
        }
      )
    )
  );