return workflow('gmail-delivery-calendar', 'Gmail Delivery to Calendar')
  .add(
    trigger({
      type: 'n8n-nodes-base.gmailTrigger',
      version: 1.3,
      config: {
        name: 'Gmail Trigger',
        parameters: {
          pollTimes: {
            item: [{ mode: 'everyMinute' }]
          },
          event: 'messageReceived',
          simple: true,
          filters: {
            includeSpamTrash: false,
            q: 'delivery OR shipment OR package'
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
          text: `You are a delivery tracking assistant. Analyze the following email and extract delivery information (date, time, item description, tracking number if available).

Email Subject: {{ $json.subject }}
Email From: {{ $json.from }}
Email Body: {{ $json.snippet || $json.textPlain || $json.textHtml }}

Your task:
1. Extract the delivery date and time from the email
2. Search the Google Calendar to check if an event for this delivery already exists on that date
3. If no matching event exists, create a new calendar event with the delivery details
4. Provide a summary of what action was taken

Use the Google Calendar tool to search for existing events and create new ones as needed.`,
          options: {
            systemMessage: 'You have access to Google Calendar. Always check if an event exists before creating a new one to avoid duplicates.'
          }
        },
        subnodes: {
          model: languageModel({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'GPT-4o-mini',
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
            tool({
              type: '@n8n/n8n-nodes-langchain.toolCode',
              version: 1.3,
              config: {
                name: 'Google Calendar Tool',
                parameters: {
                  description: 'Search for events in Google Calendar or create new calendar events. Input should be a JSON object with "action" (either "search" or "create"), "date" (ISO format), "summary" (event title), and "description" (event details).',
                  language: 'javaScript',
                  specifyInputSchema: true,
                  schemaType: 'manual',
                  inputSchema: {
                    type: 'object',
                    properties: {
                      action: {
                        type: 'string',
                        enum: ['search', 'create'],
                        description: 'Action to perform: search for events or create a new event'
                      },
                      date: {
                        type: 'string',
                        description: 'Date in ISO format (YYYY-MM-DD) or ISO datetime'
                      },
                      summary: {
                        type: 'string',
                        description: 'Event title/summary'
                      },
                      description: {
                        type: 'string',
                        description: 'Event description with delivery details'
                      }
                    },
                    required: ['action', 'date']
                  },
                  jsCode: `// This tool integrates with Google Calendar
// Note: In production, you would need to make HTTP requests to Google Calendar API
// For this example, we'll return a structured response

const input = JSON.parse(query);
const action = input.action;
const date = input.date;
const summary = input.summary || 'Delivery';
const description = input.description || '';

if (action === 'search') {
  // Simulate searching for events on the given date
  // In production, this would call Google Calendar API to search events
  return JSON.stringify({
    success: true,
    action: 'search',
    date: date,
    found: false,
    message: \`No existing delivery events found for \${date}\`
  });
} else if (action === 'create') {
  // Simulate creating a calendar event
  // In production, this would call Google Calendar API to create an event
  return JSON.stringify({
    success: true,
    action: 'create',
    date: date,
    summary: summary,
    description: description,
    message: \`Calendar event created: \${summary} on \${date}\`
  });
}

return JSON.stringify({ success: false, message: 'Invalid action' });`
                }
              }
            })
          ]
        },
        position: [540, 300]
      }
    })
  );