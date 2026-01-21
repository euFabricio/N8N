return workflow('lead-automation', 'Lead Outreach Automation')
  // First trigger: Website form webhook
  .add(
    trigger({
      type: 'n8n-nodes-base.webhook',
      version: 2.1,
      config: {
        name: 'Website Form',
        parameters: {
          path: 'lead-form',
          httpMethod: 'POST',
          responseMode: 'onReceived'
        },
        position: [240, 200]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format Website Lead',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: 'email', name: 'email', value: '={{ $json.email }}', type: 'string' },
              { id: 'name', name: 'name', value: '={{ $json.name || "" }}', type: 'string' },
              { id: 'source', name: 'source', value: 'website', type: 'string' },
              { id: 'message', name: 'message', value: '={{ $json.message || "" }}', type: 'string' }
            ]
          }
        },
        position: [540, 200]
      }
    }))
  )
  // Second trigger: Gmail emails
  .add(
    trigger({
      type: 'n8n-nodes-base.gmailTrigger',
      version: 1.3,
      config: {
        name: 'Gmail Leads',
        parameters: {
          pollTimes: {
            item: [{ mode: 'everyMinute' }]
          },
          event: 'messageReceived',
          simple: true
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail OAuth2')
        },
        position: [240, 500]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format Email Lead',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: 'email', name: 'email', value: '={{ $json.from }}', type: 'string' },
              { id: 'name', name: 'name', value: '={{ $json.from }}', type: 'string' },
              { id: 'source', name: 'source', value: 'email', type: 'string' },
              { id: 'message', name: 'message', value: '={{ $json.snippet || $json.textPlain || "" }}', type: 'string' }
            ]
          }
        },
        position: [540, 500]
      }
    }))
  )
  // Merge both paths
  .then(merge([
    node({ type: 'n8n-nodes-base.noOp', version: 1, config: { name: 'Website Path', position: [840, 200] } }),
    node({ type: 'n8n-nodes-base.noOp', version: 1, config: { name: 'Email Path', position: [840, 500] } })
  ], {
    mode: 'append',
    name: 'Merge Leads',
    parameters: { mode: 'append' },
    position: [1140, 350]
  }))
  // Send brochure email
  .then(node({
    type: 'n8n-nodes-base.gmail',
    version: 2.2,
    config: {
      name: 'Send Brochure',
      parameters: {
        resource: 'message',
        operation: 'send',
        sendTo: '={{ $json.email }}',
        subject: 'Thank you for your interest!',
        emailType: 'html',
        message: `<p>Hi {{ $json.name }},</p>
<p>Thank you for reaching out! We're excited to share our brochure with you.</p>
<p>You can view it here: ${placeholder('Brochure URL (e.g., https://example.com/brochure.pdf)')}</p>
<p>We'll be in touch soon to schedule a meeting.</p>
<p>Best regards,<br>Your Team</p>`,
        options: {}
      },
      credentials: {
        gmailOAuth2: newCredential('Gmail OAuth2')
      },
      position: [1440, 350]
    }
  }))
  // AI Agent to schedule meeting
  .then(node({
    type: '@n8n/n8n-nodes-langchain.agent',
    version: 3.1,
    config: {
      name: 'Schedule Meeting Agent',
      parameters: {
        text: `You are a meeting scheduling assistant. A new lead has contacted us:

Name: {{ $json.name }}
Email: {{ $json.email }}
Source: {{ $json.source }}
Message: {{ $json.message }}

Please schedule a 30-minute meeting with this lead for next week at a convenient time (suggest 2-3 PM on a weekday). Use the Google Calendar tool to create the event. Include the lead's email as an attendee.`,
        options: {
          systemMessage: 'You are a helpful assistant that schedules meetings using Google Calendar. Always confirm the meeting details after creating it.'
        }
      },
      subnodes: {
        model: languageModel({
          type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
          version: 1.3,
          config: {
            name: 'OpenAI GPT-4',
            parameters: {
              model: 'gpt-4',
              options: { temperature: 0.3 }
            },
            credentials: {
              openAiApi: newCredential('OpenAI API')
            }
          }
        }),
        tools: [
          tool({
            type: '@n8n/n8n-nodes-langchain.toolWorkflow',
            version: 2.2,
            config: {
              name: 'Google Calendar Tool',
              parameters: {
                description: 'Creates a new event in Google Calendar. Input should be a JSON object with: summary (event title), startDateTime (ISO format), endDateTime (ISO format), attendeeEmail (email of attendee).',
                source: 'parameter',
                workflowInputs: 'summary, startDateTime, endDateTime, attendeeEmail',
                workflowJson: {
                  nodes: [
                    {
                      type: 'n8n-nodes-base.executeWorkflowTrigger',
                      name: 'When called',
                      position: [0, 0]
                    },
                    {
                      type: 'n8n-nodes-base.googleCalendar',
                      name: 'Create Calendar Event',
                      parameters: {
                        resource: 'event',
                        operation: 'create',
                        calendar: { mode: 'list', value: 'primary' },
                        additionalFields: {
                          start: '={{ $json.startDateTime }}',
                          end: '={{ $json.endDateTime }}',
                          summary: '={{ $json.summary }}',
                          attendees: '={{ $json.attendeeEmail }}'
                        }
                      },
                      credentials: {
                        googleCalendarOAuth2Api: newCredential('Google Calendar OAuth2')
                      },
                      position: [200, 0]
                    }
                  ],
                  connections: {}
                }
              }
            }
          })
        ]
      },
      position: [1740, 350]
    }
  }))
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });