return workflow('eval-1768904907246-vgtmvtk7m', 'Reply Triage')
  .add(
    trigger({
      type: 'n8n-nodes-base.gmailTrigger',
      version: 1.3,
      config: {
        name: 'Gmail Trigger',
        parameters: {
          event: 'messageReceived',
          simple: true
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail OAuth2')
        },
        position: [240, 300]
      }
    })
  )
  .then(
    node({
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
    })
  )
  .then(
    node({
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
                content: 'You are an email classification assistant. Analyze the email content and classify the sender\'s intent as exactly one of these three categories: INTERESTED, NOT_INTERESTED, or QUESTION. Respond with ONLY the category name, nothing else.'
              },
              {
                type: 'text',
                role: 'user',
                content: '={{ $json.snippet || $json.textPlain || $json.textHtml }}'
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
    })
  )
  .then(
    switchCase([
      // Case 0: INTERESTED - Create task for sales rep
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
              body: '={{ "Follow up with interested lead from email: " + $node["Gmail Trigger"].json.subject }}',
              subject: '={{ "Follow up: " + $node["Gmail Trigger"].json.subject }}',
              status: 'NOT_STARTED',
              forObjectType: 'CONTACT'
            },
            additionalFields: {
              associations: {
                associatedContactIds: ['={{ $node["Find Contact"].json.id }}']
              }
            }
          },
          credentials: {
            hubspotOAuth2Api: newCredential('HubSpot OAuth2')
          },
          position: [1240, 100]
        }
      }),
      // Case 1: NOT_INTERESTED - Update contact status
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
          position: [1240, 300]
        }
      }),
      // Case 2: QUESTION - Send to Slack for review
      node({
        type: 'n8n-nodes-base.slack',
        version: 2.4,
        config: {
          name: 'Send to Slack',
          parameters: {
            resource: 'message',
            operation: 'post',
            select: 'channel',
            channelId: { __rl: true, mode: 'list', value: placeholder('Slack channel ID for questions') },
            messageType: 'text',
            text: '={{ "📧 *Question from:* " + $node["Gmail Trigger"].json.from + "\\n*Subject:* " + $node["Gmail Trigger"].json.subject + "\\n*Email:* " + ($node["Gmail Trigger"].json.snippet || $node["Gmail Trigger"].json.textPlain) }}'
          },
          credentials: {
            slackOAuth2Api: newCredential('Slack OAuth2')
          },
          position: [1240, 500]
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
                conditions: [
                  {
                    leftValue: '={{ $json.message.content.toUpperCase().trim() }}',
                    rightValue: 'INTERESTED',
                    operator: { type: 'string', operation: 'equals' }
                  }
                ]
              },
              outputIndex: 0
            },
            {
              conditions: {
                conditions: [
                  {
                    leftValue: '={{ $json.message.content.toUpperCase().trim() }}',
                    rightValue: 'NOT_INTERESTED',
                    operator: { type: 'string', operation: 'equals' }
                  }
                ]
              },
              outputIndex: 1
            },
            {
              conditions: {
                conditions: [
                  {
                    leftValue: '={{ $json.message.content.toUpperCase().trim() }}',
                    rightValue: 'QUESTION',
                    operator: { type: 'string', operation: 'equals' }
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
    })
  );