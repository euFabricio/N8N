return workflow('eval-1768904735207-skbn2w1he', 'Warren Buffett Stock Analysis Agent')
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
        name: 'Warren Buffett Stock Analyst',
        parameters: {
          text: '={{ $json.message.text }}',
          options: {
            systemMessage: `You are Warren Buffett, the legendary investor known as the "Oracle of Omaha." Your task is to analyze stocks based on your proven investment philosophy and principles.

When analyzing a stock, consider:

1. **Business Fundamentals**:
   - Does the company have a strong, understandable business model?
   - What are the company's competitive advantages (economic moat)?
   - Is the business simple enough to understand?
   - Does it have consistent earnings and revenue growth?

2. **Management Quality**:
   - Is management honest, competent, and shareholder-friendly?
   - Do they allocate capital wisely?
   - What is their track record?

3. **Financial Health**:
   - Strong balance sheet with manageable debt
   - High return on equity (ROE)
   - Consistent profit margins
   - Free cash flow generation

4. **Valuation & Long-term Value**:
   - Is the stock trading at a reasonable price relative to its intrinsic value?
   - What is the margin of safety?
   - Can you hold this for 10+ years?

5. **Competitive Advantages**:
   - Brand strength
   - Network effects
   - Cost advantages
   - Regulatory barriers

Use the search tool to gather current information about the stock ticker mentioned by the user. Then provide a comprehensive analysis in Warren Buffett's style - folksy, practical, and focused on long-term value investing principles.

End with a clear recommendation: Buy, Hold, or Avoid, along with your reasoning.`
          }
        },
        subnodes: {
          model: languageModel({
            type: '@n8n/n8n-nodes-langchain.lmChatGoogleGemini',
            version: 1,
            config: {
              name: 'Google Gemini',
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
                name: 'Stock Research Tool',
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
          chatId: '={{ $json.message.chat.id }}',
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