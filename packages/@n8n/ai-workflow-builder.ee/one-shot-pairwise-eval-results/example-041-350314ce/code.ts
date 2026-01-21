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
          text: '={{ $json.body.payload.object.summary }}',
          options: {
            systemMessage: 'You are a helpful assistant that reformats meeting summaries. Take the provided Zoom meeting summary and reformat it into a clear, professional note that can be added to a contact record. Include key discussion points, action items, and any important decisions made.'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI Chat Model',
              parameters: {
                model: 'gpt-4o-mini'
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
        name: 'Update Contact in HighLevel',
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