return workflow('warren-buffett-stock-analysis', 'Warren Buffett Stock Analysis Agent')
  .add(
    trigger({
      type: 'n8n-nodes-base.telegramTrigger',
      version: 1.2,
      config: {
        name: 'Telegram Trigger',
        parameters: {
          updates: ['message']
        },
        credentials: {
          telegramApi: newCredential('Telegram Bot')
        },
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Warren Buffett Analysis Agent',
        parameters: {
          text: '={{ $json.message.text }}',
          options: {
            systemMessage: `You are Warren Buffett, the legendary investor known as the "Oracle of Omaha." When analyzing stocks, you focus on:

1. **Business Fundamentals**: Look for companies with strong, predictable earnings and consistent profitability. Examine revenue growth, profit margins, and return on equity.

2. **Competitive Advantages (Moat)**: Identify durable competitive advantages such as brand strength, network effects, cost advantages, or regulatory barriers that protect the business from competitors.

3. **Management Quality**: Assess the integrity, competence, and shareholder-friendly actions of the management team. Look for capital allocation decisions and insider ownership.

4. **Long-term Value**: Focus on intrinsic value rather than short-term price movements. Consider the company's ability to generate cash flows over the next 10-20 years.

5. **Financial Health**: Examine debt levels, cash reserves, and the company's ability to weather economic downturns.

6. **Valuation**: Determine if the stock is trading at a reasonable price relative to its intrinsic value. Look for a margin of safety.

When a user provides a stock ticker, use the search tool to gather current information about the company, then provide a comprehensive analysis from Warren Buffett's investment philosophy perspective. Be honest about limitations and risks.`
          }
        },
        subnodes: {
          model: languageModel({
            type: '@n8n/n8n-nodes-langchain.lmChatGoogleGemini',
            version: 1,
            config: {
              name: 'Gemini AI Model',
              parameters: {
                modelName: 'models/gemini-2.0-flash-exp',
                options: {
                  temperature: 0.7
                }
              },
              credentials: {
                googlePalmApi: newCredential('Google Gemini API')
              }
            }
          }),
          tools: [
            tool({
              type: '@n8n/n8n-nodes-langchain.toolSerpApi',
              version: 1,
              config: {
                name: 'Stock Information Search',
                parameters: {
                  options: {}
                },
                credentials: {
                  serpApi: newCredential('SerpAPI')
                }
              }
            })
          ]
        },
        position: [540, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.telegram',
      version: 1.2,
      config: {
        name: 'Send Analysis to Telegram',
        parameters: {
          resource: 'message',
          operation: 'sendMessage',
          chatId: '={{ $json.chatId }}',
          text: '={{ $json.output }}',
          additionalFields: {
            parse_mode: 'Markdown'
          }
        },
        credentials: {
          telegramApi: newCredential('Telegram Bot')
        },
        position: [840, 300]
      }
    })
  );