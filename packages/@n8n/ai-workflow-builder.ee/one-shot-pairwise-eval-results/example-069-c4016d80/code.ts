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
          simple: true
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail Account')
        },
        position: [240, 300]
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
          inputText: '={{ $json.subject + "\\n\\n" + $json.snippet }}',
          categories: {
            categories: [
              { category: 'Work', description: 'Work-related emails' },
              { category: 'Personal', description: 'Personal emails' },
              { category: 'Promotional', description: 'Marketing and promotional emails' },
              { category: 'Spam', description: 'Unwanted or spam emails' }
            ]
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI Model',
              parameters: {
                model: 'gpt-4o-mini'
              },
              credentials: {
                openAiApi: newCredential('OpenAI Account')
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
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Log Classification',
        parameters: {
          mode: 'runOnceForEachItem',
          language: 'javaScript',
          jsCode: `// Log the classification result\nconsole.log('Email Classification Result:');\nconsole.log('Category:', $json.category);\nconsole.log('Email Subject:', $json.subject || 'N/A');\nconsole.log('---');\n\nreturn { json: $json };`
        },
        position: [840, 300]
      }
    })
  );