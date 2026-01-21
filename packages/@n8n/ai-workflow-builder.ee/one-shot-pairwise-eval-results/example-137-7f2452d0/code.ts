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
  // Step 1: Fetch Site ID and details from Tableau
  .then(
    node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Get Tableau Site Details',
        parameters: {
          authentication: 'none',
          method: 'GET',
          url: placeholder('Your Tableau URL to fetch site ID (e.g., https://your-server/api/3.x/sites)'),
          sendHeaders: true,
          specifyHeaders: 'keypair',
          headerParameters: {
            parameters: [
              {
                name: 'X-Tableau-Auth',
                value: placeholder('Your Tableau Personal Access Token (PAT)')
              },
              {
                name: 'Content-Type',
                value: 'application/json'
              }
            ]
          }
        },
        position: [540, 300]
      }
    })
  )
  // Step 2: Fetch Tableau data using the site ID
  .then(
    node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Fetch Tableau Data',
        parameters: {
          authentication: 'none',
          method: 'GET',
          url: placeholder('Tableau data endpoint URL (e.g., https://your-server/api/3.x/sites/{{ $json.site.id }}/workbooks)'),
          sendHeaders: true,
          specifyHeaders: 'keypair',
          headerParameters: {
            parameters: [
              {
                name: 'X-Tableau-Auth',
                value: placeholder('Your Tableau Personal Access Token (PAT)')
              },
              {
                name: 'Content-Type',
                value: 'application/json'
              }
            ]
          }
        },
        position: [840, 300]
      }
    })
  )
  // Step 3: Write data to Google Sheets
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
            mode: 'list',
            value: placeholder('Select your Google Sheets document')
          },
          sheetName: placeholder('Sheet name (e.g., Sheet1)'),
          options: {
            valueInputMode: 'RAW'
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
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