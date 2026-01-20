// Create a sub-workflow tool that reads Google Sheets data
const googleSheetsTool = tool({
  type: '@n8n/n8n-nodes-langchain.toolWorkflow',
  version: 2.2,
  config: {
    name: 'Google Sheets Query Tool',
    parameters: {
      description: 'Queries data from a Google Sheets spreadsheet. Use this tool when the user asks questions about spreadsheet data, wants to see rows, or needs information from the sheet.',
      source: 'database',
      workflowId: placeholder('ID of workflow that reads Google Sheets'),
      workflowInputs: '={{ $fromAI("query", "What data to retrieve from the sheet (e.g., all rows, specific columns, filtered data)", "string") }}'
    }
  }
});

// Create the main chat workflow
return workflow('ai-sheets-chat', 'AI Google Sheets Chat Interface')
  .add(
    trigger({
      type: '@n8n/n8n-nodes-langchain.chatTrigger',
      version: 1.4,
      config: {
        name: 'Chat Interface',
        parameters: {
          mode: 'hostedChat',
          public: true,
          initialMessages: 'Hi! 👋\nI can help you query and analyze your Google Sheets data.\nJust ask me questions in natural language!',
          availableInChat: true
        },
        position: [240, 300]
      }
    })
    .then(
      node({
        type: '@n8n/n8n-nodes-langchain.agent',
        version: 3.1,
        config: {
          name: 'AI Agent with Sheets Access',
          parameters: {
            text: '={{ $json.chatInput }}',
            options: {
              systemMessage: 'You are a helpful AI assistant that can query and analyze Google Sheets data. When users ask about their spreadsheet data, use the Google Sheets Query Tool to retrieve the information. Provide clear, concise answers based on the data you retrieve. If asked to perform calculations or analysis, do so based on the retrieved data.'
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
                    temperature: 0.7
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
                  contextWindowLength: 10
                }
              }
            }),
            tools: [googleSheetsTool]
          },
          position: [540, 300]
        }
      })
    )
  )
  .add(
    sticky('## 🤖 AI Google Sheets Chat\n\n**Features:**\n- Natural language queries to your Google Sheets\n- Conversation memory (remembers last 10 exchanges)\n- Powered by OpenAI GPT-4\n\n**Setup Required:**\n1. Create a separate workflow to read your Google Sheets\n2. Copy that workflow\'s ID into the tool configuration\n3. Configure OpenAI credentials\n4. Test the chat interface', {
      color: 5,
      position: [80, 80],
      width: 380,
      height: 340
    })
  )
  .add(
    sticky('## 📊 Google Sheets Tool Workflow\n\n**Create a separate workflow with:**\n\n1. **Manual Trigger** (to receive input from AI)\n2. **Google Sheets Read** node\n   - Configure your spreadsheet\n   - Use the query from AI: `={{ $json.query }}`\n3. Return the data\n\nThen copy that workflow ID and paste it into the "Google Sheets Query Tool" configuration above.', {
      color: 4,
      position: [80, 480],
      width: 380,
      height: 300
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });