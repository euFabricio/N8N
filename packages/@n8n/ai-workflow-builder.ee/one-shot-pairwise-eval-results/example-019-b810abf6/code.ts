return workflow('tableau-to-sheets', 'Transfer Tableau Data to Google Sheets')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Transfer',
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Fetch Tableau Data',
        parameters: {
          authentication: 'genericCredentialType',
          method: 'GET',
          url: placeholder('Your Tableau URL (e.g., https://your-server/api/3.x/sites/site-id/views)'),
          sendHeaders: true,
          specifyHeaders: 'keypair',
          headerParameters: {
            parameters: [
              {
                name: 'X-Tableau-Auth',
                value: placeholder('Your Tableau Personal Access Token')
              },
              {
                name: 'Content-Type',
                value: 'application/json'
              }
            ]
          }
        },
        position: [540, 300],
        notes: 'Authenticates with Tableau using PAT and fetches data from the specified URL. Replace the URL with your actual Tableau API endpoint that includes site ID and view/workbook details.'
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Write to Google Sheets',
        parameters: {
          resource: 'sheet',
          operation: 'append',
          documentId: {
            __rl: true,
            mode: 'url',
            value: placeholder('Your Google Sheets URL (e.g., https://docs.google.com/spreadsheets/d/SPREADSHEET_ID)')
          },
          sheetName: placeholder('Sheet name (e.g., Sheet1)'),
          options: {
            dataMode: 'autoMapInputData'
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [840, 300],
        notes: 'Appends the Tableau data to your Google Sheet. The data will be automatically mapped from the HTTP Request response.'
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });