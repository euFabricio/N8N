return workflow('daily-slack-summary', 'Daily Slack Channel Summary')
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Every Day at 9 AM',
        parameters: {
          rule: {
            interval: [{
              field: 'days',
              daysInterval: 1,
              triggerAtHour: 9,
              triggerAtMinute: 0
            }]
          }
        },
        position: [240, 300]
      }
    })
  )
  // Fetch messages from Channel 1
  .then(
    node({
      type: 'n8n-nodes-base.slack',
      version: 2.4,
      config: {
        name: 'Get Channel 1 Messages',
        parameters: {
          resource: 'channel',
          operation: 'history',
          channelId: { __rl: true, mode: 'list', value: placeholder('Select first Slack channel') },
          returnAll: false,
          limit: 100,
          filters: {
            oldest: '={{ Math.floor(Date.now() / 1000) - 86400 }}'
          }
        },
        credentials: {
          slackApi: newCredential('Slack API')
        },
        position: [540, 100]
      }
    })
  )
  // Add separate chains for Channel 2 and Channel 3
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Trigger for Channel 2',
        parameters: {
          rule: {
            interval: [{
              field: 'days',
              daysInterval: 1,
              triggerAtHour: 9,
              triggerAtMinute: 0
            }]
          }
        },
        disabled: true,
        position: [240, 300]
      }
    })
    .then(
      node({
        type: 'n8n-nodes-base.slack',
        version: 2.4,
        config: {
          name: 'Get Channel 2 Messages',
          parameters: {
            resource: 'channel',
            operation: 'history',
            channelId: { __rl: true, mode: 'list', value: placeholder('Select second Slack channel') },
            returnAll: false,
            limit: 100,
            filters: {
              oldest: '={{ Math.floor(Date.now() / 1000) - 86400 }}'
            }
          },
          credentials: {
            slackApi: newCredential('Slack API')
          },
          position: [540, 300]
        }
      })
    )
  )
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Trigger for Channel 3',
        parameters: {
          rule: {
            interval: [{
              field: 'days',
              daysInterval: 1,
              triggerAtHour: 9,
              triggerAtMinute: 0
            }]
          }
        },
        disabled: true,
        position: [240, 500]
      }
    })
    .then(
      node({
        type: 'n8n-nodes-base.slack',
        version: 2.4,
        config: {
          name: 'Get Channel 3 Messages',
          parameters: {
            resource: 'channel',
            operation: 'history',
            channelId: { __rl: true, mode: 'list', value: placeholder('Select third Slack channel') },
            returnAll: false,
            limit: 100,
            filters: {
              oldest: '={{ Math.floor(Date.now() / 1000) - 86400 }}'
            }
          },
          credentials: {
            slackApi: newCredential('Slack API')
          },
          position: [540, 500]
        }
      })
    )
  )
  // Merge all three channel results
  .then(
    merge([
      node({
        type: 'n8n-nodes-base.slack',
        version: 2.4,
        config: {
          name: 'Get Channel 1 Messages',
          parameters: {
            resource: 'channel',
            operation: 'history',
            channelId: { __rl: true, mode: 'list', value: placeholder('Select first Slack channel') },
            returnAll: false,
            limit: 100,
            filters: {
              oldest: '={{ Math.floor(Date.now() / 1000) - 86400 }}'
            }
          },
          credentials: {
            slackApi: newCredential('Slack API')
          },
          position: [540, 100]
        }
      }),
      node({
        type: 'n8n-nodes-base.slack',
        version: 2.4,
        config: {
          name: 'Get Channel 2 Messages',
          parameters: {
            resource: 'channel',
            operation: 'history',
            channelId: { __rl: true, mode: 'list', value: placeholder('Select second Slack channel') },
            returnAll: false,
            limit: 100,
            filters: {
              oldest: '={{ Math.floor(Date.now() / 1000) - 86400 }}'
            }
          },
          credentials: {
            slackApi: newCredential('Slack API')
          },
          position: [540, 300]
        }
      }),
      node({
        type: 'n8n-nodes-base.slack',
        version: 2.4,
        config: {
          name: 'Get Channel 3 Messages',
          parameters: {
            resource: 'channel',
            operation: 'history',
            channelId: { __rl: true, mode: 'list', value: placeholder('Select third Slack channel') },
            returnAll: false,
            limit: 100,
            filters: {
              oldest: '={{ Math.floor(Date.now() / 1000) - 86400 }}'
            }
          },
          credentials: {
            slackApi: newCredential('Slack API')
          },
          position: [540, 500]
        }
      })
    ], {
      mode: 'append',
      name: 'Combine All Messages',
      parameters: {
        mode: 'append'
      }
    })
  )
  // Aggregate messages into a single text field
  .then(
    node({
      type: 'n8n-nodes-base.aggregate',
      version: 1,
      config: {
        name: 'Aggregate Messages',
        parameters: {
          aggregate: 'aggregateIndividualFields',
          fieldsToAggregate: {
            fieldToAggregate: [
              {
                fieldToAggregate: 'text',
                renameField: true,
                outputFieldName: 'allMessages'
              }
            ]
          }
        },
        position: [1140, 300]
      }
    })
  )
  // Summarize with AI
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.chainSummarization',
      version: 2.1,
      config: {
        name: 'Summarize Messages',
        parameters: {
          operationMode: 'nodeInputJson',
          chunkingMode: 'simple',
          chunkSize: 2000,
          chunkOverlap: 200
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
                  temperature: 0.3
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          })
        },
        position: [1440, 300]
      }
    })
  )
  // Post summary to the 4th channel
  .then(
    node({
      type: 'n8n-nodes-base.slack',
      version: 2.4,
      config: {
        name: 'Post Summary to Channel',
        parameters: {
          resource: 'message',
          operation: 'post',
          select: 'channel',
          channelId: { __rl: true, mode: 'list', value: placeholder('Select summary destination channel') },
          messageType: 'text',
          text: '=📊 *Daily Channel Summary*\n\n{{ $json.text }}'
        },
        credentials: {
          slackApi: newCredential('Slack API')
        },
        position: [1740, 300]
      }
    })
  );