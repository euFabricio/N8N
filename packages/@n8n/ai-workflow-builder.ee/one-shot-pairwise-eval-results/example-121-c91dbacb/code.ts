return workflow('eval-1768906850011-1a1onishi', 'Find Matching Rows in Google Sheets')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start',
        position: [240, 300]
      }
    })
  )
  .then(
    merge([
      // Branch 1: Read first Google Sheet
      node({
        type: 'n8n-nodes-base.googleSheets',
        version: 4.7,
        config: {
          name: 'Read Sheet 1',
          parameters: {
            resource: 'sheet',
            operation: 'read',
            documentId: { __rl: true, mode: 'list', value: placeholder('Select first Google Sheet') },
            sheetName: placeholder('Enter sheet name for first sheet'),
            options: {}
          },
          credentials: {
            googleSheetsOAuth2Api: newCredential('Google Sheets Account')
          },
          position: [540, 200]
        }
      }),
      // Branch 2: Read second Google Sheet
      node({
        type: 'n8n-nodes-base.googleSheets',
        version: 4.7,
        config: {
          name: 'Read Sheet 2',
          parameters: {
            resource: 'sheet',
            operation: 'read',
            documentId: { __rl: true, mode: 'list', value: placeholder('Select second Google Sheet') },
            sheetName: placeholder('Enter sheet name for second sheet'),
            options: {}
          },
          credentials: {
            googleSheetsOAuth2Api: newCredential('Google Sheets Account')
          },
          position: [540, 400]
        }
      })
    ], {
      name: 'Merge Sheets',
      parameters: {
        mode: 'combine',
        combineBy: 'combineByFields',
        advanced: false,
        fieldsToMatchString: 'id',
        joinMode: 'keepMatches',
        outputDataFrom: 'both'
      },
      version: 3.2
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Format Matching Rows',
        parameters: {
          mode: 'runOnceForAllItems',
          language: 'javaScript',
          jsCode: `// Get all matching items\nconst matchingRows = $input.all();\n\n// Return formatted results\nreturn matchingRows.map(item => ({\n  json: {\n    id: item.id,\n    matchCount: 1,\n    ...item\n  }\n}));`
        },
        position: [1140, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York'
  });