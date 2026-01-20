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
        name: 'Check if New Entries Exist',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Check if there are any new entries
const items = $input.all();

if (items.length === 0) {
  // No new entries, return empty to stop workflow
  return [];
}

// Pass through all items if there are new entries
return items.map(item => ({ json: item }));`
        },
        position: [840, 300]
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
          jsCode: `// Format all new entries into a readable summary
const items = $input.all();
const count = items.length;

// Create a formatted message
let summary = \`🔔 *${count} New Database ${count === 1 ? 'Entry' : 'Entries'}*\\n\\n\`;

items.forEach((item, index) => {
  summary += \`*Entry ${index + 1}:*\\n\`;
  
  // Format each field from the database row
  Object.keys(item).forEach(key => {
    const value = item[key];
    // Format the value nicely
    const displayValue = value instanceof Date 
      ? value.toLocaleString() 
      : JSON.stringify(value);
    summary += \`  • ${key}: ${displayValue}\\n\`;
  });
  
  summary += \`\\n\`;
});

summary += \`_Checked at: ${new Date().toLocaleString()}_\`;

return [{ json: { summary, count, entries: items } }];`
        },
        position: [1140, 300]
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
            value: placeholder('Select your Slack channel (e.g., #database-alerts)')
          },
          messageType: 'text',
          text: '={{ $json.summary }}'
        },
        credentials: {
          slackApi: newCredential('Slack API Credentials')
        },
        position: [1440, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });