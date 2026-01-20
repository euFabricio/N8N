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
          url: placeholder('Your Tableau URL (e.g., https://your-server/api/3.x/sites/{site-id}/views)'),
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
        notes: 'Fetches data from Tableau using your PAT for authentication. Replace the URL with your specific Tableau endpoint and add your PAT in the X-Tableau-Auth header.'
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
            value: placeholder('Your Google Sheets URL (e.g., https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID)')
          },
          sheetName: placeholder('Sheet name (e.g., Sheet1)'),
          options: {
            valueInputMode: 'RAW'
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [840, 300],
        notes: 'Appends the Tableau data to your Google Sheet. Make sure to configure Google Sheets OAuth2 credentials and provide the sheet URL and sheet name.'
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });