return workflow('telegram-portugal-news', 'Portugal News Automation')
  .add(
    trigger({
      type: 'n8n-nodes-base.telegramTrigger',
      version: 1.2,
      config: {
        name: 'Telegram Trigger',
        parameters: {
          updates: ['channel_post', 'message']
        },
        credentials: {
          telegramApi: newCredential('Telegram Bot (Source Channels)')
        },
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Extract Message Text',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'messageText',
                name: 'messageText',
                value: '={{ $json.message?.text || $json.channel_post?.text || "" }}',
                type: 'string'
              },
              {
                id: 'chatId',
                name: 'chatId',
                value: '={{ $json.message?.chat?.id || $json.channel_post?.chat?.id }}',
                type: 'string'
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
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Check if About Portugal',
        parameters: {
          text: '={{ $json.messageText }}',
          hasOutputParser: false,
          options: {
            systemMessage: 'You are a news classifier. Analyze the given text and determine if it is news about Portugal (the country). Respond with ONLY "YES" if the news is about Portugal, or "NO" if it is not. Do not provide any explanation, just YES or NO.'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI Model',
              parameters: {
                model: 'gpt-4o-mini',
                options: {
                  temperature: 0.1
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
    ifBranch([
      // True branch: News is about Portugal - translate and send
      node({
        type: '@n8n/n8n-nodes-langchain.agent',
        version: 3.1,
        config: {
          name: 'Translate to Portuguese',
          parameters: {
            text: '={{ $("Extract Message Text").item.json.messageText }}',
            hasOutputParser: false,
            options: {
              systemMessage: 'You are a professional translator. Translate the given news text to Portuguese (Portugal variant). Maintain the original meaning and tone. Return ONLY the translated text without any additional comments or explanations.'
            }
          },
          subnodes: {
            model: node({
              type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
              version: 1.3,
              config: {
                name: 'OpenAI Translation Model',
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
            })
          },
          position: [1240, 200]
        }
      }),
      // False branch: Not about Portugal - do nothing
      node({
        type: 'n8n-nodes-base.noOp',
        version: 1,
        config: {
          name: 'Not About Portugal',
          position: [1240, 400]
        }
      })
    ], {
      name: 'Is About Portugal?',
      parameters: {
        conditions: {
          options: {
            caseSensitive: false,
            leftValue: '',
            typeValidation: 'strict'
          },
          conditions: [
            {
              leftValue: '={{ $json.output }}',
              rightValue: 'YES',
              operator: {
                type: 'string',
                operation: 'contains'
              }
            }
          ]
        }
      },
      position: [1140, 300]
    })
  )
  .add(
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
            parse_mode: 'Markdown'
          }
        },
        credentials: {
          telegramApi: newCredential('Telegram Bot (Your Channel)')
        },
        position: [1540, 200]
      }
    })
  )
  .settings({
    timezone: 'Europe/Lisbon',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });