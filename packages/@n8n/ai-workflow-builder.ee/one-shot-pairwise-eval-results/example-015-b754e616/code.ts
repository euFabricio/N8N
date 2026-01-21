return workflow('typeform-to-bigquery', 'Typeform to BigQuery Sync')
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Daily Schedule',
        parameters: {
          rule: {
            interval: [
              {
                field: 'days',
                daysInterval: 1,
                triggerAtHour: 9,
                triggerAtMinute: 0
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
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Fetch Typeform Responses',
        parameters: {
          authentication: 'genericCredentialType',
          method: 'GET',
          url: placeholder('https://api.typeform.com/forms/{form_id}/responses'),
          sendQuery: false,
          sendHeaders: false,
          sendBody: false
        },
        credentials: {
          httpHeaderAuth: newCredential('Typeform API')
        },
        position: [540, 300],
        notes: 'Configure Typeform credentials with:\n- Name: Authorization\n- Value: Bearer YOUR_TOKEN'
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.googleBigQuery',
      version: 2.1,
      config: {
        name: 'Insert into BigQuery',
        parameters: {
          authentication: 'serviceAccount',
          resource: 'database',
          operation: 'insert',
          projectId: {
            __rl: true,
            mode: 'list',
            value: placeholder('your-gcp-project-id')
          },
          datasetId: {
            __rl: true,
            mode: 'list',
            value: placeholder('your-dataset-id')
          },
          tableId: {
            __rl: true,
            mode: 'list',
            value: placeholder('your-table-id')
          },
          dataMode: 'autoMap'
        },
        credentials: {
          googleApi: newCredential('Google BigQuery Service Account')
        },
        position: [840, 300],
        notes: 'Auto-maps Typeform response fields to BigQuery table columns'
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });