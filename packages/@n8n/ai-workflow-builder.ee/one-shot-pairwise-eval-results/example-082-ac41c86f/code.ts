return workflow('eval-1768906073670-o9ms5apkq', 'Reply Triage')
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
                      value: '={{ $json.payload.headers.find(h => h.name === "From").value.match(/<(.+)>/)?.[1] || $json.payload.headers.find(h => h.name === "From").value }}'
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
                content: '={{ "Email Subject: " + ($json.payload.headers.find(h => h.name === "Subject")?.value || "No subject") + "\\n\\nEmail Body: " + ($json.snippet || $json.payload.body?.data || "No content") }}'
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
              body: '={{ "Follow up with interested lead from email: " + $(\'Gmail Trigger\').item.json.payload.headers.find(h => h.name === "Subject")?.value }}',
              subject: '={{ "Follow up: " + $(\'Gmail Trigger\').item.json.payload.headers.find(h => h.name === "Subject")?.value }}',
              status: 'NOT_STARTED',
              taskType: 'EMAIL'
            },
            additionalFields: {
              associations: {
                contactIds: '={{ [$(\'Find Contact\').item.json.id] }}'
              }
            }
          },
          credentials: {
            hubspotOAuth2Api: newCredential('HubSpot OAuth2')
          },
          position: [1440, 100]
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
            operation: 'upsert',
            email: '={{ $(\'Gmail Trigger\').item.json.payload.headers.find(h => h.name === "From").value.match(/<(.+)>/)?.[1] || $(\'Gmail Trigger\').item.json.payload.headers.find(h => h.name === "From").value }}',
            additionalFields: {
              lifecyclestage: 'other',
              hs_lead_status: 'UNQUALIFIED'
            }
          },
          credentials: {
            hubspotOAuth2Api: newCredential('HubSpot OAuth2')
          },
          position: [1440, 300]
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
            channelId: { __rl: true, mode: 'list', value: placeholder('Select Slack channel for questions') },
            messageType: 'text',
            text: '={{ "📧 *New Question from Email*\\n\\n*From:* " + $(\'Gmail Trigger\').item.json.payload.headers.find(h => h.name === "From").value + "\\n*Subject:* " + $(\'Gmail Trigger\').item.json.payload.headers.find(h => h.name === "Subject")?.value + "\\n*Content:* " + ($(\'Gmail Trigger\').item.json.snippet || "See email for full content") + "\\n\\n_Needs human review_" }}'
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
                  caseSensitive: false,
                  leftValue: '',
                  typeValidation: 'strict'
                },
                conditions: [
                  {
                    leftValue: '={{ $json.message.content.toUpperCase().trim() }}',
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
                  caseSensitive: false,
                  leftValue: '',
                  typeValidation: 'strict'
                },
                conditions: [
                  {
                    leftValue: '={{ $json.message.content.toUpperCase().trim() }}',
                    rightValue: 'NOT_INTERESTED',
                    operator: { type: 'string', operation: 'equals' }
                  }
                ]
              },
              renameOutput: false
            },
            {
              conditions: {
                options: {
                  caseSensitive: false,
                  leftValue: '',
                  typeValidation: 'strict'
                },
                conditions: [
                  {
                    leftValue: '={{ $json.message.content.toUpperCase().trim() }}',
                    rightValue: 'QUESTION',
                    operator: { type: 'string', operation: 'equals' }
                  }
                ]
              },
              renameOutput: false
            }
          ]
        },
        fallbackOutput: 2
      },
      position: [1140, 300]
    }))
  );