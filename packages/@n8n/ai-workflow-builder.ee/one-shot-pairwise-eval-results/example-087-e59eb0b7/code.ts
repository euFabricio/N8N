return workflow('email-classifier', 'Email Classification Workflow')
  .add(
    trigger({
      type: 'n8n-nodes-base.gmailTrigger',
      version: 1.3,
      config: {
        name: 'Gmail Trigger',
        parameters: {
          event: 'messageReceived',
          simple: false,
          pollTimes: {
            item: [{ mode: 'everyMinute' }]
          }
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
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Extract Email Data',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'subject',
                name: 'subject',
                value: '={{ $json.payload.headers.find(h => h.name === "Subject")?.value || "" }}',
                type: 'string'
              },
              {
                id: 'body',
                name: 'body',
                value: '={{ $json.payload.parts?.[0]?.body?.data ? Buffer.from($json.payload.parts[0].body.data, "base64").toString() : ($json.snippet || "") }}',
                type: 'string'
              }
            ]
          }
        },
        position: [540, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.textClassifier',
      version: 1.1,
      config: {
        name: 'Classify Email',
        parameters: {
          inputText: '={{ "Subject: " + $json.subject + "\\n\\nBody: " + $json.body }}',
          categories: {
            categories: [
              {
                category: 'Work',
                description: 'Professional or work-related emails'
              },
              {
                category: 'Personal',
                description: 'Personal correspondence and social emails'
              },
              {
                category: 'Promotional',
                description: 'Marketing, advertisements, and promotional content'
              },
              {
                category: 'Spam',
                description: 'Unwanted or suspicious emails'
              }
            ]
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
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Log Classification',
        parameters: {
          mode: 'runOnceForEachItem',
          jsCode: `// Log the classification result\nconsole.log('Email Classification Result:');\nconsole.log('Category:', $input.item.json.category);\nconsole.log('Full data:', JSON.stringify($input.item.json, null, 2));\n\nreturn { json: $input.item.json };`
        },
        position: [1140, 300]
      }
    })
  );