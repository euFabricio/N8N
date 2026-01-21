return workflow('monday-email-summary', 'Monday Morning Email Summary')
  .add(trigger({
    type: 'n8n-nodes-base.scheduleTrigger',
    version: 1.3,
    config: {
      name: 'Every Monday at 9 AM',
      parameters: {
        rule: {
          interval: [{
            field: 'weeks',
            weeksInterval: 1,
            triggerAtDay: [1],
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
      name: 'Get Weekend Emails',
      parameters: {
        resource: 'message',
        operation: 'getAll',
        returnAll: false,
        limit: 50,
        simple: true,
        filters: {
          receivedAfter: '={{ $now.minus({ days: 2 }).toISO() }}'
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
  }))
  .then(node({
    type: '@n8n/n8n-nodes-langchain.chainLlm',
    version: 1.9,
    config: {
      name: 'Analyze Emails with GPT-4o-mini',
      parameters: {
        promptType: 'define',
        text: `Analyze the following emails from the weekend and extract:
1. Action items that need to be done
2. Priority level (High/Medium/Low) for each action
3. Any deadlines mentioned
4. Key people involved

Emails:
{{ $json.snippet }}
From: {{ $json.from }}
Subject: {{ $json.subject }}
Date: {{ $json.date }}

Provide a structured summary with clear action items and priorities.`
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
              openAiApi: newCredential('OpenAI API')
            }
          }
        }),
        outputParser: outputParser({
          type: '@n8n/n8n-nodes-langchain.outputParserStructured',
          version: 1.3,
          config: {
            name: 'Structure Output',
            parameters: {
              jsonSchemaExample: {
                actionItems: [
                  {
                    task: 'Review quarterly report',
                    priority: 'High',
                    deadline: '2024-01-15',
                    people: ['John Doe'],
                    emailSubject: 'Q4 Report Review'
                  }
                ],
                summary: 'Brief overview of weekend emails'
              },
              autoFix: true
            }
          }
        })
      },
      position: [840, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.gmail',
    version: 2.2,
    config: {
      name: 'Send Summary Email',
      parameters: {
        resource: 'message',
        operation: 'send',
        sendTo: placeholder('Your email address'),
        subject: '📧 Monday Morning Email Summary - {{ $now.toFormat("MMM dd, yyyy") }}',
        emailType: 'html',
        message: `<h2>Weekend Email Summary</h2>
<p><strong>Analysis Date:</strong> {{ $now.toFormat("MMMM dd, yyyy") }}</p>

<h3>📋 Action Items</h3>
{{ $json.output.actionItems.map(item => 
  \`<div style="margin: 15px 0; padding: 10px; border-left: 4px solid \${item.priority === 'High' ? '#ff4444' : item.priority === 'Medium' ? '#ffaa00' : '#44ff44'}; background: #f5f5f5;">
    <strong>\${item.task}</strong><br>
    <span style="color: #666;">Priority: \${item.priority}</span><br>
    \${item.deadline ? \`<span style="color: #666;">Deadline: \${item.deadline}</span><br>\` : ''}
    \${item.people.length > 0 ? \`<span style="color: #666;">People: \${item.people.join(', ')}</span><br>\` : ''}
    <span style="color: #999; font-size: 0.9em;">From: \${item.emailSubject}</span>
  </div>\`
).join('') }}

<h3>📝 Summary</h3>
<p>{{ $json.output.summary }}</p>

<hr>
<p style="color: #999; font-size: 0.9em;">This summary was automatically generated from your weekend emails.</p>`
      },
      credentials: {
        gmailOAuth2: newCredential('Gmail Account')
      },
      position: [1140, 300]
    }
  }));