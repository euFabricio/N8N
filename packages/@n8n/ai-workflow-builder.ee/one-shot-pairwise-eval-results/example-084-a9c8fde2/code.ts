return workflow('drone-news-daily', 'Daily Drone News Aggregator')
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Daily at 9 AM',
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
  .then(
    node({
      type: 'n8n-nodes-base.perplexity',
      version: 1,
      config: {
        name: 'Search Drone News',
        parameters: {
          resource: 'chat',
          operation: 'complete',
          model: 'sonar',
          messages: {
            message: [
              {
                role: 'user',
                content: 'Find the latest 5 drone news articles from today. For each article, provide: 1) Title, 2) Brief summary (2-3 sentences), 3) Source, 4) URL. Format as a numbered list.'
              }
            ]
          },
          simplify: true
        },
        credentials: {
          perplexityApi: newCredential('Perplexity API')
        },
        position: [540, 300]
      }
    })
  )
  .then(
    merge([
      // Branch 1: Format for Twitter
      node({
        type: 'n8n-nodes-base.set',
        version: 3.4,
        config: {
          name: 'Format for Twitter',
          parameters: {
            mode: 'manual',
            assignments: {
              assignments: [
                {
                  id: 'tweet1',
                  name: 'tweetText',
                  value: '={{ "🚁 Drone News Update\\n\\n" + $json.message + "\\n\\n#Drones #Technology #Innovation" }}',
                  type: 'string'
                }
              ]
            }
          },
          position: [840, 200]
        }
      })
      .then(
        node({
          type: 'n8n-nodes-base.twitter',
          version: 2,
          config: {
            name: 'Post to Twitter',
            parameters: {
              resource: 'tweet',
              operation: 'create',
              text: '={{ $json.tweetText }}'
            },
            credentials: {
              twitterOAuth2Api: newCredential('Twitter OAuth2')
            },
            position: [1140, 200]
          }
        })
      ),
      // Branch 2: Format for Email
      node({
        type: 'n8n-nodes-base.set',
        version: 3.4,
        config: {
          name: 'Format for Email',
          parameters: {
            mode: 'manual',
            assignments: {
              assignments: [
                {
                  id: 'email1',
                  name: 'emailSubject',
                  value: '={{ "Daily Drone News Summary - " + $now.toFormat("MMMM dd, yyyy") }}',
                  type: 'string'
                },
                {
                  id: 'email2',
                  name: 'emailBody',
                  value: '={{ "<h2>Daily Drone News Summary</h2><p>Here are today\'s top 5 drone news articles:</p><div style=\'font-family: Arial, sans-serif; line-height: 1.6;\'><pre style=\'white-space: pre-wrap; font-family: Arial;\'>"+$json.message+"</pre></div><hr><p><em>This is an automated daily summary. Citations and sources are included above.</em></p>" }}',
                  type: 'string'
                }
              ]
            }
          },
          position: [840, 400]
        }
      })
      .then(
        node({
          type: 'n8n-nodes-base.gmail',
          version: 2.2,
          config: {
            name: 'Send Email Summary',
            parameters: {
              resource: 'message',
              operation: 'send',
              sendTo: placeholder('Admin email address'),
              subject: '={{ $json.emailSubject }}',
              emailType: 'html',
              message: '={{ $json.emailBody }}'
            },
            credentials: {
              gmailOAuth2: newCredential('Gmail OAuth2')
            },
            position: [1140, 400]
          }
        })
      )
    ], {
      mode: 'append',
      name: 'Process Both Outputs',
      position: [1440, 300]
    })
  );