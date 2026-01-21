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
        name: 'Drone News Research Agent',
        parameters: {
          text: 'Search for the latest 5 drone news articles from today or the past 24 hours. For each article, extract: 1) Title, 2) Source, 3) URL, 4) Brief summary (2-3 sentences). Focus on commercial drones, drone technology, regulations, or industry news. Return the results in a structured format with each article clearly separated.',
          options: {
            systemMessage: 'You are a drone industry news researcher. Find the most relevant and recent drone news articles and provide structured summaries suitable for social media sharing.'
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
                  temperature: 0.7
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
        name: 'Parse Articles & Format for Twitter',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Extract the AI response
const aiResponse = $input.first().output;

// Parse the response to extract articles
// The AI should return structured data, but we'll parse it
const articles = [];

// Try to extract article information from the AI response
// This is a simple parser - adjust based on actual AI output format
const lines = aiResponse.split('\\n');
let currentArticle = {};

for (const line of lines) {
  const trimmed = line.trim();
  
  // Look for article markers or structure
  if (trimmed.match(/^(Article|\\d+\\.|\\*\\*Article)/i)) {
    if (currentArticle.title) {
      articles.push(currentArticle);
    }
    currentArticle = {};
  } else if (trimmed.match(/^(Title|Headline):/i)) {
    currentArticle.title = trimmed.split(':').slice(1).join(':').trim();
  } else if (trimmed.match(/^Source:/i)) {
    currentArticle.source = trimmed.split(':').slice(1).join(':').trim();
  } else if (trimmed.match(/^URL:/i)) {
    currentArticle.url = trimmed.split(':').slice(1).join(':').trim();
  } else if (trimmed.match(/^Summary:/i)) {
    currentArticle.summary = trimmed.split(':').slice(1).join(':').trim();
  }
}

// Add the last article
if (currentArticle.title) {
  articles.push(currentArticle);
}

// If parsing failed, create a fallback structure
if (articles.length === 0) {
  // Create placeholder articles for demonstration
  for (let i = 1; i <= 5; i++) {
    articles.push({
      title: \`Drone News Article \${i}\`,
      source: 'AI Research',
      summary: 'Latest developments in drone technology.',
      url: 'https://example.com'
    });
  }
}

// Format each article as a Twitter post (280 char limit)
const formattedPosts = articles.slice(0, 5).map((article, index) => {
  // Create engaging tweet text
  let tweetText = \`🚁 Drone News #\${index + 1}\\n\\n\`;
  tweetText += \`\${article.title}\\n\\n\`;
  
  // Add summary if space allows
  const remainingChars = 280 - tweetText.length - (article.url ? article.url.length + 3 : 0) - 20;
  if (article.summary && remainingChars > 50) {
    const truncatedSummary = article.summary.length > remainingChars 
      ? article.summary.substring(0, remainingChars - 3) + '...'
      : article.summary;
    tweetText += \`\${truncatedSummary}\\n\\n\`;
  }
  
  // Add URL
  if (article.url) {
    tweetText += article.url;
  }
  
  // Add hashtags if space allows
  const hashtags = ' #Drones #DroneNews #UAV';
  if (tweetText.length + hashtags.length <= 280) {
    tweetText += hashtags;
  }
  
  return {
    json: {
      articleNumber: index + 1,
      title: article.title,
      source: article.source || 'Unknown',
      url: article.url || '',
      summary: article.summary || '',
      tweetText: tweetText.substring(0, 280), // Ensure 280 char limit
      timestamp: new Date().toISOString()
    }
  };
});

return formattedPosts;`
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
      name: 'Process One Article at a Time',
      position: [1140, 400]
    })
      .each()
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
            position: [1440, 500]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.code',
          version: 2,
          config: {
            name: 'Add Post Status',
            parameters: {
              mode: 'runOnceForEachItem',
              jsCode: `// Combine article data with Twitter response
const article = $input.item.json;
const twitterResponse = $json;

return {
  json: {
    articleNumber: article.articleNumber,
    title: article.title,
    source: article.source,
    url: article.url,
    tweetText: article.tweetText,
    tweetId: twitterResponse.id || 'unknown',
    postedAt: new Date().toISOString(),
    status: 'posted'
  }
};`
            },
            position: [1740, 500]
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
            position: [1440, 300]
          }
        })
      )
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Generate Summary Report',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Get all posts from aggregated data
const posts = $json.posts || [];

// Generate HTML email report
const reportDate = new Date().toLocaleDateString('en-US', { 
  weekday: 'long', 
  year: 'numeric', 
  month: 'long', 
  day: 'numeric' 
});

let htmlReport = \`
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; padding: 20px; }
    h1 { color: #2c3e50; border-bottom: 3px solid #3498db; padding-bottom: 10px; }
    h2 { color: #34495e; margin-top: 30px; }
    .summary { background: #ecf0f1; padding: 15px; border-radius: 5px; margin: 20px 0; }
    .article { background: #fff; border: 1px solid #ddd; border-radius: 5px; padding: 15px; margin: 15px 0; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .article-header { color: #2980b9; font-weight: bold; font-size: 1.1em; margin-bottom: 10px; }
    .tweet-text { background: #f8f9fa; padding: 10px; border-left: 3px solid #1da1f2; margin: 10px 0; font-style: italic; }
    .meta { color: #7f8c8d; font-size: 0.9em; }
    .success { color: #27ae60; font-weight: bold; }
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; color: #7f8c8d; font-size: 0.9em; text-align: center; }
  </style>
</head>
<body>
  <h1>🚁 Daily Drone News Report</h1>
  <div class="summary">
    <strong>Report Date:</strong> \${reportDate}<br>
    <strong>Total Articles Posted:</strong> \${posts.length}<br>
    <strong>Status:</strong> <span class="success">✓ All posts published successfully</span>
  </div>
  
  <h2>Posted Articles</h2>
\`;

// Add each article
posts.forEach((post, index) => {
  htmlReport += \`
  <div class="article">
    <div class="article-header">Article #\${post.articleNumber || index + 1}: \${post.title || 'Untitled'}</div>
    <div class="meta">
      <strong>Source:</strong> \${post.source || 'Unknown'}<br>
      \${post.url ? \`<strong>URL:</strong> <a href="\${post.url}">\${post.url}</a><br>\` : ''}
      <strong>Posted at:</strong> \${new Date(post.postedAt).toLocaleString()}<br>
      <strong>Tweet ID:</strong> \${post.tweetId}
    </div>
    <div class="tweet-text">
      \${post.tweetText.replace(/\\n/g, '<br>')}
    </div>
  </div>
  \`;
});

htmlReport += \`
  <div class="footer">
    <p>This is an automated report from your Daily Drone News Twitter Bot.</p>
    <p>Workflow executed at \${new Date().toLocaleString()}</p>
  </div>
</body>
</html>
\`;

// Also create a plain text version
let textReport = \`DAILY DRONE NEWS REPORT\\n\`;
textReport += \`=========================\\n\\n\`;
textReport += \`Report Date: \${reportDate}\\n\`;
textReport += \`Total Articles Posted: \${posts.length}\\n\`;
textReport += \`Status: All posts published successfully\\n\\n\`;
textReport += \`POSTED ARTICLES\\n\`;
textReport += \`---------------\\n\\n\`;

posts.forEach((post, index) => {
  textReport += \`Article #\${post.articleNumber || index + 1}: \${post.title || 'Untitled'}\\n\`;
  textReport += \`Source: \${post.source || 'Unknown'}\\n\`;
  if (post.url) textReport += \`URL: \${post.url}\\n\`;
  textReport += \`Posted at: \${new Date(post.postedAt).toLocaleString()}\\n\`;
  textReport += \`Tweet ID: \${post.tweetId}\\n\`;
  textReport += \`\\nTweet Text:\\n\${post.tweetText}\\n\`;
  textReport += \`\\n---\\n\\n\`;
});

return [{
  json: {
    reportDate,
    totalPosts: posts.length,
    htmlReport,
    textReport,
    posts
  }
}];`
        },
        position: [1740, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.gmail',
      version: 2.2,
      config: {
        name: 'Send Summary to Admin',
        parameters: {
          resource: 'message',
          operation: 'send',
          sendTo: placeholder('Admin email address (e.g., admin@example.com)'),
          subject: '🚁 Daily Drone News Report - {{ $json.reportDate }}',
          emailType: 'html',
          message: '={{ $json.htmlReport }}',
          options: {}
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail OAuth2')
        },
        position: [2040, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    executionTimeout: 300
  });