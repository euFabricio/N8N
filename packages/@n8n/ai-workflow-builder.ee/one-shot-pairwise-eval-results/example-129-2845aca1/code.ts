return workflow('lead-automation', 'Lead Outreach & Meeting Scheduler')
  .add(
    trigger({
      type: 'n8n-nodes-base.webhook',
      version: 2.1,
      config: {
        name: 'Receive Lead',
        parameters: {
          path: 'new-lead',
          httpMethod: 'POST',
          responseMode: 'onReceived'
        },
        position: [240, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Extract Lead Data',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'leadName', value: '={{ $json.body.name }}', type: 'string' },
              { id: '2', name: 'leadEmail', value: '={{ $json.body.email }}', type: 'string' },
              { id: '3', name: 'leadCompany', value: '={{ $json.body.company }}', type: 'string' },
              { id: '4', name: 'leadInterest', value: '={{ $json.body.interest }}', type: 'string' },
              { id: '5', name: 'leadMessage', value: '={{ $json.body.message }}', type: 'string' }
            ]
          }
        },
        position: [540, 400]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Analyze Lead & Select Brochure',
        parameters: {
          text: 'Based on the lead information provided, analyze their interest area and company details to determine which brochure would be most relevant. Return ONLY the brochure category as one word: "enterprise", "startup", "ecommerce", or "general". Lead Interest: {{ $json.leadInterest }}. Company: {{ $json.leadCompany }}. Message: {{ $json.leadMessage }}',
          options: {
            systemMessage: 'You are a sales assistant that categorizes leads. Analyze the lead\'s interest, company size, and message to determine the best brochure category. Return only one of these exact words: enterprise, startup, ecommerce, or general.'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4',
                options: {
                  temperature: 0.3
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          })
        },
        position: [840, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Map Brochure URLs',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'brochureCategory', value: '={{ $json.output.toLowerCase().trim() }}', type: 'string' },
              { id: '2', name: 'brochureUrl', value: '={{ $json.output.toLowerCase().trim() === "enterprise" ? "https://yourcompany.com/brochures/enterprise.pdf" : $json.output.toLowerCase().trim() === "startup" ? "https://yourcompany.com/brochures/startup.pdf" : $json.output.toLowerCase().trim() === "ecommerce" ? "https://yourcompany.com/brochures/ecommerce.pdf" : "https://yourcompany.com/brochures/general.pdf" }}', type: 'string' },
              { id: '3', name: 'leadName', value: '={{ $(\'Extract Lead Data\').item.json.leadName }}', type: 'string' },
              { id: '4', name: 'leadEmail', value: '={{ $(\'Extract Lead Data\').item.json.leadEmail }}', type: 'string' },
              { id: '5', name: 'leadCompany', value: '={{ $(\'Extract Lead Data\').item.json.leadCompany }}', type: 'string' }
            ]
          }
        },
        position: [1140, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.emailSend',
      version: 2.1,
      config: {
        name: 'Send Brochure Email',
        parameters: {
          fromEmail: placeholder('Your company email (e.g., sales@yourcompany.com)'),
          toEmail: '={{ $json.leadEmail }}',
          subject: 'Thank you for your interest, {{ $json.leadName }}!',
          emailFormat: 'html',
          html: '<p>Hi {{ $json.leadName }},</p><p>Thank you for reaching out to us! We\'re excited to learn more about {{ $json.leadCompany }} and how we can help.</p><p>Based on your interest, we\'ve prepared a tailored brochure for you. You can download it here:</p><p><a href="{{ $json.brochureUrl }}">Download Your Brochure</a></p><p>I\'d love to schedule a meeting to discuss your needs in more detail. Please check your calendar for a meeting invitation.</p><p>Looking forward to connecting!</p><p>Best regards,<br>Your Sales Team</p>',
          options: {
            allowUnauthorizedCerts: false
          }
        },
        credentials: {
          smtp: newCredential('SMTP Email Account')
        },
        position: [1440, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.googleCalendar',
      version: 1.3,
      config: {
        name: 'Create Meeting',
        parameters: {
          resource: 'event',
          operation: 'create',
          calendar: { mode: 'list', value: placeholder('Your Google Calendar ID') },
          useDefaultReminders: true,
          additionalFields: {
            start: '={{ $now.plus(2, "days").set({ hour: 14, minute: 0 }).toISO() }}',
            end: '={{ $now.plus(2, "days").set({ hour: 15, minute: 0 }).toISO() }}',
            summary: 'Discovery Call - {{ $(\'Map Brochure URLs\').item.json.leadCompany }}',
            description: 'Initial discovery call with {{ $(\'Map Brochure URLs\').item.json.leadName }} from {{ $(\'Map Brochure URLs\').item.json.leadCompany }}',
            attendees: '{{ $(\'Map Brochure URLs\').item.json.leadEmail }}',
            sendUpdates: 'all',
            conferenceDataVersion: 1
          }
        },
        credentials: {
          googleCalendarOAuth2Api: newCredential('Google Calendar OAuth2')
        },
        position: [1740, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Summary',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: '1', name: 'status', value: 'success', type: 'string' },
              { id: '2', name: 'leadName', value: '={{ $(\'Map Brochure URLs\').item.json.leadName }}', type: 'string' },
              { id: '3', name: 'brochureSent', value: '={{ $(\'Map Brochure URLs\').item.json.brochureCategory }}', type: 'string' },
              { id: '4', name: 'meetingScheduled', value: '={{ $json.htmlLink }}', type: 'string' },
              { id: '5', name: 'message', value: 'Lead processed successfully. Brochure sent and meeting scheduled.', type: 'string' }
            ]
          }
        },
        position: [2040, 400]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });