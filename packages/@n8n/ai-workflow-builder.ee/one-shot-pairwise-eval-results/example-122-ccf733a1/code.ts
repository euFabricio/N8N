return workflow('discord-eco-rules-chatbot', 'Discord Eco Rules Chatbot')
  .add(
    trigger({
      type: 'n8n-nodes-base.webhook',
      version: 2.1,
      config: {
        name: 'Discord Webhook Trigger',
        parameters: {
          httpMethod: 'POST',
          path: 'discord-eco-rules',
          responseMode: 'lastNode',
          responseData: 'firstEntryJson'
        },
        position: [240, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Parse Discord Message',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Parse incoming Discord webhook data
const body = $input.first().body;

// Handle Discord URL verification (type 1)
if (body.type === 1) {
  return [{ json: { type: 1, shouldRespond: false } }];
}

// Extract the user's question from the interaction
let userQuestion = '';
let channelId = body.channel_id || '';
let userId = body.member?.user?.id || body.user?.id || '';
let username = body.member?.user?.username || body.user?.username || 'Player';

// Handle slash command
if (body.type === 2 && body.data) {
  userQuestion = body.data.options?.[0]?.value || '';
}
// Handle regular message
else if (body.content) {
  userQuestion = body.content;
}

return [{
  json: {
    chatInput: userQuestion,
    channelId: channelId,
    userId: userId,
    username: username,
    shouldRespond: userQuestion.length > 0
  }
}];`
        },
        position: [540, 400]
      }
    })
  )
  .then(
    ifBranch([
      // True: Process the question with AI
      node({
        type: '@n8n/n8n-nodes-langchain.agent',
        version: 3.1,
        config: {
          name: 'Eco Rules Expert',
          parameters: {
            text: '={{ $json.chatInput }}',
            options: {
              systemMessage: `You are the Eco Gaming Community Rules Assistant. You help players understand the community rules, policies, and guidelines for the Eco game server.\n\nYour responsibilities:\n• Answer questions about community rules clearly and accurately\n• Explain the judiciary system and legal processes\n• Clarify what actions are allowed or prohibited\n• Help players understand consequences of rule violations\n• Be friendly but authoritative about rules\n• Always cite specific rules when answering\n• If unsure, say so rather than guessing\n\nUse the provided rule documents to answer questions. Keep responses concise (under 2000 characters for Discord).`
            }
          },
          subnodes: {
            model: node({
              type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
              version: 1.3,
              config: {
                name: 'GPT-4 Model',
                parameters: {
                  model: 'gpt-4o-mini',
                  options: {
                    temperature: 0.2,
                    maxTokens: 600
                  }
                },
                credentials: {
                  openAiApi: newCredential('OpenAI API')
                }
              }
            }),
            memory: node({
              type: '@n8n/n8n-nodes-langchain.memoryBufferWindow',
              version: 1.3,
              config: {
                name: 'User Conversation Memory',
                parameters: {
                  sessionKey: '={{ $json.userId }}',
                  contextWindowLength: 5
                }
              }
            })
          },
          position: [1140, 300]
        }
      }),
      // False: Return verification response
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Verification Response',
          parameters: {
            mode: 'runOnceForAllItems',
            jsCode: 'return [{ json: { type: 1 } }];'
          },
          position: [1140, 500]
        }
      })
    ], {
      name: 'Should Process?',
      parameters: {
        conditions: {
          conditions: [{
            leftValue: '={{ $json.shouldRespond }}',
            rightValue: true,
            operator: { type: 'boolean', operation: 'equals' }
          }]
        }
      },
      position: [840, 400]
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Format Discord Message',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Format the AI response for Discord
const response = $input.first();

// Get the AI output
let message = response.output || 'I apologize, but I encountered an error processing your question.';

// Truncate if too long for Discord (2000 char limit)
if (message.length > 1900) {
  message = message.substring(0, 1900) + '...\\n\\n*[Response truncated]*';
}

// Add a helpful footer
message += '\\n\\n*💡 Tip: For more details, check the full rule documents or ask a moderator.*';

return [{
  json: {
    content: message,
    channelId: response.channelId
  }
}];`
        },
        position: [1440, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.discord',
      version: 2,
      config: {
        name: 'Send to Discord',
        parameters: {
          resource: 'message',
          operation: 'send',
          guildId: { mode: 'id', value: placeholder('Discord Server ID (Guild ID)') },
          sendTo: 'channel',
          channelId: { mode: 'id', value: '={{ $json.channelId }}' },
          content: '={{ $json.content }}'
        },
        credentials: {
          discordBotApi: newCredential('Discord Bot Token')
        },
        position: [1740, 300]
      }
    })
  )
  .add(
    sticky('## 📋 Setup Instructions\n\n### 1. Discord Bot Setup\n- Create bot at discord.com/developers\n- Enable "Message Content Intent"\n- Copy bot token for credentials\n- Get your Server ID (Guild ID)\n- Invite bot to your server\n\n### 2. Webhook Configuration\n- Copy webhook URL from trigger\n- Set as Interactions Endpoint in Discord\n\n### 3. Load Rules (Separate Workflow)\n- Create workflow to load Google Docs\n- Use Vector Store to index rules\n- Connect retriever to this agent\n\n### 4. Required Credentials\n- Discord Bot Token\n- OpenAI API Key', {
      color: 4,
      position: [80, 120],
      width: 380,
      height: 480
    })
  )
  .add(
    sticky('## ⚠️ Important Notes\n\n**Vector Store Setup:**\nThis workflow needs a retriever connected to access your rule documents. You\'ll need to:\n\n1. Create a separate workflow that loads your 2-4 Google Docs\n2. Process them through a Vector Store (In-Memory or Pinecone)\n3. Connect a Retriever subnode to the AI Agent\n\nSee the "Eco Rules Loader" workflow template for the document indexing setup.', {
      color: 3,
      position: [80, 640],
      width: 380,
      height: 280
    })
  )
  .settings({
    timezone: 'UTC',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });