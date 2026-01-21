return workflow('telegram-portugal-news', 'Portugal News Filter & Translator')
  .add(
    trigger({
      type: 'n8n-nodes-base.telegramTrigger',
      version: 1.2,
      config: {
        name: 'Telegram News Trigger',
        parameters: {
          updates: ['channel_post', 'message']
        },
        credentials: {
          telegramApi: newCredential('Telegram Bot (Monitor Channels)')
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
        name: 'Check if About Portugal',
        parameters: {
          text: `Analyze the following message and determine if it is news about Portugal (the country). Consider news about Portuguese politics, economy, culture, sports, events, or anything happening in Portugal.\n\nMessage: {{ $json.message.text }}\n\nRespond with ONLY "YES" if it's about Portugal, or "NO" if it's not. Do not include any other text.`,
          hasOutputParser: false,
          options: {
            systemMessage: 'You are a news classifier. Your job is to identify if news content is related to Portugal. Be accurate and respond only with YES or NO.'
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
                  temperature: 0.1
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI Account')
              }
            }
          })
        },
        position: [540, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Extract Classification',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'classification',
                name: 'isAboutPortugal',
                value: '={{ $json.output.trim().toUpperCase() }}',
                type: 'string'
              },
              {
                id: 'originalText',
                name: 'originalText',
                value: '={{ $json.message.text }}',
                type: 'string'
              }
            ]
          }
        },
        position: [840, 300]
      }
    })
  )
  .then(
    ifBranch([
      // True branch: News is about Portugal - translate it
      node({
        type: '@n8n/n8n-nodes-langchain.agent',
        version: 3.1,
        config: {
          name: 'Translate to Portuguese',
          parameters: {
            text: `Translate the following news text to Portuguese (Portugal variant, not Brazilian). Maintain the original meaning and tone. Only output the translated text, nothing else.\n\nText to translate:\n{{ $json.originalText }}`,
            hasOutputParser: false,
            options: {
              systemMessage: 'You are a professional translator specializing in news translation from any language to European Portuguese. Provide accurate, natural-sounding translations.'
            }
          },
          subnodes: {
            model: node({
              type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
              version: 1.3,
              config: {
                name: 'OpenAI Translator',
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
            })
          },
          position: [1140, 200]
        }
      }),
      // False branch: Not about Portugal - do nothing
      node({
        type: 'n8n-nodes-base.noOp',
        version: 1,
        config: {
          name: 'Not About Portugal',
          position: [1140, 400]
        }
      })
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
            leftValue: '={{ $json.isAboutPortugal }}',
            rightValue: 'YES',
            operator: { type: 'string', operation: 'equals' }
          }]
        }
      },
      position: [1140, 300]
    })
  )
  .add(
    // Continue from the translation node to send to your channel
    node({
      type: 'n8n-nodes-base.telegram',
      version: 1.2,
      config: {
        name: 'Send to My Channel',
        parameters: {
          resource: 'message',
          operation: 'sendMessage',
          chatId: placeholder('Your Telegram channel ID (e.g., @yourchannel or -100123456789)'),
          text: '={{ $json.output }}',
          additionalFields: {
            disable_notification: false,
            parse_mode: 'HTML'
          }
        },
        credentials: {
          telegramApi: newCredential('Telegram Bot (Your Channel)')
        },
        position: [1440, 200]
      }
    })
  )
  .settings({
    timezone: 'Europe/Lisbon',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });