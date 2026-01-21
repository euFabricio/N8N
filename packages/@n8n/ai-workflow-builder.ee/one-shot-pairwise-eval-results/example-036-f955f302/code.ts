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
          jsCode: `const xml = $input.first().data;\n\nconst parseRSS = (xmlString) => {\n  const items = [];\n  const itemRegex = /<item[^>]*>([\\s\\S]*?)<\\/item>/gi;\n  const matches = xmlString.matchAll(itemRegex);\n  \n  for (const match of matches) {\n    const itemXml = match[1];\n    \n    const getField = (field) => {\n      const regex = new RegExp(\`<\${field}[^>]*>([\\\\s\\\\S]*?)<\\/\${field}>\`, 'i');\n      const match = itemXml.match(regex);\n      if (match) {\n        return match[1]\n          .replace(/<!\\[CDATA\\[/g, '')\n          .replace(/\\]\\]>/g, '')\n          .replace(/<[^>]+>/g, '')\n          .replace(/&amp;/g, '&')\n          .replace(/&lt;/g, '<')\n          .replace(/&gt;/g, '>')\n          .replace(/&quot;/g, '\"')\n          .replace(/&#039;/g, \"'\"\n          .trim();\n      }\n      return '';\n    };\n    \n    const getImage = () => {\n      const mediaMatch = itemXml.match(/<media:content[^>]*url=\"([^\"]+)\"/i);\n      if (mediaMatch) return mediaMatch[1];\n      \n      const contentMatch = itemXml.match(/<img[^>]*src=\"([^\"]+)\"/i);\n      if (contentMatch) return contentMatch[1];\n      \n      return '';\n    };\n    \n    items.push({\n      title: getField('title'),\n      link: getField('link'),\n      description: getField('description'),\n      pubDate: getField('pubDate'),\n      image: getImage(),\n      content: getField('content:encoded') || getField('description')\n    });\n  }\n  \n  return items;\n};\n\nconst articles = parseRSS(xml);\n\nreturn articles.map(article => ({ json: article }));`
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
        name: 'Select Top 10 Articles with AI',
        parameters: {
          text: `Analyze these Fantacalcio (Italian fantasy football) articles and select the 10 MOST IMPORTANT and RELEVANT ones for a newsletter.\n\nCriteria for selection:\n- Breaking news and urgent updates\n- Player injuries and lineup changes\n- Transfer market news\n- Match previews and tactical analysis\n- Expert tips for fantasy football managers\n\nFor each selected article, return a JSON array with this exact structure:\n[\n  {\n    \"title\": \"article title\",\n    \"link\": \"article url\",\n    \"description\": \"brief summary (max 150 characters)\",\n    \"image\": \"image url if available\",\n    \"reason\": \"why this article is important\"\n  }\n]\n\nReturn ONLY the JSON array, nothing else. Select exactly 10 articles.`,
          options: {
            systemMessage: 'You are an expert in Italian football and Fantacalcio. You understand what news is most valuable for fantasy football managers.'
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
        name: 'Create HTML Newsletter',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `const aiResponse = $input.first().output;\n\nlet selectedArticles = [];\ntry {\n  const jsonMatch = aiResponse.match(/\\[\\s\\S]*\\]/);\n  if (jsonMatch) {\n    selectedArticles = JSON.parse(jsonMatch[0]);\n  } else {\n    selectedArticles = JSON.parse(aiResponse);\n  }\n} catch (error) {\n  selectedArticles = $input.all().slice(0, 10).map(item => ({\n    title: item.json.title || '',\n    link: item.json.link || '',\n    description: item.json.description || '',\n    image: item.json.image || ''\n  }));\n}\n\nconst createNewsletter = (articles) => {\n  const articleCards = articles.map((article, index) => \`\n    <tr>\n      <td style=\"padding: 20px 0; border-bottom: 1px solid #e0e0e0;\">\n        <table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\">\n          <tr>\n            \${article.image ? \`\n            <td width=\"150\" style=\"padding-right: 20px; vertical-align: top;\">\n              <img src=\"\${article.image}\" alt=\"\${article.title}\" style=\"width: 150px; height: auto; border-radius: 8px; display: block;\" />\n            </td>\n            \` : ''}\n            <td style=\"vertical-align: top;\">\n              <h3 style=\"margin: 0 0 10px 0; font-size: 18px; color: #1a1a1a; font-weight: 600;\">\n                <a href=\"\${article.link}\" style=\"color: #1a73e8; text-decoration: none;\">\${index + 1}. \${article.title}</a>\n              </h3>\n              <p style=\"margin: 0 0 10px 0; font-size: 14px; color: #5f6368; line-height: 1.6;\">\n                \${article.description}\n              </p>\n              <a href=\"\${article.link}\" style=\"display: inline-block; padding: 8px 16px; background-color: #1a73e8; color: white; text-decoration: none; border-radius: 4px; font-size: 14px; font-weight: 500;\">Leggi di più →</a>\n            </td>\n          </tr>\n        </table>\n      </td>\n    </tr>\n  \`).join('');\n\n  return \`\n<!DOCTYPE html>\n<html lang=\"it\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n  <title>Fantacalcio Newsletter</title>\n</head>\n<body style=\"margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;\">\n  <table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background-color: #f5f5f5; padding: 20px 0;\">\n    <tr>\n      <td align=\"center\">\n        <table width=\"600\" cellpadding=\"0\" cellspacing=\"0\" style=\"background-color: white; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);\">\n          <tr>\n            <td style=\"background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; border-radius: 8px 8px 0 0; text-align: center;\">\n              <h1 style=\"margin: 0; color: white; font-size: 32px; font-weight: 700;\">⚽ Fantacalcio Newsletter</h1>\n              <p style=\"margin: 10px 0 0 0; color: rgba(255,255,255,0.9); font-size: 16px;\">Le 10 notizie più importanti di oggi</p>\n              <p style=\"margin: 5px 0 0 0; color: rgba(255,255,255,0.8); font-size: 14px;\">\${new Date().toLocaleDateString('it-IT', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>\n            </td>\n          </tr>\n          <tr>\n            <td style=\"padding: 30px;\">\n              <table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\">\n                \${articleCards}\n              </table>\n            </td>\n          </tr>\n          <tr>\n            <td style=\"background-color: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; text-align: center;\">\n              <p style=\"margin: 0 0 10px 0; font-size: 14px; color: #5f6368;\">\n                Questa newsletter è stata creata automaticamente da n8n\n              </p>\n              <p style=\"margin: 0; font-size: 12px; color: #9aa0a6;\">\n                Fonte: <a href=\"https://www.fantacalcio.it\" style=\"color: #1a73e8; text-decoration: none;\">Fantacalcio.it</a>\n              </p>\n            </td>\n          </tr>\n        </table>\n      </td>\n    </tr>\n  </table>\n</body>\n</html>\n  \`.trim();\n};\n\nconst htmlNewsletter = createNewsletter(selectedArticles);\n\nreturn [{ \n  json: { \n    newsletter: htmlNewsletter,\n    articleCount: selectedArticles.length,\n    subject: \`⚽ Fantacalcio Newsletter - \${new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}\`,\n    selectedArticles: selectedArticles\n  } \n}];`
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
          sendTo: placeholder('Enter recipient email address'),
          subject: '={{ $json.subject }}',
          emailType: 'html',
          message: '={{ $json.newsletter }}',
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
    timezone: 'Europe/Rome',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });