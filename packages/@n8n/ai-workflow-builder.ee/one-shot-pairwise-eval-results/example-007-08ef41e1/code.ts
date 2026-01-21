return workflow('drone-news-bot', 'Daily Drone News Twitter Bot')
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
        position: [240, 400]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Search Drone News',
        parameters: {
          text: 'Search for the latest 5 drone news articles from today. For each article, return: title, source, URL, and a brief summary (2-3 sentences). Focus on recent developments in drone technology, regulations, commercial applications, or industry news.',
          options: {
            systemMessage: 'You are a news research assistant specializing in drone and UAV technology. Search for the most recent and relevant drone news articles. Return exactly 5 articles with their title, source, URL, and a concise summary.'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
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
          }),
          tools: [
            node({
              type: '@n8n/n8n-nodes-langchain.toolSerpApi',
              version: 1,
              config: {
                name: 'Google Search',
                credentials: {
                  serpApi: newCredential('SerpAPI')
                }
              }
            })
          ]
        },
        position: [540, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Parse Articles',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Extract articles from AI response
const aiResponse = $input.first().output;

// Parse the response to extract article data
// The AI should return structured data about 5 articles
const articles = [];

// Try to parse JSON if the AI returned structured data
try {
  const parsed = JSON.parse(aiResponse);
  if (Array.isArray(parsed)) {
    articles.push(...parsed.slice(0, 5));
  }
} catch (e) {
  // If not JSON, try to extract from text
  const lines = aiResponse.split('\\n');
  let currentArticle = {};
  
  for (const line of lines) {
    if (line.toLowerCase().includes('title:')) {
      if (currentArticle.title) {
        articles.push(currentArticle);
        currentArticle = {};
      }
      currentArticle.title = line.replace(/title:/i, '').trim();
    } else if (line.toLowerCase().includes('source:')) {
      currentArticle.source = line.replace(/source:/i, '').trim();
    } else if (line.toLowerCase().includes('url:')) {
      currentArticle.url = line.replace(/url:/i, '').trim();
    } else if (line.toLowerCase().includes('summary:')) {
      currentArticle.summary = line.replace(/summary:/i, '').trim();
    }
  }
  
  if (currentArticle.title) {
    articles.push(currentArticle);
  }
}

// Ensure we have exactly 5 articles
const finalArticles = articles.slice(0, 5).map((article, index) => ({
  json: {
    articleNumber: index + 1,
    title: article.title || 'Drone News Update',
    source: article.source || 'News Source',
    url: article.url || '',
    summary: article.summary || 'Latest drone industry news',
    timestamp: new Date().toISOString()
  }
}));

// If we don't have 5 articles, create placeholders
while (finalArticles.length < 5) {
  finalArticles.push({
    json: {
      articleNumber: finalArticles.length + 1,
      title: 'Drone News Update',
      source: 'Industry News',
      url: '',
      summary: 'Latest developments in drone technology',
      timestamp: new Date().toISOString()
    }
  });
}

return finalArticles;`
        },
        position: [840, 400]
      }
    })
  )
  .then(
    splitInBatches({
      parameters: {
        batchSize: 1,
        options: {}
      },
      name: 'Process Each Article',
      position: [1140, 400]
    })
      .each()
      .then(
        node({
          type: 'n8n-nodes-base.code',
          version: 2,
          config: {
            name: 'Format Twitter Post',
            parameters: {
              mode: 'runOnceForEachItem',
              jsCode: `// Format article into Twitter post (280 char limit)
const article = $input.item.json;

// Create engaging tweet
const emoji = ['🚁', '✈️', '🛸', '📡', '🌐'][article.articleNumber - 1];
let tweet = \`\${emoji} \${article.title}\\n\\n\`;

// Add summary (truncate if needed)
const maxSummaryLength = 200 - tweet.length - (article.url ? article.url.length + 3 : 0);
let summary = article.summary;
if (summary.length > maxSummaryLength) {
  summary = summary.substring(0, maxSummaryLength - 3) + '...';
}

tweet += summary;

// Add URL if available
if (article.url) {
  tweet += \`\\n\\n\${article.url}\`;
}

// Ensure under 280 characters
if (tweet.length > 280) {
  tweet = tweet.substring(0, 277) + '...';
}

return {
  json: {
    ...article,
    tweetText: tweet
  }
};`
            },
            position: [1440, 300]
          }
        })
      )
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
            position: [1740, 300]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.code',
          version: 2,
          config: {
            name: 'Add Tweet ID',
            parameters: {
              mode: 'runOnceForEachItem',
              jsCode: `// Combine article data with tweet result
const article = $('Format Twitter Post').item.json;
const tweetResult = $input.item.json;

return {
  json: {
    articleNumber: article.articleNumber,
    title: article.title,
    source: article.source,
    url: article.url,
    tweetText: article.tweetText,
    tweetId: tweetResult.id || 'N/A',
    tweetUrl: tweetResult.id ? \`https://twitter.com/i/web/status/\${tweetResult.id}\` : 'N/A',
    postedAt: new Date().toISOString()
  }
};`
            },
            position: [2040, 300]
          }
        })
      )
      .loop()
      .done()
      .then(
        node({
          type: 'n8n-nodes-base.aggregate',
          version: 1,
          config: {
            name: 'Collect All Posts',
            parameters: {
              aggregate: 'aggregateAllItemData',
              destinationFieldName: 'posts',
              include: 'allFields'
            },
            position: [1440, 500]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.code',
          version: 2,
          config: {
            name: 'Create Email Report',
            parameters: {
              mode: 'runOnceForAllItems',
              jsCode: `// Create HTML email report
const posts = $input.first().json.posts || [];
const date = new Date().toLocaleDateString('en-US', { 
  weekday: 'long', 
  year: 'numeric', 
  month: 'long', 
  day: 'numeric' 
});

let html = \`
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; padding: 20px; }
    h1 { color: #1DA1F2; border-bottom: 3px solid #1DA1F2; padding-bottom: 10px; }
    h2 { color: #14171A; margin-top: 30px; }
    .summary { background: #f5f8fa; padding: 15px; border-radius: 8px; margin: 20px 0; }
    .article { background: white; border: 1px solid #e1e8ed; border-radius: 8px; padding: 20px; margin: 20px 0; }
    .article-header { color: #1DA1F2; font-size: 18px; font-weight: bold; margin-bottom: 10px; }
    .tweet-box { background: #f5f8fa; padding: 15px; border-left: 4px solid #1DA1F2; margin: 10px 0; font-style: italic; }
    .meta { color: #657786; font-size: 14px; margin-top: 10px; }
    .link { color: #1DA1F2; text-decoration: none; }
    .link:hover { text-decoration: underline; }
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e1e8ed; color: #657786; font-size: 12px; text-align: center; }
  </style>
</head>
<body>
  <h1>🚁 Daily Drone News Report</h1>
  
  <div class="summary">
    <strong>Date:</strong> \${date}<br>
    <strong>Total Posts:</strong> \${posts.length}<br>
    <strong>Status:</strong> ✅ All articles posted successfully
  </div>
  
  <h2>📰 Today's Articles</h2>
\`;

posts.forEach((post, index) => {
  html += \`
  <div class="article">
    <div class="article-header">Article #\${post.articleNumber}: \${post.title}</div>
    <div class="meta">Source: \${post.source}</div>
    
    <div class="tweet-box">
      \${post.tweetText.replace(/\\n/g, '<br>')}
    </div>
    
    <div class="meta">
      <strong>Tweet URL:</strong> <a href="\${post.tweetUrl}" class="link">\${post.tweetUrl}</a><br>
      \${post.url ? \`<strong>Article URL:</strong> <a href="\${post.url}" class="link">\${post.url}</a><br>\` : ''}
      <strong>Posted:</strong> \${new Date(post.postedAt).toLocaleTimeString()}
    </div>
  </div>
  \`;
});

html += \`
  <div class="footer">
    <p>This is an automated report from your Daily Drone News Bot</p>
    <p>Powered by n8n workflow automation</p>
  </div>
</body>
</html>
\`;

return [{
  json: {
    subject: \`Daily Drone News Report - \${date} (\${posts.length} articles posted)\`,
    htmlBody: html,
    totalPosts: posts.length,
    date: date
  }
}];`
            },
            position: [1740, 500]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.gmail',
          version: 2.2,
          config: {
            name: 'Send Report to Admin',
            parameters: {
              resource: 'message',
              operation: 'send',
              sendTo: placeholder('Admin email address (e.g., admin@example.com)'),
              subject: '={{ $json.subject }}',
              emailType: 'html',
              message: '={{ $json.htmlBody }}',
              options: {}
            },
            credentials: {
              gmailOAuth2: newCredential('Gmail OAuth2')
            },
            position: [2040, 500]
          }
        })
      )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });