return workflow('newsletter-automation', 'Fantacalcio Newsletter Automation')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Newsletter Creation',
        position: [240, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.rssFeedRead',
      version: 1.2,
      config: {
        name: 'Read Fantacalcio RSS Feed',
        parameters: {
          url: 'https://www.fantacalcio.it/feed'
        },
        position: [460, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.aggregate',
      version: 1,
      config: {
        name: 'Aggregate Feed Items',
        parameters: {
          aggregate: 'aggregateAllItemData',
          destinationFieldName: 'articles',
          include: 'allFields'
        },
        position: [680, 400]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'AI Article Selector',
        parameters: {
          text: `You are an expert content curator for fantasy football (Fantacalcio) news.

Analyze the following RSS feed articles and select the 10 MOST RELEVANT and INTERESTING articles for a newsletter.

Articles data: {{ $json.articles }}

Criteria for selection:
1. Prioritize breaking news and important updates
2. Focus on player transfers, injuries, and team news
3. Include tactical analysis and match previews
4. Ensure variety in topics (don't select 10 articles about the same topic)
5. Prefer recent articles

Return EXACTLY 10 articles in JSON format with this structure:
{
  "selectedArticles": [
    {
      "title": "article title",
      "link": "article url",
      "description": "article abstract/description",
      "image": "image url if available, otherwise empty string",
      "pubDate": "publication date"
    }
  ]
}

IMPORTANT: Return ONLY valid JSON, no additional text or explanation.`,
          hasOutputParser: false
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4o',
                options: {
                  temperature: 0.3,
                  maxTokens: 4000
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          })
        },
        position: [900, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Format Newsletter HTML',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Extract the AI response and parse the selected articles
const aiResponse = $input.first().output;
let selectedArticles;

try {
  // Try to parse the AI response as JSON
  const parsed = JSON.parse(aiResponse);
  selectedArticles = parsed.selectedArticles || [];
} catch (e) {
  // If parsing fails, try to extract JSON from the response
  const jsonMatch = aiResponse.match(/\{[\\s\\S]*\}/);
  if (jsonMatch) {
    const parsed = JSON.parse(jsonMatch[0]);
    selectedArticles = parsed.selectedArticles || [];
  } else {
    selectedArticles = [];
  }
}

// Generate HTML newsletter
const currentDate = new Date().toLocaleDateString('it-IT', { 
  weekday: 'long', 
  year: 'numeric', 
  month: 'long', 
  day: 'numeric' 
});

let html = \`
<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Newsletter Fantacalcio - \${currentDate}</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      max-width: 800px;
      margin: 0 auto;
      padding: 20px;
      background-color: #f4f4f4;
    }
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 30px;
      text-align: center;
      border-radius: 10px 10px 0 0;
    }
    .header h1 {
      margin: 0;
      font-size: 32px;
    }
    .header p {
      margin: 10px 0 0 0;
      font-size: 16px;
      opacity: 0.9;
    }
    .content {
      background: white;
      padding: 30px;
      border-radius: 0 0 10px 10px;
    }
    .article {
      margin-bottom: 40px;
      padding-bottom: 30px;
      border-bottom: 2px solid #eee;
    }
    .article:last-child {
      border-bottom: none;
    }
    .article-number {
      display: inline-block;
      background: #667eea;
      color: white;
      width: 30px;
      height: 30px;
      line-height: 30px;
      text-align: center;
      border-radius: 50%;
      font-weight: bold;
      margin-bottom: 10px;
    }
    .article img {
      width: 100%;
      height: auto;
      border-radius: 8px;
      margin: 15px 0;
    }
    .article h2 {
      color: #667eea;
      margin: 10px 0;
      font-size: 24px;
    }
    .article h2 a {
      color: #667eea;
      text-decoration: none;
    }
    .article h2 a:hover {
      text-decoration: underline;
    }
    .article-meta {
      color: #888;
      font-size: 14px;
      margin-bottom: 10px;
    }
    .article-description {
      color: #555;
      font-size: 16px;
      line-height: 1.8;
    }
    .read-more {
      display: inline-block;
      margin-top: 10px;
      padding: 10px 20px;
      background: #667eea;
      color: white;
      text-decoration: none;
      border-radius: 5px;
      font-weight: bold;
    }
    .read-more:hover {
      background: #5568d3;
    }
    .footer {
      text-align: center;
      padding: 20px;
      color: #888;
      font-size: 14px;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>⚽ Newsletter Fantacalcio</h1>
    <p>Le 10 notizie più importanti di oggi - \${currentDate}</p>
  </div>
  
  <div class="content">
\`;

// Add each article
selectedArticles.forEach((article, index) => {
  html += \`
    <div class="article">
      <div class="article-number">\${index + 1}</div>
      <h2><a href="\${article.link}" target="_blank">\${article.title}</a></h2>
      \${article.pubDate ? \`<div class="article-meta">📅 \${article.pubDate}</div>\` : ''}
      \${article.image ? \`<img src="\${article.image}" alt="\${article.title}" onerror="this.style.display='none'">\` : ''}
      <div class="article-description">\${article.description}</div>
      <a href="\${article.link}" target="_blank" class="read-more">Leggi l'articolo completo →</a>
    </div>
  \`;
});

html += \`
  </div>
  
  <div class="footer">
    <p>Questa newsletter è stata generata automaticamente da n8n</p>
    <p>© \${new Date().getFullYear()} Fantacalcio Newsletter</p>
  </div>
</body>
</html>
\`;

return [{
  json: {
    html: html,
    subject: \`⚽ Newsletter Fantacalcio - \${currentDate} - Top 10 Notizie\`,
    articleCount: selectedArticles.length,
    articles: selectedArticles
  }
}];`
        },
        position: [1120, 400]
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
          sendTo: placeholder('Enter recipient email address(es) - comma separated'),
          subject: '={{ $json.subject }}',
          emailType: 'html',
          message: '={{ $json.html }}',
          options: {}
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail OAuth2')
        },
        notes: 'For testing purposes. In production, replace this node with Mailup integration for bulk sending.',
        notesInFlow: true,
        position: [1340, 400]
      }
    })
  )
  .settings({
    timezone: 'Europe/Rome',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });