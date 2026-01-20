return workflow('nightly-news-digest', 'Nightly News Digest with AI Summaries and Images')
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Every Night at 8 PM',
        parameters: {
          rule: {
            interval: [{
              field: 'days',
              daysInterval: 1,
              triggerAtHour: 20,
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
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Fetch Top News from NewsAPI',
        parameters: {
          authentication: 'none',
          method: 'GET',
          url: 'https://newsapi.org/v2/top-headlines',
          sendQuery: true,
          specifyQuery: 'keypair',
          queryParameters: {
            parameters: [
              { name: 'country', value: 'us' },
              { name: 'pageSize', value: '10' },
              { name: 'apiKey', value: placeholder('Your NewsAPI key from https://newsapi.org') }
            ]
          }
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
        name: 'Extract and Filter Top 5 Articles',
        parameters: {
          mode: 'runOnceForAllItems',
          language: 'javaScript',
          jsCode: `// Extract articles from NewsAPI response
const articles = $input.first().articles || [];

// Filter out articles without images or descriptions
const validArticles = articles
  .filter(article => 
    article.title && 
    article.description && 
    article.urlToImage
  )
  .slice(0, 5); // Take top 5

// Return formatted articles
return validArticles.map(article => ({
  json: {
    title: article.title,
    description: article.description,
    url: article.url,
    imageUrl: article.urlToImage,
    source: article.source?.name || 'Unknown',
    publishedAt: article.publishedAt
  }
}));`
        },
        position: [840, 300]
      }
    })
  )
  .then(
    splitInBatches({ 
      parameters: { batchSize: 1 },
      name: 'Process Each Article',
      position: [1140, 300]
    })
    .each()
    .then(
      node({
        type: '@n8n/n8n-nodes-langchain.openAi',
        version: 2.1,
        config: {
          name: 'Summarize Article with GPT-4',
          parameters: {
            resource: 'text',
            operation: 'response',
            modelId: { __rl: true, mode: 'list', value: 'gpt-4o-mini' },
            responses: {
              values: [
                {
                  type: 'text',
                  role: 'system',
                  content: 'You are a professional news summarizer. Create concise, engaging summaries of news articles in 2-3 sentences.'
                },
                {
                  type: 'text',
                  role: 'user',
                  content: '={{ "Summarize this article:\n\nTitle: " + $json.title + "\n\nDescription: " + $json.description }}'
                }
              ]
            },
            simplify: true
          },
          credentials: {
            openAiApi: newCredential('OpenAI API')
          },
          position: [1440, 400]
        }
      })
    )
    .then(
      node({
        type: '@n8n/n8n-nodes-langchain.openAi',
        version: 2.1,
        config: {
          name: 'Generate Image with DALL-E',
          parameters: {
            resource: 'image',
            operation: 'generate',
            model: 'dall-e-3',
            prompt: '={{ "Create a professional news illustration for this headline: " + $json.title + ". Style: modern, clean, journalistic." }}',
            options: {
              size: '1024x1024',
              quality: 'standard'
            }
          },
          credentials: {
            openAiApi: newCredential('OpenAI API')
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
          name: 'Combine Article Data',
          parameters: {
            mode: 'manual',
            assignments: {
              assignments: [
                { id: '1', name: 'title', value: '={{ $json.title }}', type: 'string' },
                { id: '2', name: 'summary', value: '={{ $json.message }}', type: 'string' },
                { id: '3', name: 'originalDescription', value: '={{ $json.description }}', type: 'string' },
                { id: '4', name: 'url', value: '={{ $json.url }}', type: 'string' },
                { id: '5', name: 'source', value: '={{ $json.source }}', type: 'string' },
                { id: '6', name: 'publishedAt', value: '={{ $json.publishedAt }}', type: 'string' },
                { id: '7', name: 'originalImageUrl', value: '={{ $json.imageUrl }}', type: 'string' },
                { id: '8', name: 'generatedImageUrl', value: '={{ $json.data?.[0]?.url }}', type: 'string' }
              ]
            }
          },
          position: [2040, 400]
        }
      })
    )
    .loop()
    .done()
    .then(
      node({
        type: 'n8n-nodes-base.set',
        version: 3.4,
        config: {
          name: 'Format Final Digest',
          parameters: {
            mode: 'manual',
            assignments: {
              assignments: [
                { id: '1', name: 'digestTitle', value: '={{ "Daily News Digest - " + $now.toFormat("MMMM dd, yyyy") }}', type: 'string' },
                { id: '2', name: 'totalArticles', value: '={{ $json.length }}', type: 'number' },
                { id: '3', name: 'generatedAt', value: '={{ $now.toISO() }}', type: 'string' },
                { id: '4', name: 'articles', value: '={{ $json }}', type: 'array' }
              ]
            }
          },
          position: [2340, 300]
        }
      })
    )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });