return workflow('database-monitor', 'Database Monitor with Slack Notifications')
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Every 5 Minutes',
        parameters: {
          rule: {
            interval: [
              {
                field: 'minutes',
                minutesInterval: 5
              }
            ]
          }
        },
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.postgres',
      version: 2.6,
      config: {
        name: 'Query New Entries',
        parameters: {
          operation: 'executeQuery',
          query: placeholder('SQL query to fetch new entries (e.g., SELECT * FROM entries WHERE created_at > NOW() - INTERVAL \'5 minutes\' ORDER BY created_at DESC)')
        },
        credentials: {
          postgres: newCredential('Database Connection')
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
        name: 'Format Summary',
        parameters: {
          mode: 'runOnceForAllItems',
          language: 'javaScript',
          jsCode: `// Get all new entries
const entries = $input.all();

// If no new entries, return empty result
if (entries.length === 0) {
  return [{ json: { hasNewEntries: false, summary: 'No new entries found.' } }];
}

// Format entries into a readable summary
const summary = entries.map((entry, index) => {
  const data = entry.json;
  return \`\${index + 1}. Entry ID: \${data.id || 'N/A'}\n   Created: \${data.created_at || 'N/A'}\n   Details: \${JSON.stringify(data, null, 2)}\`;
}).join('\n\n');

const formattedMessage = \`🔔 *New Database Entries Detected*\n\nFound \${entries.length} new \${entries.length === 1 ? 'entry' : 'entries'}:\n\n\${summary}\`;

return [{
  json: {
    hasNewEntries: true,
    count: entries.length,
    summary: formattedMessage,
    entries: entries.map(e => e.json)
  }
}];`
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.slack',
      version: 2.4,
      config: {
        name: 'Send Slack Notification',
        parameters: {
          resource: 'message',
          operation: 'post',
          select: 'channel',
          channelId: {
            __rl: true,
            mode: 'list',
            value: placeholder('Select your Slack channel')
          },
          messageType: 'text',
          text: '={{ $json.summary }}'
        },
        credentials: {
          slackApi: newCredential('Slack Bot Token')
        },
        position: [1140, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });