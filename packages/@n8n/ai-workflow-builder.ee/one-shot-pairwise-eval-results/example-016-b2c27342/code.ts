return workflow('gmail-classifier', 'Gmail Email Classifier')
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
          simple: false,
          filters: {},
          options: {}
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
                value: '={{ $json.snippet || $json.payload.body?.data || "" }}',
                type: 'string'
              }
            ]
          },
          options: {}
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
                description: 'Work-related emails, business communications'
              },
              {
                category: 'Personal',
                description: 'Personal emails from friends and family'
              },
              {
                category: 'Promotional',
                description: 'Marketing emails, newsletters, advertisements'
              },
              {
                category: 'Spam',
                description: 'Unwanted or suspicious emails'
              }
            ]
          },
          options: {}
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI Chat Model',
              parameters: {
                model: 'gpt-4o-mini',
                options: {}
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
          mode: 'runOnceForAllItems',
          language: 'javaScript',
          jsCode: `// Log the classification results\nconst items = $input.all();\n\nfor (const item of items) {\n  console.log('Email Classification Result:');\n  console.log('Category:', item.category);\n  console.log('Full data:', JSON.stringify(item, null, 2));\n}\n\n// Return the items unchanged\nreturn items.map(item => ({ json: item }));`
        },
        position: [1140, 300]
      }
    })
  );