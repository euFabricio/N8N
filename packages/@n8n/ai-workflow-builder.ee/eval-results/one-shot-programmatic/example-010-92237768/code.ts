return workflow('content-moderation', 'Content Moderation System')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'When Content Submitted',
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.guardrails',
      version: 2,
      config: {
        name: 'Review Content',
        parameters: {
          operation: 'classify',
          text: placeholder('User submitted content to review'),
          guardrails: {
            values: [
              {
                name: 'Hate Speech',
                description: 'Content containing hate speech, discrimination, or harassment based on race, religion, gender, sexual orientation, or other protected characteristics',
                threshold: 0.7
              },
              {
                name: 'Violence',
                description: 'Content depicting or promoting violence, gore, or harm to individuals or groups',
                threshold: 0.7
              },
              {
                name: 'Sexual Content',
                description: 'Explicit sexual content, nudity, or sexually suggestive material inappropriate for general audiences',
                threshold: 0.7
              },
              {
                name: 'Spam',
                description: 'Repetitive, promotional, or commercial content that appears to be spam or unsolicited advertising',
                threshold: 0.8
              },
              {
                name: 'Misinformation',
                description: 'False or misleading information that could cause harm or spread disinformation',
                threshold: 0.75
              },
              {
                name: 'Personal Information',
                description: 'Content containing private personal information like addresses, phone numbers, or financial data',
                threshold: 0.8
              }
            ]
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4o-mini',
                options: {
                  temperature: 0.2
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          })
        },
        position: [540, 300]
      }
    })
  )
  .then(
    ifBranch(
      [
        // True branch: Content is flagged (violations detected)
        node({
          type: 'n8n-nodes-base.set',
          version: 3.4,
          config: {
            name: 'Format Flagged Content',
            parameters: {
              mode: 'manual',
              assignments: {
                assignments: [
                  {
                    id: 'status',
                    name: 'status',
                    value: 'FLAGGED',
                    type: 'string'
                  },
                  {
                    id: 'violations',
                    name: 'violations',
                    value: '={{ $json.violations }}',
                    type: 'array'
                  },
                  {
                    id: 'content',
                    name: 'content',
                    value: '={{ $json.input }}',
                    type: 'string'
                  },
                  {
                    id: 'timestamp',
                    name: 'timestamp',
                    value: '={{ $now.toISO() }}',
                    type: 'string'
                  },
                  {
                    id: 'severity',
                    name: 'severity',
                    value: '={{ $json.violations.length > 2 ? "HIGH" : $json.violations.length > 1 ? "MEDIUM" : "LOW" }}',
                    type: 'string'
                  }
                ]
              }
            },
            position: [1040, 200]
          }
        })
        .then(
          node({
            type: 'n8n-nodes-base.httpRequest',
            version: 4.3,
            config: {
              name: 'Notify Moderators',
              parameters: {
                method: 'POST',
                url: placeholder('Webhook URL for moderator notifications (e.g., Slack, Discord, or custom endpoint)'),
                sendBody: true,
                contentType: 'json',
                specifyBody: 'json',
                jsonBody: {
                  alert_type: 'content_moderation',
                  status: '={{ $json.status }}',
                  severity: '={{ $json.severity }}',
                  violations: '={{ $json.violations }}',
                  content_preview: '={{ $json.content.substring(0, 200) }}...',
                  timestamp: '={{ $json.timestamp }}',
                  message: '🚨 Content flagged for moderation review'
                }
              },
              position: [1340, 200]
            }
          })
        ),
        // False branch: Content is clean (no violations)
        node({
          type: 'n8n-nodes-base.set',
          version: 3.4,
          config: {
            name: 'Mark as Approved',
            parameters: {
              mode: 'manual',
              assignments: {
                assignments: [
                  {
                    id: 'status',
                    name: 'status',
                    value: 'APPROVED',
                    type: 'string'
                  },
                  {
                    id: 'content',
                    name: 'content',
                    value: '={{ $json.input }}',
                    type: 'string'
                  },
                  {
                    id: 'timestamp',
                    name: 'timestamp',
                    value: '={{ $now.toISO() }}',
                    type: 'string'
                  },
                  {
                    id: 'message',
                    name: 'message',
                    value: 'Content passed all moderation checks',
                    type: 'string'
                  }
                ]
              }
            },
            position: [1040, 400]
          }
        })
      ],
      {
        name: 'Content Flagged?',
        parameters: {
          conditions: {
            options: {
              caseSensitive: true,
              leftValue: '',
              typeValidation: 'strict'
            },
            conditions: [
              {
                leftValue: '={{ $json.violations }}',
                rightValue: '',
                operator: {
                  type: 'array',
                  operation: 'notEmpty'
                }
              }
            ]
          }
        },
        position: [840, 300]
      }
    )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });