return workflow('newsletter-automation', 'Fantacalcio Newsletter Automation')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Newsletter Creation',
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Fetch Fantacalcio RSS Feed',
        parameters: {
          method: 'GET',
          url: 'https://www.fantacalcio.it/feed',
          options: {
            response: {
              response: {
                responseFormat: 'text'
              }
            }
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
        name: 'Parse RSS Feed',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Parse RSS/XML feed and extract articles
const xml2js = require('xml2js');
const parser = new xml2js.Parser();

const rssData = $input.first().body;
const result = await parser.parseStringPromise(rssData);

const items = result.rss?.channel?.[0]?.item || [];

const articles = items.map((item, index) => {
  // Extract image from content or media tags
  let imageUrl = '';
  
  // Try to get image from media:content
  if (item['media:content'] && item['media:content'][0]?.$ && item['media:content'][0].$.url) {
    imageUrl = item['media:content'][0].$.url;
  }
  // Try to get image from enclosure
  else if (item.enclosure && item.enclosure[0]?.$ && item.enclosure[0].$.url) {
    imageUrl = item.enclosure[0].$.url;
  }
  // Try to extract from content:encoded or description
  else if (item['content:encoded'] || item.description) {
    const content = item['content:encoded']?.[0] || item.description?.[0] || '';
    const imgMatch = content.match(/<img[^>]+src="([^"]+)"/);
    if (imgMatch) {
      imageUrl = imgMatch[1];
    }
  }
  
  // Extract clean description/abstract
  let description = item.description?.[0] || '';
  // Remove HTML tags for clean text
  description = description.replace(/<[^>]*>/g, '').trim();
  // Limit to 200 characters
  if (description.length > 200) {
    description = description.substring(0, 200) + '...';
  }
  
  return {
    json: {
      title: item.title?.[0] || 'No title',
      link: item.link?.[0] || '',
      description: description,
      pubDate: item.pubDate?.[0] || '',
      imageUrl: imageUrl,
      index: index
    }
  };
});

return articles;`
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Select Top 10 Articles with ChatGPT',
        parameters: {
          text: `You are a sports journalist expert in Italian fantasy football (Fantacalcio). 

Analyze the following articles and select the 10 MOST RELEVANT and IMPORTANT ones for fantasy football players. Consider:
- Transfer news and rumors
- Player injuries and fitness updates
- Tactical analysis affecting player performance
- Match previews and predictions
- Statistical insights
- Team news

Articles data:
{{ $json }}

Return ONLY a JSON array with the indices of the 10 most important articles, ordered by relevance (most important first).
Format: {"selectedIndices": [3, 7, 1, 15, 22, 8, 12, 5, 18, 9]}

Do not include any explanation, only the JSON.`,
          hasOutputParser: false,
          options: {}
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
          })
        },
        position: [1140, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Build Newsletter HTML',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Get the AI response with selected indices
const aiResponse = $input.last().output;

// Parse the JSON response from AI
let selectedIndices = [];
try {
  const parsed = JSON.parse(aiResponse);
  selectedIndices = parsed.selectedIndices || [];
} catch (e) {
  // If parsing fails, try to extract array from text
  const match = aiResponse.match(/\[([\d,\\s]+)\]/);
  if (match) {
    selectedIndices = match[1].split(',').map(n => parseInt(n.trim()));
  }
}

// Get all articles from the Parse RSS Feed node
const allArticles = $('Parse RSS Feed').all();

// Select the top 10 articles based on AI selection
const selectedArticles = selectedIndices
  .slice(0, 10)
  .map(index => allArticles.find(article => article.json.index === index))
  .filter(article => article !== undefined);

// Build HTML newsletter
const htmlContent = \`
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Fantacalcio Newsletter</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
      background-color: #f4f4f4;
    }
    .header {
      background-color: #0066cc;
      color: white;
      padding: 30px 20px;
      text-align: center;
      border-radius: 10px 10px 0 0;
    }
    .header h1 {
      margin: 0;
      font-size: 28px;
    }
    .content {
      background-color: white;
      padding: 20px;
    }
    .article {
      margin-bottom: 30px;
      padding-bottom: 20px;
      border-bottom: 2px solid #e0e0e0;
    }
    .article:last-child {
      border-bottom: none;
    }
    .article-number {
      display: inline-block;
      background-color: #0066cc;
      color: white;
      width: 30px;
      height: 30px;
      line-height: 30px;
      text-align: center;
      border-radius: 50%;
      font-weight: bold;
      margin-right: 10px;
    }
    .article-title {
      font-size: 20px;
      font-weight: bold;
      color: #0066cc;
      margin: 10px 0;
      text-decoration: none;
    }
    .article-title:hover {
      text-decoration: underline;
    }
    .article-image {
      width: 100%;
      height: auto;
      border-radius: 8px;
      margin: 15px 0;
    }
    .article-description {
      color: #666;
      font-size: 14px;
      line-height: 1.5;
    }
    .article-date {
      color: #999;
      font-size: 12px;
      margin-top: 10px;
    }
    .read-more {
      display: inline-block;
      margin-top: 10px;
      padding: 8px 16px;
      background-color: #0066cc;
      color: white;
      text-decoration: none;
      border-radius: 5px;
      font-size: 14px;
    }
    .read-more:hover {
      background-color: #0052a3;
    }
    .footer {
      background-color: #333;
      color: white;
      padding: 20px;
      text-align: center;
      font-size: 12px;
      border-radius: 0 0 10px 10px;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>⚽ Fantacalcio Newsletter</h1>
    <p>Le 10 notizie più importanti di oggi</p>
  </div>
  
  <div class="content">
    \${selectedArticles.map((article, index) => \`
      <div class="article">
        <div>
          <span class="article-number">\${index + 1}</span>
          <a href="\${article.json.link}" class="article-title">\${article.json.title}</a>
        </div>
        \${article.json.imageUrl ? \`<img src="\${article.json.imageUrl}" alt="\${article.json.title}" class="article-image" />\` : ''}
        <p class="article-description">\${article.json.description}</p>
        <p class="article-date">📅 \${article.json.pubDate}</p>
        <a href="\${article.json.link}" class="read-more">Leggi l'articolo completo →</a>
      </div>
    \`).join('')}
  </div>
  
  <div class="footer">
    <p>Newsletter automatica generata da n8n</p>
    <p>© \${new Date().getFullYear()} Fantacalcio.it</p>
  </div>
</body>
</html>
\`;

return [{
  json: {
    html: htmlContent,
    subject: \`⚽ Fantacalcio Newsletter - \${new Date().toLocaleDateString('it-IT', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}\`,
    articleCount: selectedArticles.length
  }
}];`
        },
        position: [1440, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.gmail',
      version: 2.2,
      config: {
        name: 'Send Newsletter via Gmail',
        parameters: {
          resource: 'message',
          operation: 'send',
          sendTo: placeholder('Enter recipient email address(es)'),
          subject: '={{ $json.subject }}',
          emailType: 'html',
          message: '={{ $json.html }}',
          options: {}
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail OAuth2')
        },
        position: [1740, 300]
      }
    })
  )
  .settings({
    timezone: 'Europe/Rome'
  });