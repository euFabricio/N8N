return workflow('gmail-weekend-summary', 'Monday Morning Email Summary')
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Monday Morning Trigger',
        parameters: {
          rule: {
            interval: [
              {
                field: 'weeks',
                weeksInterval: 1,
                triggerAtDay: [1], // Monday
                triggerAtHour: 9, // 9 AM
                triggerAtMinute: 0
              }
            ]
          }
        },
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.gmail',
      version: 2.2,
      config: {
        name: 'Get Weekend Emails',
        parameters: {
          resource: 'message',
          operation: 'getAll',
          returnAll: false,
          limit: 50,
          simple: false, // Explicitly disable simplify to get full email body
          filters: {
            receivedAfter: '={{ $now.minus({ days: 3 }).toISO() }}' // Get emails from last 3 days (weekend)
          },
          options: {
            includeSpamTrash: false
          }
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail Account')
        },
        position: [540, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.aggregate',
      version: 1,
      config: {
        name: 'Aggregate Email Data',
        parameters: {
          aggregate: 'aggregateIndividualFields',
          fieldsToAggregate: {
            fieldToAggregate: [
              {
                fieldToAggregate: 'payload.headers.subject',
                renameField: true,
                outputFieldName: 'subjects'
              },
              {
                fieldToAggregate: 'payload.headers.from',
                renameField: true,
                outputFieldName: 'senders'
              },
              {
                fieldToAggregate: 'snippet',
                renameField: true,
                outputFieldName: 'emailBodies'
              }
            ]
          },
          include: 'specifiedFields',
          fieldsToInclude: 'subjects,senders,emailBodies'
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Analyze Emails with AI',
        parameters: {
          text: `Please analyze the following weekend emails and provide a structured summary with action items and priorities.

Emails to analyze:
{{ $json.subjects.map((subject, i) => \`\nEmail ${i + 1}:\nSubject: ${subject}\nFrom: ${$json.senders[i]}\nBody: ${$json.emailBodies[i]}\n---\`).join('\\n') }}

Please provide:
1. A brief summary of each email
2. Key action items extracted from all emails
3. Priority levels for each action item (High/Medium/Low)
4. Any deadlines or time-sensitive matters mentioned`,
          hasOutputParser: false,
          options: {
            systemMessage: 'You are an executive assistant who specializes in email triage and summarization. Your role is to read through multiple emails, identify key information, extract actionable items, and prioritize them based on urgency and importance. Always structure your responses clearly with numbered lists and clear priority indicators.'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'GPT-4o-mini',
              parameters: {
                model: 'gpt-4o-mini',
                options: {
                  temperature: 0.3 // Lower temperature for more focused, consistent summaries
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          })
        },
        position: [1140, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.gmail',
      version: 2.2,
      config: {
        name: 'Send Summary Email',
        parameters: {
          resource: 'message',
          operation: 'send',
          sendTo: placeholder('Your email address'),
          subject: '📧 Weekend Email Summary - {{ $now.toFormat("MMMM dd, yyyy") }}',
          emailType: 'html',
          message: `<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    h1 { color: #2c3e50; border-bottom: 3px solid #3498db; padding-bottom: 10px; }
    h2 { color: #34495e; margin-top: 25px; }
    .summary { background-color: #ecf0f1; padding: 15px; border-radius: 5px; margin: 15px 0; }
    .action-item { margin: 10px 0; padding: 10px; border-left: 4px solid #3498db; background-color: #f8f9fa; }
    .priority-high { border-left-color: #e74c3c; }
    .priority-medium { border-left-color: #f39c12; }
    .priority-low { border-left-color: #27ae60; }
    .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #bdc3c7; font-size: 0.9em; color: #7f8c8d; }
  </style>
</head>
<body>
  <h1>📧 Weekend Email Summary</h1>
  <p><strong>Generated:</strong> {{ $now.toFormat("MMMM dd, yyyy 'at' HH:mm") }}</p>
  
  <div class="summary">
    <h2>AI Analysis & Summary</h2>
    <div>{{ $json.output.replace(/\\n/g, '<br>') }}</div>
  </div>
  
  <div class="footer">
    <p>This summary was automatically generated by your n8n workflow.</p>
    <p>Total emails processed: {{ $('Aggregate Email Data').item.json.subjects.length }}</p>
  </div>
</body>
</html>`,
          options: {}
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail Account')
        },
        position: [1440, 300]
      }
    })
  );