return workflow('reply-triage', 'Reply Triage')
  .add(
    trigger({
      type: 'n8n-nodes-base.gmailTrigger',
      version: 1.3,
      config: {
        name: 'Gmail Trigger',
        parameters: {
          pollTimes: {
            item: [{ mode: 'everyMinute' }]
          },
          event: 'messageReceived',
          simple: false
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail OAuth2')
        },
        position: [240, 300]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.hubspot',
      version: 2.2,
      config: {
        name: 'Find Contact',
        parameters: {
          resource: 'contact',
          operation: 'search',
          returnAll: false,
          limit: 1,
          filterGroupsUi: {
            filterGroupsValues: [
              {
                filtersUi: {
                  filterValues: [
                    {
                      propertyName: 'email',
                      type: 'string',
                      operator: 'EQ',
                      value: '={{ $json.payload.headers.from }}'
                    }
                  ]
                }
              }
            ]
          }
        },
        credentials: {
          hubspotOAuth2Api: newCredential('HubSpot OAuth2')
        },
        position: [540, 300]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.openAi',
      version: 2.1,
      config: {
        name: 'Classify Email Intent',
        parameters: {
          resource: 'text',
          operation: 'response',
          modelId: { __rl: true, mode: 'list', value: 'gpt-4o-mini' },
          responses: {
            values: [
              {
                type: 'text',
                role: 'system',
                content: 'You are an email classification assistant. Analyze the email content and classify the sender\'s intent into exactly one of these categories: INTERESTED, NOT_INTERESTED, or QUESTION. Respond with ONLY the category name, nothing else.'
              },
              {
                type: 'text',
                role: 'user',
                content: '={{ $json.payload.parts[0].body.data }}'
              }
            ]
          },
          simplify: true
        },
        credentials: {
          openAiApi: newCredential('OpenAI')
        },
        position: [840, 300]
      }
    }))
    .then(switchCase([
      // Output 0: INTERESTED - Create HubSpot Task
      node({
        type: 'n8n-nodes-base.hubspot',
        version: 2.2,
        config: {
          name: 'Create Sales Task',
          parameters: {
            resource: 'engagement',
            operation: 'create',
            type: 'task',
            metadata: {
              body: '={{ "Follow up with interested lead: " + $(\'Gmail Trigger\').item.json.payload.headers.subject }}',
              subject: 'Follow up on email inquiry',
              status: 'NOT_STARTED'
            },
            additionalFields: {
              associations: {
                associationsValues: [
                  {
                    associationType: 'contact',
                    id: '={{ $(\'Find Contact\').item.json.id }}'
                  }
                ]
              }
            }
          },
          credentials: {
            hubspotOAuth2Api: newCredential('HubSpot OAuth2')
          },
          position: [1440, 100]
        }
      }),
      // Output 1: NOT_INTERESTED - Update Contact Status
      node({
        type: 'n8n-nodes-base.hubspot',
        version: 2.2,
        config: {
          name: 'Update Contact Status',
          parameters: {
            resource: 'contact',
            operation: 'update',
            contactId: { __rl: true, mode: 'id', value: '={{ $(\'Find Contact\').item.json.id }}' },
            updateFields: {
              customPropertiesUi: {
                customPropertiesValues: [
                  {
                    property: 'hs_lead_status',
                    value: 'UNQUALIFIED'
                  }
                ]
              }
            }
          },
          credentials: {
            hubspotOAuth2Api: newCredential('HubSpot OAuth2')
          },
          position: [1440, 300]
        }
      }),
      // Output 2: QUESTION - Send to Slack
      node({
        type: 'n8n-nodes-base.slack',
        version: 2.4,
        config: {
          name: 'Send to Slack for Review',
          parameters: {
            resource: 'message',
            operation: 'post',
            select: 'channel',
            channelId: { __rl: true, mode: 'list', value: placeholder('Slack channel ID for questions') },
            messageType: 'text',
            text: '={{ "📧 New Question from: " + $(\'Gmail Trigger\').item.json.payload.headers.from + "\\n\\nSubject: " + $(\'Gmail Trigger\').item.json.payload.headers.subject + "\\n\\nBody: " + $(\'Gmail Trigger\').item.json.payload.parts[0].body.data }}'
          },
          credentials: {
            slackOAuth2Api: newCredential('Slack OAuth2')
          },
          position: [1440, 500]
        }
      })
    ], {
      name: 'Route by Intent',
      parameters: {
        mode: 'rules',
        rules: {
          values: [
            {
              conditions: {
                options: {
                  caseSensitive: true,
                  leftValue: '',
                  typeValidation: 'strict'
                },
                conditions: [
                  {
                    leftValue: '={{ $json.message.content }}',
                    rightValue: 'INTERESTED',
                    operator: { type: 'string', operation: 'contains' }
                  }
                ]
              },
              outputIndex: 0
            },
            {
              conditions: {
                options: {
                  caseSensitive: true,
                  leftValue: '',
                  typeValidation: 'strict'
                },
                conditions: [
                  {
                    leftValue: '={{ $json.message.content }}',
                    rightValue: 'NOT_INTERESTED',
                    operator: { type: 'string', operation: 'contains' }
                  }
                ]
              },
              outputIndex: 1
            },
            {
              conditions: {
                options: {
                  caseSensitive: true,
                  leftValue: '',
                  typeValidation: 'strict'
                },
                conditions: [
                  {
                    leftValue: '={{ $json.message.content }}',
                    rightValue: 'QUESTION',
                    operator: { type: 'string', operation: 'contains' }
                  }
                ]
              },
              outputIndex: 2
            }
          ]
        },
        options: {}
      },
      position: [1140, 300]
    }))
  );