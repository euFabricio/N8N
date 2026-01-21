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
    .then(node({
      type: 'n8n-nodes-base.perplexity',
      version: 1,
      config: {
        name: 'Search Drone News',
        parameters: {
          resource: 'chat',
          operation: 'complete',
          model: 'sonar',
          messages: {
            message: [{
              role: 'user',
              content: 'Find the latest 5 drone news articles from today. For each article, provide: 1) Title, 2) Brief summary (2-3 sentences), 3) Source URL. Format as a numbered list.'
            }]
          },
          simplify: true
        },
        credentials: {
          perplexityApi: newCredential('Perplexity API')
        },
        position: [540, 300]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Parse Articles',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Parse the Perplexity response into individual articles
const response = $input.first().message?.content || '';
const articles = [];

// Split by numbered items (1., 2., etc.)
const sections = response.split(/\\d+\\.\\s+/).filter(s => s.trim());

for (let i = 0; i < Math.min(sections.length, 5); i++) {
  const section = sections[i];
  const lines = section.split('\\n').filter(l => l.trim());
  
  articles.push({
    json: {
      articleNumber: i + 1,
      title: lines[0] || 'Drone News Article',
      summary: section.trim(),
      rawContent: section.trim()
    }
  });
}

return articles.length > 0 ? articles : [{ json: { error: 'No articles found' } }];`
        },
        position: [840, 300]
      }
    }))
  )
  // Split into two branches: one for Twitter, one for Email
  .then(merge([
    // Branch 1: Format for Twitter and post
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
                id: 'tweet-text',
                name: 'tweetText',
                value: '={{ "🚁 Drone News #" + $json.articleNumber + "\\n\\n" + $json.title + "\\n\\n" + $json.summary.substring(0, 200) + "...\\n\\n#DroneNews #Technology" }}',
                type: 'string'
              },
              {
                id: 'article-num',
                name: 'articleNumber',
                value: '={{ $json.articleNumber }}',
                type: 'number'
              }
            ]
          }
        },
        position: [1140, 200]
      }
    })
    .then(node({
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
        position: [1440, 200]
      }
    })),
    // Branch 2: Format for Email summary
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
                id: 'email-section',
                name: 'emailSection',
                value: '={{ "<h3>" + $json.articleNumber + ". " + $json.title + "</h3><p>" + $json.summary + "</p><hr>" }}',
                type: 'string'
              },
              {
                id: 'article-title',
                name: 'articleTitle',
                value: '={{ $json.title }}',
                type: 'string'
              },
              {
                id: 'article-summary',
                name: 'articleSummary',
                value: '={{ $json.summary }}',
                type: 'string'
              }
            ]
          }
        },
        position: [1140, 400]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.aggregate',
      version: 1,
      config: {
        name: 'Combine Email Sections',
        parameters: {
          aggregate: 'aggregateIndividualFields',
          fieldsToAggregate: {
            fieldToAggregate: [
              {
                fieldToAggregate: 'emailSection',
                renameField: false
              },
              {
                fieldToAggregate: 'articleTitle',
                renameField: false
              }
            ]
          }
        },
        position: [1440, 400]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Build Email HTML',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Combine all email sections into one HTML email
const sections = $input.first().emailSection || [];
const titles = $input.first().articleTitle || [];

const emailBody = \`
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    h2 { color: #2c3e50; border-bottom: 3px solid #3498db; padding-bottom: 10px; }
    h3 { color: #34495e; margin-top: 20px; }
    hr { border: none; border-top: 1px solid #ecf0f1; margin: 20px 0; }
    .footer { margin-top: 30px; padding-top: 20px; border-top: 2px solid #3498db; color: #7f8c8d; font-size: 12px; }
  </style>
</head>
<body>
  <h2>🚁 Daily Drone News Summary - \${new Date().toLocaleDateString()}</h2>
  <p>Here are today's top 5 drone news articles:</p>
  \${sections.join('\\n')}
  <div class="footer">
    <p>This is an automated daily summary. Articles found: \${titles.length}</p>
  </div>
</body>
</html>
\`;

return [{
  json: {
    emailBody,
    articleCount: titles.length,
    date: new Date().toLocaleDateString()
  }
}];`
        },
        position: [1740, 400]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.gmail',
      version: 2.2,
      config: {
        name: 'Send Email Summary',
        parameters: {
          resource: 'message',
          operation: 'send',
          sendTo: placeholder('Admin email address (e.g., admin@company.com)'),
          subject: '={{ "🚁 Daily Drone News Summary - " + $json.date }}',
          emailType: 'html',
          message: '={{ $json.emailBody }}'
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail OAuth2')
        },
        position: [2040, 400]
      }
    }))
  ], {
    mode: 'append',
    name: 'Merge Twitter & Email Branches'
  }))
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });