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
      name: 'Get Weekend Emails',
      parameters: {
        resource: 'message',
        operation: 'getAll',
        returnAll: false,
        limit: 100,
        simple: true,
        filters: {
          receivedAfter: '={{ $now.minus({ days: 2 }).toISO() }}' // Last 2 days (weekend)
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
4. Key topics or themes

Emails:
{{ $json.snippet }}
From: {{ $json.from }}
Subject: {{ $json.subject }}
Date: {{ $json.date }}

Provide a structured summary with:
- Total emails analyzed
- Action items list with priorities
- Important deadlines
- Key themes from the weekend emails`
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
                totalEmails: 15,
                actionItems: [
                  {
                    task: 'Review Q4 budget proposal',
                    priority: 'High',
                    deadline: '2024-01-15',
                    from: 'manager@company.com'
                  },
                  {
                    task: 'Schedule team meeting',
                    priority: 'Medium',
                    deadline: 'This week',
                    from: 'colleague@company.com'
                  }
                ],
                deadlines: [
                  {
                    task: 'Submit expense report',
                    date: '2024-01-10'
                  }
                ],
                keyThemes: [
                  'Budget planning',
                  'Team coordination',
                  'Client feedback'
                ]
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
<p><strong>Total Emails:</strong> {{ $json.output.totalEmails }}</p>

<h3>🎯 Action Items</h3>
<ul>
{{ $json.output.actionItems.map(item => '<li><strong>[' + item.priority + ']</strong> ' + item.task + (item.deadline ? ' - <em>Due: ' + item.deadline + '</em>' : '') + ' <small>(from: ' + item.from + ')</small></li>').join('\n') }}
</ul>

<h3>📅 Important Deadlines</h3>
<ul>
{{ $json.output.deadlines.map(d => '<li>' + d.task + ' - ' + d.date + '</li>').join('\n') }}
</ul>

<h3>💡 Key Themes</h3>
<ul>
{{ $json.output.keyThemes.map(theme => '<li>' + theme + '</li>').join('\n') }}
</ul>

<hr>
<p><small>Generated automatically by your Monday Morning Email Assistant</small></p>`
      },
      credentials: {
        gmailOAuth2: newCredential('Gmail Account')
      },
      position: [1140, 300]
    }
  }));