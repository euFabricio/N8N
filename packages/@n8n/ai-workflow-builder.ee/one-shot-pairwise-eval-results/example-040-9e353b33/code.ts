return workflow('zoom-summary-to-highlevel', 'Zoom Summary to HighLevel')
  .add(
    trigger({
      type: 'n8n-nodes-base.webhook',
      version: 2.1,
      config: {
        name: 'Zoom Webhook',
        parameters: {
          httpMethod: 'POST',
          path: 'zoom-meeting-summary',
          responseMode: 'onReceived',
          responseData: 'noData'
        },
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.openAi',
      version: 2.1,
      config: {
        name: 'Process Summary with OpenAI',
        parameters: {
          resource: 'text',
          operation: 'response',
          modelId: {
            __rl: true,
            mode: 'list',
            value: 'gpt-4o-mini'
          },
          responses: {
            values: [
              {
                type: 'text',
                role: 'system',
                content: 'You are a helpful assistant that reformats meeting summaries into clear, concise notes. Extract key points, action items, and important decisions.'
              },
              {
                type: 'text',
                role: 'user',
                content: '={{ "Please reformat this Zoom meeting summary:\n\n" + JSON.stringify($json.payload, null, 2) }}'
              }
            ]
          },
          simplify: true
        },
        credentials: {
          openAiApi: newCredential('OpenAI API')
        },
        position: [540, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.highLevel',
      version: 2,
      config: {
        name: 'Search Contact by Email',
        parameters: {
          resource: 'contact',
          operation: 'getAll',
          returnAll: false,
          limit: 1,
          filters: {
            email: '={{ $json.body.payload.object.participant.email || $json.body.payload.participant_email }}'
          }
        },
        credentials: {
          highLevelOAuth2Api: newCredential('HighLevel OAuth2')
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.highLevel',
      version: 2,
      config: {
        name: 'Create Note as Task',
        parameters: {
          resource: 'task',
          operation: 'create',
          contactId: '={{ $json.id }}',
          title: 'Zoom Meeting Summary - {{ $now.format("MMM dd, yyyy") }}',
          dueDate: '={{ $now.toISO() }}',
          completed: false,
          additionalFields: {
            description: '={{ $node["Process Summary with OpenAI"].json.message.content }}'
          }
        },
        credentials: {
          highLevelOAuth2Api: newCredential('HighLevel OAuth2')
        },
        position: [1140, 300]
      }
    })
  );