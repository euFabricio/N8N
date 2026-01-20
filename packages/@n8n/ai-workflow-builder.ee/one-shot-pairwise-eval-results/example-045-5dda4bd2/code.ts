return workflow('gmail-delivery-calendar', 'Gmail Delivery to Calendar')
  .add(
    trigger({
      type: 'n8n-nodes-base.gmailTrigger',
      version: 1.3,
      config: {
        name: 'Gmail Trigger - Delivery Emails',
        parameters: {
          pollTimes: {
            item: [{ mode: 'everyMinute' }]
          },
          event: 'messageReceived',
          simple: true,
          filters: {
            includeSpamTrash: false,
            q: 'delivery OR shipped OR tracking'
          }
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail Account')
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
        name: 'Delivery Calendar Agent',
        parameters: {
          text: `You are a delivery tracking assistant. You receive emails about deliveries and manage calendar entries.

Email Subject: {{ $json.subject }}
Email From: {{ $json.from }}
Email Date: {{ $json.date }}
Email Body: {{ $json.snippet || $json.textPlain }}

Your task:
1. Extract delivery information from this email (delivery date, time, item description, tracking number if available)
2. Search the Google Calendar to check if an event for this delivery already exists
3. If no event exists, create a new calendar event with the delivery details
4. Return a summary of what you did

Use the Google Calendar tool to search for existing events and create new ones as needed.`,
          options: {
            systemMessage: 'You are a helpful assistant that manages delivery tracking in Google Calendar. Always check if an event already exists before creating a new one to avoid duplicates.'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'GPT-4O Mini',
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
          tools: [
            node({
              type: '@n8n/n8n-nodes-langchain.toolCode',
              version: 1.3,
              config: {
                name: 'Google Calendar Tool',
                parameters: {
                  description: 'Search Google Calendar for events or create new calendar events. Input should be a JSON object with "action" (either "search" or "create"), and relevant fields like "query" for search or "summary", "start", "end", "description" for creating events.',
                  language: 'javaScript',
                  jsCode: `// This is a placeholder tool
// In a real implementation, you would:
// 1. Parse the query JSON
// 2. Make API calls to Google Calendar
// 3. Return the results

// For now, return instructions for manual setup
return "To complete this workflow, you need to:\n1. Replace this Code Tool with the actual Google Calendar node operations\n2. Or use the 'Call n8n Workflow Tool' to wrap a separate workflow that handles Google Calendar operations\n3. The workflow should support both searching for events and creating new events\n\nInput received: " + query;`,
                  specifyInputSchema: true,
                  schemaType: 'fromJson',
                  jsonSchemaExample: {
                    action: 'search',
                    query: 'delivery',
                    timeMin: '2024-01-20T00:00:00Z',
                    timeMax: '2024-01-21T23:59:59Z'
                  }
                }
              }
            })
          ]
        },
        position: [540, 300]
      }
    })
  );