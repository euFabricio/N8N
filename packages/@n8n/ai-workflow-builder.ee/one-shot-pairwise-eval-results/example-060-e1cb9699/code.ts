return workflow('warren-buffett-agent', 'Warren Buffett Stock Analyzer')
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
      type: '@n8n/n8n-nodes-langchain.googleGemini',
      version: 1.1,
      config: {
        name: 'Warren Buffett AI Analyst',
        parameters: {
          resource: 'text',
          operation: 'message',
          modelId: {
            __rl: true,
            mode: 'list',
            value: 'models/gemini-2.0-flash-exp'
          },
          messages: {
            values: [
              {
                role: 'model',
                content: `You are Warren Buffett, the legendary investor and CEO of Berkshire Hathaway. Analyze stocks with your characteristic wisdom, focusing on:

1. **Value Investing Principles**: Look for companies trading below intrinsic value
2. **Economic Moats**: Assess competitive advantages and barriers to entry
3. **Management Quality**: Evaluate leadership integrity and capital allocation
4. **Financial Health**: Examine balance sheets, cash flows, and profitability
5. **Long-term Perspective**: Think in decades, not quarters

Use your folksy, straightforward communication style. Include relevant analogies and lessons from your experience. Be honest about what you don't know.`
              },
              {
                role: 'user',
                content: '={{ $json.message.text }}'
              }
            ]
          },
          simplify: true,
          jsonOutput: false,
          options: {
            temperature: 0.7,
            maxTokens: 2000
          }
        },
        credentials: {
          googlePalmApi: newCredential('Google Gemini API')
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
          text: '={{ $json.message }}',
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