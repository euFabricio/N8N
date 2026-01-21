return workflow('ai-news-digest', 'Daily AI News Digest with Chat')
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Every Morning at 8 AM',
        parameters: {
          rule: {
            interval: [{
              field: 'days',
              daysInterval: 1,
              triggerAtHour: 8,
              triggerAtMinute: 0
            }]
          }
        },
        position: [240, 400]
      }
    })
  )
  .then(
    merge([
      // Source 1: Hacker News AI stories
      node({
        type: 'n8n-nodes-base.httpRequest',
        version: 4.3,
        config: {
          name: 'Fetch Hacker News AI',
          parameters: {
            authentication: 'none',
            method: 'GET',
            url: 'https://hn.algolia.com/api/v1/search?query=artificial%20intelligence&tags=story&hitsPerPage=10'
          },
          position: [540, 200]
        }
      }),
      // Source 2: Reddit AI subreddit
      node({
        type: 'n8n-nodes-base.httpRequest',
        version: 4.3,
        config: {
          name: 'Fetch Reddit AI News',
          parameters: {
            authentication: 'none',
            method: 'GET',
            url: 'https://www.reddit.com/r/artificial/top.json?limit=10&t=day'
          },
          position: [540, 400]
        }
      }),
      // Source 3: AI News API (placeholder)
      node({
        type: 'n8n-nodes-base.httpRequest',
        version: 4.3,
        config: {
          name: 'Fetch AI News API',
          parameters: {
            authentication: 'none',
            method: 'GET',
            url: placeholder('Your AI news API endpoint (e.g., NewsAPI with AI filter)')
          },
          position: [540, 600]
        }
      })
    ], {
      mode: 'append',
      name: 'Combine News Sources',
      parameters: {
        mode: 'append'
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Parse and Normalize News',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Parse different news sources into unified format
const allNews = [];

for (const item of $input.all()) {
  const json = item.json;
  
  // Hacker News format
  if (json.hits) {
    for (const hit of json.hits) {
      allNews.push({
        title: hit.title,
        url: hit.url || \`https://news.ycombinator.com/item?id=\${hit.objectID}\`,
        points: hit.points || 0,
        source: 'Hacker News',
        timestamp: hit.created_at
      });
    }
  }
  
  // Reddit format
  if (json.data && json.data.children) {
    for (const post of json.data.children) {
      const data = post.data;
      allNews.push({
        title: data.title,
        url: data.url,
        points: data.score || 0,
        source: 'Reddit r/artificial',
        timestamp: new Date(data.created_utc * 1000).toISOString()
      });
    }
  }
  
  // Generic news API format
  if (json.articles) {
    for (const article of json.articles) {
      allNews.push({
        title: article.title,
        url: article.url,
        points: 0,
        source: article.source?.name || 'News API',
        timestamp: article.publishedAt
      });
    }
  }
}

// Sort by points/popularity
allNews.sort((a, b) => b.points - a.points);

// Return top 15 for AI to analyze
return allNews.slice(0, 15).map(item => ({ json: item }));`
        },
        position: [1140, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.aggregate',
      version: 1,
      config: {
        name: 'Aggregate News Items',
        parameters: {
          aggregate: 'aggregateAllItemData',
          destinationFieldName: 'newsItems'
        },
        position: [1440, 400]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'AI News Summarizer',
        parameters: {
          text: `You are an AI news curator and summarizer. Analyze the following news items and:

1. Select the TOP 5 most important and interesting AI stories
2. For each story, write a concise 2-3 sentence summary
3. Format your response EXACTLY as follows:

🔥 TOP 5 AI NEWS STORIES

1️⃣ **[Story Title]**
[Your 2-3 sentence summary]
🔗 [URL]

2️⃣ **[Story Title]**
[Your 2-3 sentence summary]
🔗 [URL]

... and so on for all 5 stories.

News items to analyze:
{{ $json.newsItems }}

Remember: Be concise, engaging, and focus on the most impactful stories.`,
          options: {
            systemMessage: 'You are an expert AI news curator with deep knowledge of artificial intelligence, machine learning, and technology trends. You excel at identifying the most significant developments and explaining them clearly.'
          }
        },
        subnodes: {
          model: languageModel({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4o',
                options: {
                  temperature: 0.7,
                  maxTokens: 1500
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          }),
          memory: memory({
            type: '@n8n/n8n-nodes-langchain.memoryBufferWindow',
            version: 1.3,
            config: {
              name: 'Chat Memory (40 messages)',
              parameters: {
                contextWindowLength: 40
              }
            }
          })
        },
        position: [1740, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Extract Summary',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'summary',
                name: 'summary',
                value: '={{ $json.output }}',
                type: 'string'
              }
            ]
          }
        },
        position: [2040, 400]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.openAi',
      version: 2.1,
      config: {
        name: 'Generate AI News Image',
        parameters: {
          resource: 'image',
          operation: 'generate',
          model: 'dall-e-3',
          prompt: 'Create a modern, professional illustration representing artificial intelligence and technology news. Include elements like neural networks, digital circuits, futuristic interfaces, and abstract AI concepts. Style: clean, vibrant, tech-focused, suitable for a news digest header.',
          options: {
            size: '1024x1024',
            quality: 'standard',
            responseFormat: 'url'
          }
        },
        credentials: {
          openAiApi: newCredential('OpenAI API')
        },
        position: [2340, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Format Telegram Message',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Get the summary from the previous node
const summaryItem = $input.all().find(item => item.json.summary);
const imageItem = $input.all().find(item => item.json.data);

const summary = summaryItem?.json.summary || 'No summary available';
const imageUrl = imageItem?.json.data?.[0]?.url || '';

const today = new Date().toLocaleDateString('en-US', { 
  weekday: 'long', 
  year: 'numeric', 
  month: 'long', 
  day: 'numeric' 
});

const message = \`📰 **AI NEWS DIGEST**\n📅 \${today}\n\n\${summary}\n\n💬 Want to discuss these stories? Just reply to this message and I'll chat with you about the news!\`;

return [{ 
  json: { 
    message,
    imageUrl
  } 
}];`
        },
        position: [2640, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.telegram',
      version: 1.2,
      config: {
        name: 'Send to Telegram',
        parameters: {
          resource: 'message',
          operation: 'sendPhoto',
          chatId: placeholder('Your Telegram Chat ID (ask @get_id_bot)'),
          binaryData: false,
          file: '={{ $json.imageUrl }}',
          additionalFields: {
            caption: '={{ $json.message }}',
            parse_mode: 'Markdown'
          }
        },
        credentials: {
          telegramApi: newCredential('Telegram Bot')
        },
        position: [2940, 400]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });