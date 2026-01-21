return workflow('email-summary-automation', 'Monday Morning Email Summary')
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Every Monday Morning',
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
          simple: false, // Explicitly disabled to get full email body
          filters: {
            receivedAfter: '={{ $now.minus({ days: 3 }).toISO() }}' // Last 3 days (weekend)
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
        name: 'Analyze Emails with GPT-4o-mini',
        parameters: {
          text: '={{ "Please analyze the following emails and provide a structured summary with action items and priorities.\n\nEmails:\n" + $json.subjects.map((subject, i) => `\n${i+1}. Subject: ${subject}\n   From: ${$json.senders[i]}\n   Body: ${$json.emailBodies[i]}\n`).join("") }}',
          hasOutputParser: false,
          options: {
            systemMessage: 'You are an executive assistant that analyzes emails and creates structured summaries. For each set of emails provided, you should:\n\n1. Create a brief summary of each email based on the subject, sender, and email body\n2. Identify key themes and topics across all emails\n3. Extract actionable items that require follow-up\n4. Prioritize action items as High, Medium, or Low priority\n5. Format your response in a clear, structured manner with sections for:\n   - Executive Summary\n   - Email Summaries (one paragraph per email)\n   - Action Items (with priority levels)\n   - Recommended Next Steps'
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
                  temperature: 0.7,
                  maxTokens: 2000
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
          subject: '📧 Monday Morning Email Summary - {{ $now.toFormat("MMM dd, yyyy") }}',
          emailType: 'html',
          message: '={{ "<html><body><h2>Weekly Email Summary</h2><div style=\\"font-family: Arial, sans-serif; line-height: 1.6;\\">" + $json.output.replace(/\\n/g, "<br>") + "</div><hr><p style=\\"color: #666; font-size: 12px;\\">Generated automatically by your Monday Morning Email Summary workflow</p></body></html>" }}',
          options: {}
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail Account')
        },
        position: [1440, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });