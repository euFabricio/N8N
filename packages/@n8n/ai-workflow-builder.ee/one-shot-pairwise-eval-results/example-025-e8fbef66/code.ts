return workflow('eco-discord-bot', 'Eco Rules Discord Chatbot')
  // Manual trigger to start the workflow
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
  
  // Step 2: Get additional rule documents (you can add more if needed)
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
  
  // Step 3: Insert documents into Vector Store
  .add(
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
              name: 'Load Documents',
              parameters: {
                dataType: 'json',
                jsonMode: 'allInputData',
                loader: 'textLoader',
                textSplittingMode: 'simple'
              }
            }
          })
        },
        position: [840, 300]
      }
    })
  )
  
  // Step 4: Read Discord messages from the chatbot channel
  .add(
    node({
      type: 'n8n-nodes-base.discord',
      version: 2,
      config: {
        name: 'Get Discord Messages',
        parameters: {
          resource: 'message',
          operation: 'get',
          guildId: { mode: 'list', value: placeholder('Your Discord Server ID') },
          channelId: { mode: 'list', value: placeholder('Your Chatbot Channel ID') },
          messageId: placeholder('Message ID to respond to')
        },
        credentials: {
          discordBotApi: newCredential('Discord Bot Token')
        },
        position: [1140, 300]
      }
    })
  )
  
  // Step 5: AI Agent to answer questions using the vector store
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
1. Use the Vector Store tool to search for relevant rules and information
2. Always base your answers on the actual rules stored in the vector store
3. If you cannot find specific information in the rules, say so clearly
4. Be friendly and helpful, but accurate
5. For questions about legal matters (like judiciary courts, lawsuits, etc.), cite the specific rules
6. Keep responses concise but informative
7. Format your response in a Discord-friendly way (avoid overly long messages)

When a player asks a question, search the rules thoroughly and provide a clear, accurate answer based on what you find.`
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
                  description: 'Eco community rules, guidelines, judiciary system, legal procedures, and community governance information',
                  topK: 5
                },
                subnodes: {
                  vectorStore: vectorStore({
                    type: '@n8n/n8n-nodes-langchain.vectorStoreInMemory',
                    version: 1.3,
                    config: {
                      name: 'Rules Vector Store',
                      parameters: {
                        mode: 'retrieve'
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
                        })
                      }
                    }
                  })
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
                  sources: ['Rule section 1', 'Rule section 2']
                },
                autoFix: true
              }
            }
          })
        },
        position: [1440, 300]
      }
    })
  )
  
  // Step 6: Format the response for Discord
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
                id: '1',
                name: 'content',
                value: '={{ $json.output.answer }}',
                type: 'string'
              },
              {
                id: '2',
                name: 'channelId',
                value: '={{ $("Get Discord Messages").item.json.channel_id }}',
                type: 'string'
              },
              {
                id: '3',
                name: 'messageReference',
                value: '={{ $("Get Discord Messages").item.json.id }}',
                type: 'string'
              }
            ]
          }
        },
        position: [1740, 300]
      }
    })
  )
  
  // Step 7: Send response back to Discord
  .then(
    node({
      type: 'n8n-nodes-base.discord',
      version: 2,
      config: {
        name: 'Send Discord Reply',
        parameters: {
          resource: 'message',
          operation: 'send',
          guildId: { mode: 'list', value: placeholder('Your Discord Server ID') },
          sendTo: 'channel',
          channelId: { mode: 'id', value: '={{ $json.channelId }}' },
          content: '={{ $json.content }}',
          options: {
            messageReference: '={{ $json.messageReference }}'
          }
        },
        credentials: {
          discordBotApi: newCredential('Discord Bot Token')
        },
        position: [2040, 300]
      }
    })
  )
  
  // Add sticky notes for documentation
  .add(
    sticky('## 📚 Document Loading\n\nThis section retrieves your Eco community rules from Google Docs and stores them in a vector database for semantic search.\n\n**Setup:**\n1. Add URLs for 2-4 Google Docs containing your rules\n2. The documents will be embedded and stored for quick retrieval', {
      color: 5,
      position: [460, 80],
      width: 400,
      height: 180
    })
  )
  .add(
    sticky('## 💬 Discord Integration\n\nReads messages from your designated chatbot channel and sends AI-generated responses.\n\n**Setup:**\n1. Create a Discord Bot and get the token\n2. Invite bot to your server\n3. Configure server ID and channel ID\n4. Bot needs permissions: Read Messages, Send Messages', {
      color: 4,
      position: [1060, 80],
      width: 400,
      height: 200
    })
  )
  .add(
    sticky('## 🤖 AI Agent\n\nUses GPT-4 with a vector store tool to answer questions about your Eco community rules.\n\n**Features:**\n- Searches rules using semantic similarity\n- Provides accurate, sourced answers\n- Structured output for Discord formatting\n- Low temperature (0.3) for consistent responses', {
      color: 6,
      position: [1360, 80],
      width: 400,
      height: 220
    })
  )
  .settings({
    timezone: 'UTC',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });