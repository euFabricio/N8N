return workflow('nightly-news-digest', 'Nightly News Digest with AI Summaries and Images')
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Every Night at Midnight',
        parameters: {
          rule: {
            interval: [{
              field: 'days',
              daysInterval: 1,
              triggerAtHour: 0,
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
        name: 'Fetch News from NewsAPI',
        parameters: {
          authentication: 'none',
          method: 'GET',
          url: '=https://newsapi.org/v2/top-headlines?country=us&apiKey={{ placeholder("Your NewsAPI API Key") }}',
          sendQuery: false,
          sendHeaders: false,
          sendBody: false,
          options: {}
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
        name: 'Extract Top 5 Stories',
        parameters: {
          mode: 'runOnceForAllItems',
          language: 'javaScript',
          jsCode: `// Extract top 5 articles from NewsAPI response
const articles = $input.first().articles || [];

// Filter out articles without images and take top 5
const topStories = articles
  .filter(article => article.urlToImage && article.title && article.description)
  .slice(0, 5)
  .map((article, index) => ({
    json: {
      index: index + 1,
      title: article.title,
      description: article.description,
      url: article.url,
      imageUrl: article.urlToImage,
      source: article.source?.name || 'Unknown',
      publishedAt: article.publishedAt,
      content: article.content || article.description
    }
  }));

return topStories;`
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.openAi',
      version: 2.1,
      config: {
        name: 'Summarize Article with GPT',
        parameters: {
          resource: 'text',
          operation: 'response',
          modelId: {
            __rl: true,
            mode: 'list',
            value: 'gpt-4o-mini'
          },
          responses: {
            values: [
              {
                type: 'text',
                role: 'system',
                content: 'You are a professional news summarizer. Create concise, engaging summaries of news articles in 2-3 sentences. Focus on the key facts and why it matters.'
              },
              {
                type: 'text',
                role: 'user',
                content: '={{ "Summarize this article:\n\nTitle: " + $json.title + "\n\nContent: " + $json.content }}'
              }
            ]
          },
          simplify: true,
          options: {
            temperature: 0.7,
            maxTokens: 150
          }
        },
        credentials: {
          openAiApi: newCredential('OpenAI API')
        },
        position: [1140, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.openAi',
      version: 2.1,
      config: {
        name: 'Generate Story Image with DALL-E',
        parameters: {
          resource: 'image',
          operation: 'generate',
          model: 'dall-e-3',
          prompt: '={{ "Create a professional news illustration for this headline: " + $json.title + ". Style: modern, clean, journalistic, high quality" }}',
          options: {
            size: '1024x1024',
            quality: 'standard',
            n: 1
          }
        },
        credentials: {
          openAiApi: newCredential('OpenAI API')
        },
        position: [1440, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format Final Output',
        parameters: {
          mode: 'manual',
          duplicateItem: false,
          assignments: {
            assignments: [
              {
                id: '1',
                name: 'storyNumber',
                value: '={{ $json.index }}',
                type: 'number'
              },
              {
                id: '2',
                name: 'headline',
                value: '={{ $json.title }}',
                type: 'string'
              },
              {
                id: '3',
                name: 'aiSummary',
                value: '={{ $json.message }}',
                type: 'string'
              },
              {
                id: '4',
                name: 'originalUrl',
                value: '={{ $json.url }}',
                type: 'string'
              },
              {
                id: '5',
                name: 'source',
                value: '={{ $json.source }}',
                type: 'string'
              },
              {
                id: '6',
                name: 'publishedAt',
                value: '={{ $json.publishedAt }}',
                type: 'string'
              },
              {
                id: '7',
                name: 'generatedImageUrl',
                value: '={{ $json.data && $json.data[0] ? $json.data[0].url : "" }}',
                type: 'string'
              },
              {
                id: '8',
                name: 'originalImageUrl',
                value: '={{ $json.imageUrl }}',
                type: 'string'
              }
            ]
          },
          options: {}
        },
        position: [1740, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });