return workflow('eval-1768906485772-dcon78ie1', 'Reply Triage')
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
          authentication: 'oAuth2',
          event: 'messageReceived',
          simple: true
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
                      value: '={{ $json.from }}'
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
        name: 'Classify Intent',
        parameters: {
          resource: 'text',
          operation: 'response',
          modelId: { __rl: true, mode: 'list', value: 'gpt-4o-mini' },
          responses: {
            values: [
              {
                type: 'text',
                role: 'system',
                content: 'You are an email classifier. Analyze the email and respond with ONLY one word: INTERESTED, NOT_INTERESTED, or QUESTION. INTERESTED means the sender wants to buy or engage. NOT_INTERESTED means they want to unsubscribe or are not interested. QUESTION means they have a question that needs human review.'
              },
              {
                type: 'text',
                role: 'user',
                content: '={{ $json.body }}'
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
      // Output 0: INTERESTED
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
              body: '={{ "Follow up with " + $node["Find Contact"].json.properties.email + " - they expressed interest" }}',
              subject: 'Follow up on interested lead',
              status: 'NOT_STARTED'
            },
            additionalFields: {
              associations: {
                contactIds: ['={{ $node["Find Contact"].json.id }}']
              }
            }
          },
          credentials: {
            hubspotOAuth2Api: newCredential('HubSpot OAuth2')
          },
          position: [1140, 100]
        }
      }),
      // Output 1: NOT_INTERESTED
      node({
        type: 'n8n-nodes-base.hubspot',
        version: 2.2,
        config: {
          name: 'Update Contact Status',
          parameters: {
            resource: 'contact',
            operation: 'update',
            contactId: { __rl: true, mode: 'id', value: '={{ $node["Find Contact"].json.id }}' },
            updateFields: {
              customPropertiesUi: {
                customPropertiesValues: [
                  {
                    property: 'lifecyclestage',
                    value: 'other'
                  }
                ]
              }
            }
          },
          credentials: {
            hubspotOAuth2Api: newCredential('HubSpot OAuth2')
          },
          position: [1140, 300]
        }
      }),
      // Output 2: QUESTION (fallback)
      node({
        type: 'n8n-nodes-base.slack',
        version: 2.4,
        config: {
          name: 'Send to Slack',
          parameters: {
            resource: 'message',
            operation: 'post',
            select: 'channel',
            channelId: { __rl: true, mode: 'list', value: placeholder('Select Slack channel for questions') },
            messageType: 'text',
            text: '={{ "📧 New question from " + $node["Gmail Trigger"].json.from + "\\n\\n" + $node["Gmail Trigger"].json.body }}'
          },
          credentials: {
            slackOAuth2Api: newCredential('Slack OAuth2')
          },
          position: [1140, 500]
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
                    leftValue: '={{ $json.message.content.trim().toUpperCase() }}',
                    rightValue: 'INTERESTED',
                    operator: { type: 'string', operation: 'equals' }
                  }
                ]
              },
              renameOutput: false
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
                    leftValue: '={{ $json.message.content.trim().toUpperCase() }}',
                    rightValue: 'NOT_INTERESTED',
                    operator: { type: 'string', operation: 'equals' }
                  }
                ]
              },
              renameOutput: false
            }
          ]
        },
        options: {
          fallbackOutput: 2
        }
      },
      position: [1140, 300]
    }))
  );