// Create a sub-workflow tool that reads Google Sheets data
const sheetsReaderTool = tool({
  type: '@n8n/n8n-nodes-langchain.toolWorkflow',
  version: 2.2,
  config: {
    name: 'Google Sheets Reader',
    parameters: {
      description: 'Reads data from a Google Sheet. Use this tool when the user asks questions about spreadsheet data. Input should be the sheet name or range to query.',
      source: 'database',
      workflowId: placeholder('ID of workflow that reads Google Sheets'),
      workflowInputs: '={{ { "sheetName": $fromAI("sheetName", "The name of the sheet to read", "string"), "range": $fromAI("range", "Optional: specific range like A1:D10", "string", "") } }}'
    }
  }
});

return workflow('google-sheets-chat', 'AI Chat with Google Sheets')
  .add(
    trigger({
      type: '@n8n/n8n-nodes-langchain.chatTrigger',
      version: 1.4,
      config: {
        name: 'Chat Interface',
        parameters: {
          mode: 'hostedChat',
          public: true,
          initialMessages: 'Hi! 👋\nI can help you analyze and query your Google Sheets data.\nJust ask me anything about your spreadsheet!',
          availableInChat: true
        },
        position: [240, 300]
      }
    })
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Google Sheets AI Assistant',
        parameters: {
          text: '={{ $json.chatInput }}',
          options: {
            systemMessage: 'You are a helpful assistant that can query and analyze Google Sheets data. When users ask about their spreadsheet, use the Google Sheets Reader tool to fetch the data, then provide clear, insightful answers. You can help with data analysis, finding specific information, summarizing data, and answering questions about the spreadsheet contents.'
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
                openAiApi: newCredential('OpenAI Account')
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
          tools: [sheetsReaderTool]
        },
        position: [540, 300]
      }
    }))
  )
  // Add a separate workflow for the Google Sheets reader tool
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Sheets Reader Workflow Start',
        position: [240, 700]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Read Google Sheet',
        parameters: {
          resource: 'sheet',
          operation: 'read',
          documentId: { __rl: true, mode: 'list', value: placeholder('Select your Google Sheet') },
          sheetName: '={{ $json.sheetName || "Sheet1" }}',
          options: {
            range: '={{ $json.range || "" }}'
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets Account')
        },
        position: [540, 700]
      }
    }))
  )
  .add(
    sticky('## 📊 Google Sheets AI Chat\n\n**Main Chat Flow:**\n- Chat interface with conversation memory\n- AI agent powered by OpenAI GPT-4\n- Queries Google Sheets via workflow tool\n\n**Setup Instructions:**\n1. Configure OpenAI credentials\n2. Configure Google Sheets credentials\n3. Create a separate workflow for reading sheets\n4. Copy that workflow\'s ID to the "Google Sheets Reader" tool\n5. Test the chat interface!', {
      color: 5,
      position: [80, 120],
      width: 380,
      height: 340
    })
  )
  .add(
    sticky('## 🔧 Sheets Reader Workflow\n\nThis is a helper workflow that the AI calls as a tool.\n\n**To set up:**\n1. Save this workflow\n2. Create a new workflow with just the "Sheets Reader Workflow Start" trigger and "Read Google Sheet" node\n3. Copy that workflow\'s ID\n4. Paste it into the "Google Sheets Reader" tool configuration above', {
      color: 4,
      position: [80, 560],
      width: 380,
      height: 280
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });