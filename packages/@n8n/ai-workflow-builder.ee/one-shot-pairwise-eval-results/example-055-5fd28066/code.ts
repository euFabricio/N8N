return workflow('scheduled-http-extract', 'Scheduled HTTP Data Extraction')
  .add(trigger({
    type: 'n8n-nodes-base.scheduleTrigger',
    version: 1.2,
    config: {
      name: 'Every Hour',
      parameters: {
        rule: {
          interval: [{ field: 'hours', hoursInterval: 1 }]
        }
      },
      position: [240, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.httpRequest',
    version: 4.2,
    config: {
      name: 'Extract Data',
      parameters: {
        method: 'GET',
        url: placeholder('Enter the API endpoint URL to extract data from')
      },
      position: [540, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.set',
    version: 3.4,
    config: {
      name: 'Format Response',
      parameters: {
        mode: 'manual',
        fields: {
          values: [
            { name: 'extractedData', stringValue: '={{ $json }}' },
            { name: 'timestamp', stringValue: '={{ $now.toISO() }}' }
          ]
        }
      },
      position: [840, 300]
    }
  }));