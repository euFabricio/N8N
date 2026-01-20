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
        name: 'Sign In to Tableau',
        parameters: {
          authentication: 'none',
          method: 'POST',
          url: placeholder('Your Tableau Server URL + /api/3.x/auth/signin'),
          sendBody: true,
          contentType: 'json',
          specifyBody: 'json',
          jsonBody: {
            credentials: {
              personalAccessTokenName: placeholder('Your PAT Token Name'),
              personalAccessTokenSecret: placeholder('Your PAT Token Secret'),
              site: {
                contentUrl: placeholder('Your Site Content URL (leave empty for default site)')
              }
            }
          },
          sendHeaders: true,
          specifyHeaders: 'keypair',
          headerParameters: {
            parameters: [
              {
                name: 'Content-Type',
                value: 'application/json'
              },
              {
                name: 'Accept',
                value: 'application/json'
              }
            ]
          }
        },
        position: [540, 300]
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
          authentication: 'none',
          method: 'GET',
          url: placeholder('Your Tableau data URL (e.g., /api/3.x/sites/{site-id}/views/{view-id}/data)'),
          sendHeaders: true,
          specifyHeaders: 'keypair',
          headerParameters: {
            parameters: [
              {
                name: 'X-Tableau-Auth',
                value: '={{ $json.credentials.token }}'
              },
              {
                name: 'Accept',
                value: 'application/json'
              }
            ]
          }
        },
        position: [840, 300],
        notes: 'Uses the authentication token from the sign-in response to fetch data from Tableau'
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Append to Google Sheets',
        parameters: {
          resource: 'sheet',
          operation: 'append',
          documentId: { __rl: true, mode: 'list', value: placeholder('Select your Google Sheet') },
          sheetName: placeholder('Sheet name (e.g., Sheet1)'),
          options: {
            valueInputMode: 'RAW'
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [1140, 300],
        notes: 'Appends the Tableau data to your Google Sheet. Make sure the data structure matches your sheet columns.'
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });