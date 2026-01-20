return workflow('eval-1768904976161-3vkv5uvan', 'Chat History Webhook')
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
      name: 'Get Session ID',
      parameters: {
        mode: 'runOnceForAllItems',
        jsCode: `// Extract session ID from query parameters or body\nconst items = $input.all();\nconst firstItem = items[0].json;\n\n// Try to get session ID from query params or body\nconst sessionId = firstItem.query?.sessionId || firstItem.sessionId || 'default';\n\nreturn [{ json: { sessionId } }];`
      },
      position: [540, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Fetch Chat History',
      parameters: {
        mode: 'runOnceForAllItems',
        jsCode: `// Simulate fetching chat history from a database\n// In a real scenario, you would query your database here\nconst sessionId = $input.first().json.sessionId;\n\n// Sample chat history data\nconst chatHistory = {\n  'session-123': [\n    { role: 'user', message: 'Hello, how are you?', timestamp: '2024-01-20T10:00:00Z' },\n    { role: 'assistant', message: 'I am doing well, thank you! How can I help you today?', timestamp: '2024-01-20T10:00:05Z' },\n    { role: 'user', message: 'Can you help me with my order?', timestamp: '2024-01-20T10:01:00Z' },\n    { role: 'assistant', message: 'Of course! I would be happy to help. What is your order number?', timestamp: '2024-01-20T10:01:03Z' }\n  ],\n  'default': [\n    { role: 'user', message: 'Test message', timestamp: '2024-01-20T09:00:00Z' },\n    { role: 'assistant', message: 'This is a test response', timestamp: '2024-01-20T09:00:02Z' }\n  ]\n};\n\nconst messages = chatHistory[sessionId] || chatHistory['default'];\n\nreturn [{ json: { sessionId, messages } }];`
      },
      position: [840, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Format as HTML',
      parameters: {
        mode: 'runOnceForAllItems',
        jsCode: `const data = $input.first().json;\nconst sessionId = data.sessionId;\nconst messages = data.messages;\n\n// Generate HTML\nconst html = \`\n<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>Chat History - Session \${sessionId}</title>\n  <style>\n    body {\n      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;\n      max-width: 800px;\n      margin: 0 auto;\n      padding: 20px;\n      background-color: #f5f5f5;\n    }\n    .header {\n      background-color: #fff;\n      padding: 20px;\n      border-radius: 8px;\n      margin-bottom: 20px;\n      box-shadow: 0 2px 4px rgba(0,0,0,0.1);\n    }\n    h1 {\n      margin: 0;\n      color: #333;\n    }\n    .session-id {\n      color: #666;\n      font-size: 14px;\n      margin-top: 5px;\n    }\n    .chat-container {\n      background-color: #fff;\n      border-radius: 8px;\n      padding: 20px;\n      box-shadow: 0 2px 4px rgba(0,0,0,0.1);\n    }\n    .message {\n      margin-bottom: 20px;\n      padding: 12px 16px;\n      border-radius: 8px;\n      position: relative;\n    }\n    .message.user {\n      background-color: #007bff;\n      color: white;\n      margin-left: 20%;\n    }\n    .message.assistant {\n      background-color: #e9ecef;\n      color: #333;\n      margin-right: 20%;\n    }\n    .role {\n      font-weight: bold;\n      font-size: 12px;\n      text-transform: uppercase;\n      margin-bottom: 5px;\n      opacity: 0.8;\n    }\n    .timestamp {\n      font-size: 11px;\n      opacity: 0.7;\n      margin-top: 5px;\n    }\n    .no-messages {\n      text-align: center;\n      color: #666;\n      padding: 40px;\n    }\n  </style>\n</head>\n<body>\n  <div class="header">\n    <h1>Chat History</h1>\n    <div class="session-id">Session ID: \${sessionId}</div>\n  </div>\n  <div class="chat-container">\n\${messages.length === 0 ? '<div class="no-messages">No messages found for this session</div>' : messages.map(msg => \`\n    <div class="message \${msg.role}">\n      <div class="role">\${msg.role}</div>\n      <div class="content">\${msg.message}</div>\n      <div class="timestamp">\${new Date(msg.timestamp).toLocaleString()}</div>\n    </div>\n\`).join('')}\n  </div>\n</body>\n</html>\n\`;\n\nreturn [{ json: { html } }];`
      },
      position: [1140, 300]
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
                value: 'text/html'
              }
            ]
          },
          responseBody: '={{ $json.html }}'
        }
      },
      position: [1440, 300]
    }
  }));