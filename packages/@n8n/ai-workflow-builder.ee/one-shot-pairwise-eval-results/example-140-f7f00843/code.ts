return workflow('email-classifier', 'Email Classification Workflow')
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
          inputText: '={{ $json.subject + "\n\n" + $json.textPlain }}',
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
        name: 'Log Classification Result',
        parameters: {
          mode: 'runOnceForEachItem',
          language: 'javaScript',
          jsCode: `// Log the classification result\nconst emailSubject = $input.item.json.subject || 'No subject';\nconst classification = $json.category || 'Unknown';\n\nconsole.log('='.repeat(50));\nconsole.log('Email Classification Result');\nconsole.log('='.repeat(50));\nconsole.log('Subject:', emailSubject);\nconsole.log('Category:', classification);\nconsole.log('='.repeat(50));\n\n// Return the data for further processing\nreturn { json: $json };`
        },
        position: [840, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York'
  });