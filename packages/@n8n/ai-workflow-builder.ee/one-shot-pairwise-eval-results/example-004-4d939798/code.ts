return workflow('gmail-delivery-calendar', 'Gmail Delivery to Calendar Automation')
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
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Delivery Calendar Agent',
        parameters: {
          text: `Email Subject: {{ $json.subject }}\n\nEmail Body: {{ $json.textPlain || $json.textHtml }}\n\nEmail Date: {{ $json.date }}`,
          options: {
            systemMessage: `You are a delivery tracking assistant. Your job is to:\n\n1. Analyze the email content to extract delivery information including:\n   - Delivery date and time\n   - Item/package description\n   - Tracking number (if available)\n   - Delivery company/carrier\n   - Any special instructions\n\n2. Use the "Search Calendar Events" tool to check if an event for this delivery already exists in Google Calendar. Search using the delivery date and item description.\n\n3. If no matching event is found, use the "Create Calendar Event" tool to add the delivery to the calendar with:\n   - Title format: "Delivery: [item description]"\n   - Include tracking number, carrier, and any special instructions in the description\n   - Set appropriate start and end times based on the delivery window\n\n4. Always search the calendar first before creating a new event to avoid duplicates.\n\nProvide a summary of what action you took.`
          }
        },
        subnodes: {
          model: languageModel({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'GPT-4o-mini Model',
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
              type: '@n8n/n8n-nodes-langchain.toolWorkflow',
              version: 2.2,
              config: {
                name: 'Search Calendar Events',
                parameters: {
                  description: 'Search for existing events in Google Calendar within the next 60 days. Provide keywords to search for (e.g., delivery date, item name, tracking number). Returns a list of matching events.',
                  source: 'parameter',
                  workflowInputs: '{{ { "searchQuery": $fromAI("searchQuery", "Keywords to search for in calendar events", "string") } }}',
                  workflowJson: {
                    nodes: [
                      {
                        parameters: {},
                        name: 'Execute Workflow Trigger',
                        type: 'n8n-nodes-base.executeWorkflowTrigger',
                        typeVersion: 1,
                        position: [240, 300],
                        id: 'search-trigger'
                      },
                      {
                        parameters: {
                          resource: 'event',
                          operation: 'getAll',
                          calendar: { __rl: true, mode: 'list', value: 'primary' },
                          returnAll: false,
                          limit: 20,
                          options: {
                            query: '={{ $json.searchQuery }}',
                            timeMin: '={{ $now.toISO() }}',
                            timeMax: '={{ $now.plus(60, "days").toISO() }}'
                          }
                        },
                        name: 'Search Google Calendar',
                        type: 'n8n-nodes-base.googleCalendar',
                        typeVersion: 1.3,
                        position: [460, 300],
                        id: 'search-calendar',
                        credentials: {
                          googleCalendarOAuth2Api: { name: 'Google Calendar', id: placeholder('Google Calendar credential ID') }
                        }
                      }
                    ],
                    connections: {
                      'Execute Workflow Trigger': { main: [[{ node: 'Search Google Calendar', type: 'main', index: 0 }]] }
                    }
                  }
                }
              }
            }),
            tool({
              type: '@n8n/n8n-nodes-langchain.toolWorkflow',
              version: 2.2,
              config: {
                name: 'Create Calendar Event',
                parameters: {
                  description: 'Create a new delivery event in Google Calendar. Provide the event title, description with delivery details, start date/time, and end date/time in ISO 8601 format.',
                  source: 'parameter',
                  workflowInputs: '{{ { "title": $fromAI("title", "Event title", "string"), "description": $fromAI("description", "Event description with delivery details", "string"), "startDateTime": $fromAI("startDateTime", "Start date/time in ISO format", "string"), "endDateTime": $fromAI("endDateTime", "End date/time in ISO format", "string") } }}',
                  workflowJson: {
                    nodes: [
                      {
                        parameters: {},
                        name: 'Execute Workflow Trigger',
                        type: 'n8n-nodes-base.executeWorkflowTrigger',
                        typeVersion: 1,
                        position: [240, 300],
                        id: 'create-trigger'
                      },
                      {
                        parameters: {
                          resource: 'event',
                          operation: 'create',
                          calendar: { __rl: true, mode: 'list', value: 'primary' },
                          useDefaultReminders: true,
                          additionalFields: {
                            summary: '={{ $json.title }}',
                            description: '={{ $json.description }}',
                            start: { dateTime: '={{ $json.startDateTime }}' },
                            end: { dateTime: '={{ $json.endDateTime }}' }
                          }
                        },
                        name: 'Create Google Calendar Event',
                        type: 'n8n-nodes-base.googleCalendar',
                        typeVersion: 1.3,
                        position: [460, 300],
                        id: 'create-event',
                        credentials: {
                          googleCalendarOAuth2Api: { name: 'Google Calendar', id: placeholder('Google Calendar credential ID') }
                        }
                      }
                    ],
                    connections: {
                      'Execute Workflow Trigger': { main: [[{ node: 'Create Google Calendar Event', type: 'main', index: 0 }]] }
                    }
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