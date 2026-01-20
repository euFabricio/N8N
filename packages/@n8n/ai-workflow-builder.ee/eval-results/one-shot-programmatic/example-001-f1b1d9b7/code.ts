return workflow('weekend-email-summary', 'Weekend Email Summary Report')
  .add(trigger({
    type: 'n8n-nodes-base.scheduleTrigger',
    version: 1.3,
    config: {
      name: 'Every Monday 9 AM',
      parameters: {
        rule: {
          interval: [{
            field: 'weeks',
            weeksInterval: 1,
            triggerAtDay: [1], // Monday
            triggerAtHour: 9,
            triggerAtMinute: 0
          }]
        }
      },
      position: [240, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.gmail',
    version: 2.2,
    config: {
      name: 'Fetch Weekend Emails',
      parameters: {
        resource: 'message',
        operation: 'getAll',
        returnAll: false,
        limit: 50,
        simple: true,
        filters: {
          receivedAfter: '={{ $now.minus({ days: 2 }).toISO() }}', // Last 2 days (weekend)
          includeSpamTrash: false
        },
        options: {
          attachments: 'attachment_'
        }
      },
      credentials: {
        gmailOAuth2: newCredential('Gmail Account')
      },
      position: [540, 300]
    }
  }))
  .then(node({
    type: '@n8n/n8n-nodes-langchain.agent',
    version: 3.1,
    config: {
      name: 'Analyze and Summarize Emails',
      parameters: {
        text: `Analyze the following weekend emails and create a comprehensive summary report.

For each email, extract:
- Sender
- Subject
- Key points or action items
- Priority level (High/Medium/Low)

Then provide:
1. Executive Summary (2-3 sentences)
2. Categorized list of emails by priority
3. Action items that need attention
4. Any urgent matters requiring immediate response

Emails to analyze:
{{ $json }}`,
        hasOutputParser: false,
        options: {
          systemMessage: 'You are an executive assistant who specializes in email triage and summarization. Be concise, clear, and highlight what matters most.'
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
      position: [840, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.set',
    version: 3.4,
    config: {
      name: 'Format Report',
      parameters: {
        mode: 'manual',
        assignments: {
          assignments: [
            {
              id: 'summary',
              name: 'summary',
              value: '={{ $json.output }}',
              type: 'string'
            },
            {
              id: 'reportDate',
              name: 'reportDate',
              value: '={{ $now.toFormat("MMMM dd, yyyy") }}',
              type: 'string'
            },
            {
              id: 'emailCount',
              name: 'emailCount',
              value: '={{ $input.all().length }}',
              type: 'number'
            }
          ]
        }
      },
      position: [1140, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.emailSend',
    version: 2.1,
    config: {
      name: 'Send Summary Report',
      parameters: {
        resource: 'email',
        operation: 'send',
        fromEmail: placeholder('Your email address (e.g., assistant@company.com)'),
        toEmail: placeholder('Recipient email address'),
        subject: '📧 Weekend Email Summary - {{ $json.reportDate }}',
        emailFormat: 'html',
        html: `<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .header { background-color: #4CAF50; color: white; padding: 20px; text-align: center; }
    .content { padding: 20px; }
    .stats { background-color: #f4f4f4; padding: 15px; margin: 20px 0; border-radius: 5px; }
    .summary { white-space: pre-wrap; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Weekend Email Summary</h1>
    <p>{{ $json.reportDate }}</p>
  </div>
  <div class="content">
    <div class="stats">
      <strong>📊 Total Emails Processed:</strong> {{ $json.emailCount }}
    </div>
    <div class="summary">
      {{ $json.summary }}
    </div>
  </div>
</body>
</html>`,
        options: {}
      },
      credentials: {
        smtp: newCredential('SMTP Email Account')
      },
      position: [1440, 300]
    }
  }))
  .settings({
    timezone: 'America/New_York'
  });