return workflow('gmail-delivery-calendar', 'Gmail Delivery to Calendar')
  .add(
    trigger({
      type: 'n8n-nodes-base.gmailTrigger',
      version: 1.3,
      config: {
        name: 'Gmail Delivery Emails',
        parameters: {
          pollTimes: {
            item: [{
              mode: 'everyMinute'
            }]
          },
          event: 'messageReceived',
          simple: false,
          filters: {
            includeSpamTrash: false,
            q: 'subject:(delivery OR shipment OR package OR tracking)'
          }
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail Account')
        },
        position: [240, 300]
      }
    })
    .then(
      node({
        type: '@n8n/n8n-nodes-langchain.agent',
        version: 3.1,
        config: {
          name: 'Delivery Calendar Agent',
          parameters: {
            text: '={{ $json.snippet || $json.textPlain || $json.textHtml }}',
            options: {
              systemMessage: `You are a delivery tracking assistant. Your job is to:
1. Analyze the email content to extract delivery information (date, time, item description, tracking number, etc.)
2. Use the "Search Calendar Events" tool to check if an event for this delivery already exists on the calendar
3. If no matching event is found, use the "Create Calendar Event" tool to add the delivery to the calendar with all relevant details
4. Provide a summary of what action was taken

When searching the calendar, look for events around the delivery date/time. When creating events, use a clear title like "Delivery: [item description]" and include tracking information in the description.`
            }
          },
          subnodes: {
            model: languageModel({
              type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
              version: 1.3,
              config: {
                name: 'GPT-4o-mini',
                parameters: {
                  model: 'gpt-4o-mini'
                },
                credentials: {
                  openAiApi: newCredential('OpenAI Account')
                }
              }
            }),
            tools: [
              tool({
                type: '@n8n/n8n-nodes-langchain.toolWorkflow',
                version: 2.2,
                config: {
                  name: 'Search Calendar Events',
                  parameters: {
                    description: 'Searches Google Calendar for existing events. Input should be a JSON object with optional filters like timeMin (ISO date), timeMax (ISO date), and q (search query). Returns a list of matching calendar events.',
                    source: 'database',
                    workflowId: placeholder('Create a workflow with Google Calendar GetAll operation and paste its ID here'),
                    workflowInputs: '={{ { "timeMin": $fromAI("timeMin", "Start time for search (ISO format)", "string"), "timeMax": $fromAI("timeMax", "End time for search (ISO format)", "string"), "q": $fromAI("searchQuery", "Search query text", "string") } }}'
                  }
                }
              }),
              tool({
                type: '@n8n/n8n-nodes-langchain.toolWorkflow',
                version: 2.2,
                config: {
                  name: 'Create Calendar Event',
                  parameters: {
                    description: 'Creates a new event in Google Calendar. Input should be a JSON object with: summary (event title), description (event details), start (object with dateTime in ISO format), end (object with dateTime in ISO format). Returns the created event details.',
                    source: 'database',
                    workflowId: placeholder('Create a workflow with Google Calendar Create operation and paste its ID here'),
                    workflowInputs: '={{ { "summary": $fromAI("summary", "Event title/summary", "string"), "description": $fromAI("description", "Event description with delivery details", "string"), "startDateTime": $fromAI("startDateTime", "Start date and time (ISO format)", "string"), "endDateTime": $fromAI("endDateTime", "End date and time (ISO format)", "string") } }}'
                  }
                }
              })
            ]
          },
          position: [540, 300]
        }
      })
    )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });