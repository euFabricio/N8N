return workflow('zoom-summary-to-highlevel', 'Zoom Summary to HighLevel Notes')
  .add(
    trigger({
      type: 'n8n-nodes-base.webhook',
      version: 2.1,
      config: {
        name: 'Zoom Webhook',
        parameters: {
          httpMethod: 'POST',
          path: 'zoom-meeting-summary',
          responseMode: 'onReceived'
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
          modelId: { __rl: true, mode: 'list', value: 'gpt-4o-mini' },
          responses: {
            values: [
              {
                type: 'text',
                role: 'system',
                content: 'You are a helpful assistant that reformats Zoom meeting summaries into clear, concise notes suitable for CRM records. Extract key points, action items, and important details.'
              },
              {
                type: 'text',
                role: 'user',
                content: '={{ JSON.stringify($json) }}'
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
            email: placeholder('Participant email from Zoom data - e.g., ={{ $json.payload.object.participant.email }}')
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
        name: 'Create Note on Contact',
        parameters: {
          resource: 'task',
          operation: 'create',
          contactId: '={{ $json.id }}',
          title: 'Zoom Meeting Summary - {{ $now.format("yyyy-MM-dd") }}',
          dueDate: '={{ $now.plus({ days: 7 }).toISO() }}',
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