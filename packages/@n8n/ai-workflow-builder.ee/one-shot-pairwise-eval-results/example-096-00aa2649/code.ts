return workflow('eco-discord-bot', 'Eco Rules Discord Chatbot')
  // Trigger to start the workflow
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Manual Start',
        position: [240, 300]
      }
    })
  )
  
  // Step 1: Retrieve Google Docs with community rules
  .then(
    node({
      type: 'n8n-nodes-base.googleDocs',
      version: 2,
      config: {
        name: 'Get Rules Doc 1',
        parameters: {
          resource: 'document',
          operation: 'get',
          documentURL: placeholder('Google Doc URL for first ruleset'),
          simple: true
        },
        credentials: {
          googleDocsOAuth2Api: newCredential('Google Docs OAuth2')
        },
        position: [540, 200]
      }
    })
  )
  
  // Get second rules document
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Manual Start',
        position: [240, 300]
      }
    })
    .then(
      node({
        type: 'n8n-nodes-base.googleDocs',
        version: 2,
        config: {
          name: 'Get Rules Doc 2',
          parameters: {
            resource: 'document',
            operation: 'get',
            documentURL: placeholder('Google Doc URL for second ruleset (optional)'),
            simple: true
          },
          credentials: {
            googleDocsOAuth2Api: newCredential('Google Docs OAuth2')
          },
          position: [540, 400]
        }
      })
    )
  )
  
  // Merge all rule documents together
  .then(
    merge([
      node({
        type: 'n8n-nodes-base.googleDocs',
        version: 2,
        config: {
          name: 'Get Rules Doc 1',
          parameters: {
            resource: 'document',
            operation: 'get',
            documentURL: placeholder('Google Doc URL for first ruleset'),
            simple: true
          },
          credentials: {
            googleDocsOAuth2Api: newCredential('Google Docs OAuth2')
          },
          position: [540, 200]
        }
      }),
      node({
        type: 'n8n-nodes-base.googleDocs',
        version: 2,
        config: {
          name: 'Get Rules Doc 2',
          parameters: {
            resource: 'document',
            operation: 'get',
            documentURL: placeholder('Google Doc URL for second ruleset (optional)'),
            simple: true
          },
          credentials: {
            googleDocsOAuth2Api: newCredential('Google Docs OAuth2')
          },
          position: [540, 400]
        }
      })
    ], {
      mode: 'append',
      name: 'Combine Rule Documents',
      position: [840, 300]
    })
  )
  
  // Step 2: Store documents in vector store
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
              name: 'Load Document Data',
              parameters: {
                dataType: 'json',
                jsonMode: 'allInputData',
                loader: 'textLoader',
                textSplittingMode: 'simple'
              }
            }
          })
        },
        position: [1140, 300]
      }
    })
  )
  
  // Step 3: Listen for Discord messages
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Test Message Trigger',
        position: [240, 700]
      }
    })
    .then(
      node({
        type: 'n8n-nodes-base.discord',
        version: 2,
        config: {
          name: 'Get Discord Message',
          parameters: {
            resource: 'message',
            operation: 'get',
            guildId: { mode: 'list', value: placeholder('Your Discord Server ID') },
            channelId: { mode: 'list', value: placeholder('Your Discord Channel ID for chatbot') },
            messageId: placeholder('Message ID to process')
          },
          credentials: {
            discordBotApi: newCredential('Discord Bot Token')
          },
          position: [540, 700]
        }
      })
    )
  )
  
  // Step 4: AI Agent to answer questions
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Eco Rules Assistant',
        parameters: {
          text: '={{ $json.content }}',
          hasOutputParser: true,
          options: {
            systemMessage: `You are a helpful assistant for the Eco gaming community. Your role is to answer questions about community rules and guidelines.

IMPORTANT INSTRUCTIONS:
- Use the Vector Store tool to search through the community ruleset documents
- Always base your answers on the information found in the rules documents
- If you cannot find relevant information in the rules, clearly state that
- Be friendly and helpful, explaining rules in a clear and understandable way
- For questions about legal matters (like judiciary courts, lawsuits, etc.), provide accurate information from the rules
- Keep responses concise but informative
- Format your response in a Discord-friendly way (avoid overly long messages)

When answering:
1. Search the rules using the Vector Store tool
2. Provide a clear, direct answer based on what you find
3. If relevant, cite which section or document the information comes from
4. If the rules don't cover the topic, suggest the player ask community moderators`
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
          tools: [
            tool({
              type: '@n8n/n8n-nodes-langchain.toolVectorStore',
              version: 1.1,
              config: {
                name: 'Search Eco Rules',
                parameters: {
                  description: 'Eco community rules, guidelines, and policies including information about judiciary courts, lawsuits, player conduct, and community governance',
                  topK: 4
                }
              }
            })
          ],
          outputParser: outputParser({
            type: '@n8n/n8n-nodes-langchain.outputParserStructured',
            version: 1.3,
            config: {
              name: 'Format Response',
              parameters: {
                jsonSchemaExample: {
                  answer: 'The detailed answer to the user question',
                  confidence: 'high',
                  source: 'Rules Document Section'
                },
                autoFix: true
              }
            }
          })
        },
        position: [840, 700]
      }
    })
  )
  
  // Step 5: Format response for Discord
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format Discord Response',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'response1',
                name: 'content',
                value: '={{ $json.output.answer }}',
                type: 'string'
              },
              {
                id: 'response2',
                name: 'channelId',
                value: '={{ $(\'Get Discord Message\').item.json.channel_id }}',
                type: 'string'
              },
              {
                id: 'response3',
                name: 'guildId',
                value: placeholder('Your Discord Server ID'),
                type: 'string'
              }
            ]
          }
        },
        position: [1140, 700]
      }
    })
  )
  
  // Step 6: Send response back to Discord
  .then(
    node({
      type: 'n8n-nodes-base.discord',
      version: 2,
      config: {
        name: 'Send Answer to Discord',
        parameters: {
          resource: 'message',
          operation: 'send',
          guildId: { mode: 'id', value: '={{ $json.guildId }}' },
          sendTo: 'channel',
          channelId: { mode: 'id', value: '={{ $json.channelId }}' },
          content: '={{ $json.content }}'
        },
        credentials: {
          discordBotApi: newCredential('Discord Bot Token')
        },
        position: [1440, 700]
      }
    })
  )
  
  // Add sticky notes for documentation
  .add(
    sticky('## Setup Instructions\n\n1. **Google Docs**: Add URLs for your 2-4 rule documents\n2. **Vector Store**: Run the top workflow once to load rules into memory\n3. **Discord Bot**: Configure bot token and channel IDs\n4. **Testing**: Use manual trigger to test with sample messages', {
      color: 4,
      position: [80, 100],
      width: 400,
      height: 200
    })
  )
  .add(
    sticky('## Discord Bot Setup\n\nMake sure your Discord bot has:\n- Read Messages permission\n- Send Messages permission\n- Read Message History permission\n\nInvite the bot to your server and the specific channel.', {
      color: 6,
      position: [80, 550],
      width: 350,
      height: 180
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });