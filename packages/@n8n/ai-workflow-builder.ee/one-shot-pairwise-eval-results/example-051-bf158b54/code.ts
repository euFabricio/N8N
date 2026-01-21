return workflow('discord-eco-rules-bot', 'Eco Community Rules Discord Bot')
  .add(
    trigger({
      type: 'n8n-nodes-base.webhook',
      version: 2.1,
      config: {
        name: 'Discord Webhook',
        parameters: {
          httpMethod: 'POST',
          path: 'discord-bot',
          responseMode: 'onReceived',
          options: {}
        },
        position: [240, 400]
      }
    })
  )
  // Extract message content from Discord webhook
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Extract Discord Message',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Extract relevant data from Discord webhook\nconst items = $input.all();\nconst output = [];\n\nfor (const item of items) {\n  const data = item.json;\n  \n  // Check if this is a message event\n  if (data.type === 1) {\n    // This is a ping, respond with type 1\n    return [{ json: { type: 1 } }];\n  }\n  \n  // Extract message data\n  const message = data.data || {};\n  const content = message.content || '';\n  const channelId = data.channel_id || message.channel_id;\n  const guildId = data.guild_id || message.guild_id;\n  const author = message.author || data.member?.user || {};\n  \n  // Skip bot messages\n  if (author.bot) {\n    return [];\n  }\n  \n  output.push({\n    json: {\n      question: content,\n      channelId: channelId,\n      guildId: guildId,\n      userId: author.id,\n      username: author.username\n    }\n  });\n}\n\nreturn output;`
        },
        position: [540, 400]
      }
    })
  )
  // Fetch Google Docs with rules (you'll need to add your doc URLs)
  .then(
    node({
      type: 'n8n-nodes-base.googleDocs',
      version: 2,
      config: {
        name: 'Fetch Rules Doc 1',
        parameters: {
          resource: 'document',
          operation: 'get',
          documentURL: placeholder('Google Doc URL for first ruleset'),
          simple: true
        },
        credentials: {
          googleDocsOAuth2Api: newCredential('Google Docs OAuth2')
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.googleDocs',
      version: 2,
      config: {
        name: 'Fetch Rules Doc 2',
        parameters: {
          resource: 'document',
          operation: 'get',
          documentURL: placeholder('Google Doc URL for second ruleset (optional)'),
          simple: true
        },
        credentials: {
          googleDocsOAuth2Api: newCredential('Google Docs OAuth2')
        },
        position: [840, 500]
      }
    })
  )
  // Merge the documents
  .then(
    merge([
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Prepare Documents',
          parameters: {
            mode: 'runOnceForAllItems',
            jsCode: `// Combine all Google Docs content\nconst items = $input.all();\nconst documents = [];\n\nfor (const item of items) {\n  if (item.json.text) {\n    documents.push({\n      json: {\n        text: item.json.text,\n        source: item.json.title || 'Community Rules'\n      }\n    });\n  }\n}\n\nreturn documents;`
          },
          position: [1140, 400]
        }
      })
    ], {
      mode: 'append',
      name: 'Merge Rule Documents'
    })
  )
  // Process with AI Agent that has vector store
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.vectorStoreInMemory',
      version: 1.3,
      config: {
        name: 'Store Rules in Vector DB',
        parameters: {
          mode: 'insert',
          clearStore: false
        },
        subnodes: {
          embedding: embedding({
            type: '@n8n/n8n-nodes-langchain.embeddingsOpenAi',
            version: 1.2,
            config: {
              name: 'OpenAI Embeddings',
              parameters: {
                model: 'text-embedding-3-small'
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          }),
          documentLoader: documentLoader({
            type: '@n8n/n8n-nodes-langchain.documentDefaultDataLoader',
            version: 1.1,
            config: {
              name: 'Load Rule Documents',
              parameters: {
                dataType: 'json',
                jsonMode: 'expressionData',
                jsonData: '={{ $json.text }}',
                loader: 'textLoader',
                textSplittingMode: 'custom'
              }
            }
          }),
          textSplitter: textSplitter({
            type: '@n8n/n8n-nodes-langchain.textSplitterRecursiveCharacterTextSplitter',
            version: 1,
            config: {
              name: 'Split Text',
              parameters: {
                chunkSize: 1000,
                chunkOverlap: 200
              }
            }
          })
        },
        position: [1440, 400]
      }
    })
  )
  // AI Agent to answer questions
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Eco Rules Assistant',
        parameters: {
          text: '={{ $json.question }}',
          hasOutputParser: false,
          options: {
            systemMessage: `You are a helpful assistant for the Eco gaming community. Your role is to answer questions about community rules and guidelines based on the provided documentation.\n\nWhen answering:\n- Be clear and concise\n- Cite specific rules when relevant\n- If you're not sure about something, say so\n- Be friendly and helpful\n- Focus on the Eco game context\n\nThe community has rules about player interactions, judiciary courts, legal matters, and general conduct.`
          }
        },
        subnodes: {
          model: languageModel({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'GPT-4 Model',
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
          memory: memory({
            type: '@n8n/n8n-nodes-langchain.memoryBufferWindow',
            version: 1.3,
            config: {
              name: 'Conversation Memory',
              parameters: {
                contextWindowLength: 5
              }
            }
          })
        },
        position: [1740, 400]
      }
    })
  )
  // Send response back to Discord
  .then(
    node({
      type: 'n8n-nodes-base.discord',
      version: 2,
      config: {
        name: 'Send Discord Reply',
        parameters: {
          resource: 'message',
          operation: 'send',
          guildId: { mode: 'id', value: '={{ $json.guildId }}' },
          sendTo: 'channel',
          channelId: { mode: 'id', value: '={{ $json.channelId }}' },
          content: '={{ $json.output }}'
        },
        credentials: {
          discordBotApi: newCredential('Discord Bot Token')
        },
        position: [2040, 400]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });