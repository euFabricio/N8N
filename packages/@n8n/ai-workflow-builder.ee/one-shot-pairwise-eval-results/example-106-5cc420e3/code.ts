return workflow('chat-history-webhook', 'Chat History Webhook')
  .add(trigger({
    type: 'n8n-nodes-base.webhook',
    version: 2.1,
    config: {
      name: 'Webhook Trigger',
      parameters: {
        httpMethod: 'GET',
        path: 'chat-history',
        responseMode: 'responseNode'
      },
      position: [240, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Fetch & Format Chat History',
      parameters: {
        mode: 'runOnceForAllItems',
        language: 'javaScript',
        jsCode: `// Get session ID from query parameter
const sessionId = $input.first().query.sessionId || 'default';

// In a real implementation, you would fetch from a database
// For now, we'll simulate chat history
const chatHistory = [
  { role: 'user', message: 'Hello!', timestamp: '2024-01-20 10:00:00' },
  { role: 'assistant', message: 'Hi! How can I help you today?', timestamp: '2024-01-20 10:00:05' },
  { role: 'user', message: 'What is the weather like?', timestamp: '2024-01-20 10:00:15' },
  { role: 'assistant', message: 'I can help you check the weather. Which city are you interested in?', timestamp: '2024-01-20 10:00:20' }
];

// Generate HTML
const html = \`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Chat History - Session \${sessionId}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      max-width: 800px;
      margin: 0 auto;
      padding: 20px;
      background-color: #f5f5f5;
    }
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 20px;
      border-radius: 10px;
      margin-bottom: 20px;
    }
    .header h1 {
      margin: 0;
      font-size: 24px;
    }
    .session-id {
      opacity: 0.9;
      font-size: 14px;
      margin-top: 5px;
    }
    .chat-container {
      background: white;
      border-radius: 10px;
      padding: 20px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    }
    .message {
      margin-bottom: 20px;
      padding: 15px;
      border-radius: 8px;
      position: relative;
    }
    .message.user {
      background-color: #e3f2fd;
      margin-left: 40px;
    }
    .message.assistant {
      background-color: #f3e5f5;
      margin-right: 40px;
    }
    .role {
      font-weight: bold;
      margin-bottom: 5px;
      text-transform: capitalize;
    }
    .message.user .role {
      color: #1976d2;
    }
    .message.assistant .role {
      color: #7b1fa2;
    }
    .timestamp {
      font-size: 12px;
      color: #666;
      margin-top: 8px;
    }
    .no-messages {
      text-align: center;
      color: #999;
      padding: 40px;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>💬 Chat History</h1>
    <div class="session-id">Session ID: \${sessionId}</div>
  </div>
  <div class="chat-container">
    \${chatHistory.length > 0 ? chatHistory.map(msg => \`
      <div class="message \${msg.role}">
        <div class="role">\${msg.role === 'user' ? '👤 User' : '🤖 Assistant'}</div>
        <div class="content">\${msg.message}</div>
        <div class="timestamp">\${msg.timestamp}</div>
      </div>
    \`).join('') : '<div class="no-messages">No messages found for this session.</div>'}
  </div>
</body>
</html>
\`;

return [{ json: { html, sessionId } }];`
      },
      position: [540, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.respondToWebhook',
    version: 1.5,
    config: {
      name: 'Return HTML',
      parameters: {
        options: {
          responseHeaders: {
            entries: [
              {
                name: 'Content-Type',
                value: 'text/html; charset=utf-8'
              }
            ]
          }
        },
        responseBody: '={{ $json.html }}'
      },
      position: [840, 300]
    }
  }));