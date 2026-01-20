return workflow('content-moderation', 'Content Moderation System')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'When Content Submitted',
        position: [240, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Prepare Content for Review',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'content',
                name: 'content',
                value: placeholder('User submitted content text'),
                type: 'string'
              },
              {
                id: 'userId',
                name: 'userId',
                value: placeholder('User ID who submitted content'),
                type: 'string'
              },
              {
                id: 'contentId',
                name: 'contentId',
                value: placeholder('Unique content ID'),
                type: 'string'
              },
              {
                id: 'submittedAt',
                name: 'submittedAt',
                value: '={{ $now.toISO() }}',
                type: 'string'
              }
            ]
          }
        },
        position: [540, 400]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.guardrails',
      version: 2,
      config: {
        name: 'AI Content Moderation',
        parameters: {
          operation: 'classify',
          text: '={{ $json.content }}',
          guardrails: {
            values: [
              {
                name: 'Hate Speech',
                description: 'Content containing hate speech, discrimination, or harassment based on race, religion, gender, sexual orientation, or other protected characteristics',
                threshold: 0.7
              },
              {
                name: 'Violence',
                description: 'Content promoting, glorifying, or depicting graphic violence, self-harm, or harm to others',
                threshold: 0.7
              },
              {
                name: 'Adult Content',
                description: 'Sexually explicit content, nudity, or adult material inappropriate for general audiences',
                threshold: 0.7
              },
              {
                name: 'Spam',
                description: 'Repetitive, promotional, or commercial spam content',
                threshold: 0.8
              },
              {
                name: 'Misinformation',
                description: 'Deliberately false or misleading information that could cause harm',
                threshold: 0.8
              },
              {
                name: 'Personal Information',
                description: 'Content containing private personal information like addresses, phone numbers, or financial data',
                threshold: 0.6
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
        position: [840, 400]
      }
    })
  )
  .then(
    ifBranch(
      [
        // True branch: Content is flagged (violates guardrails)
        node({
          type: 'n8n-nodes-base.set',
          version: 3.4,
          config: {
            name: 'Format Flagged Content Alert',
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
                    id: 'contentId',
                    name: 'contentId',
                    value: '={{ $json.contentId }}',
                    type: 'string'
                  },
                  {
                    id: 'userId',
                    name: 'userId',
                    value: '={{ $json.userId }}',
                    type: 'string'
                  },
                  {
                    id: 'content',
                    name: 'content',
                    value: '={{ $json.content }}',
                    type: 'string'
                  },
                  {
                    id: 'violations',
                    name: 'violations',
                    value: '={{ $json.guardrailResults }}',
                    type: 'object'
                  },
                  {
                    id: 'reviewUrl',
                    name: 'reviewUrl',
                    value: '=https://yourapp.com/moderation/review/{{ $json.contentId }}',
                    type: 'string'
                  },
                  {
                    id: 'alertMessage',
                    name: 'alertMessage',
                    value: '=⚠️ *Content Flagged for Review*\n\n*Content ID:* {{ $json.contentId }}\n*User ID:* {{ $json.userId }}\n*Submitted:* {{ $json.submittedAt }}\n\n*Violations Detected:*\n{{ $json.guardrailResults.map(r => `• ${r.name}: ${(r.score * 100).toFixed(0)}% confidence`).join("\\n") }}\n\n*Content Preview:*\n{{ $json.content.substring(0, 200) }}{{ $json.content.length > 200 ? "..." : "" }}\n\n<{{ $json.reviewUrl }}|Review Now>',
                    type: 'string'
                  }
                ]
              }
            },
            position: [1140, 280]
          }
        }),
        // False branch: Content is approved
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
                    id: 'contentId',
                    name: 'contentId',
                    value: '={{ $json.contentId }}',
                    type: 'string'
                  },
                  {
                    id: 'userId',
                    name: 'userId',
                    value: '={{ $json.userId }}',
                    type: 'string'
                  },
                  {
                    id: 'approvedAt',
                    name: 'approvedAt',
                    value: '={{ $now.toISO() }}',
                    type: 'string'
                  },
                  {
                    id: 'message',
                    name: 'message',
                    value: 'Content passed moderation checks',
                    type: 'string'
                  }
                ]
              }
            },
            position: [1140, 520]
          }
        })
      ],
      {
        name: 'Is Content Flagged?',
        version: 2.3,
        parameters: {
          conditions: {
            conditions: [
              {
                leftValue: '={{ $json.guardrailResults.some(r => r.triggered === true) }}',
                rightValue: true,
                operator: {
                  type: 'boolean',
                  operation: 'equals'
                }
              }
            ]
          }
        },
        position: [1140, 400]
      }
    )
  )
  .add(
    node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Notify Moderators (Slack/Webhook)',
        parameters: {
          authentication: 'none',
          method: 'POST',
          url: placeholder('Slack webhook URL or moderation system API endpoint'),
          sendBody: true,
          contentType: 'json',
          specifyBody: 'json',
          jsonBody: {
            text: '={{ $json.alertMessage }}',
            contentId: '={{ $json.contentId }}',
            userId: '={{ $json.userId }}',
            status: '={{ $json.status }}',
            violations: '={{ $json.violations }}',
            reviewUrl: '={{ $json.reviewUrl }}'
          }
        },
        position: [1440, 280]
      }
    })
  )
  .add(
    sticky(
      '## Content Moderation Workflow\n\n**Purpose:** Automatically review user-submitted content using AI guardrails\n\n**Process:**\n1. Content is submitted for review\n2. AI analyzes against 6 moderation categories\n3. Flagged content triggers moderator alerts\n4. Approved content passes through automatically\n\n**Guardrail Categories:**\n- Hate Speech (70% threshold)\n- Violence (70% threshold)\n- Adult Content (70% threshold)\n- Spam (80% threshold)\n- Misinformation (80% threshold)\n- Personal Information (60% threshold)',
      {
        color: 4,
        position: [240, 80],
        width: 400,
        height: 180
      }
    )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });