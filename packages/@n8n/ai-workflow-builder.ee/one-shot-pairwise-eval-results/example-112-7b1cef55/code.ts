return workflow('zoom-summary-to-highlevel', 'Zoom Summary to HighLevel')
  .add(
    trigger({
      type: 'n8n-nodes-base.webhook',
      version: 2.1,
      config: {
        name: 'Zoom Webhook',
        parameters: {
          httpMethod: 'POST',
          path: 'zoom-summary',
          responseMode: 'onReceived'
        },
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Process Summary',
        parameters: {
          text: 'Please reformat and summarize the following Zoom meeting summary in a clear, professional format suitable for CRM notes. Include key points, action items, and important decisions:\n\n{{ $json.body.payload.object.summary }}',
          options: {
            systemMessage: 'You are a professional meeting notes assistant. Your job is to take raw meeting summaries and reformat them into clear, concise, and well-organized notes for CRM systems.'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT',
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
        position: [540, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.highLevel',
      version: 2,
      config: {
        name: 'Update Contact Notes',
        parameters: {
          resource: 'contact',
          operation: 'create',
          email: '={{ $json.body.payload.object.participant.email }}',
          additionalFields: {
            notes: '={{ $("Process Summary").item.json.output }}'
          }
        },
        credentials: {
          highLevelOAuth2Api: newCredential('HighLevel OAuth2')
        },
        position: [840, 300]
      }
    })
  );