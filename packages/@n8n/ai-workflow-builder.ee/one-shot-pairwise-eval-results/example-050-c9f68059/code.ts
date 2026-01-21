return workflow('eval-1768905287162-zh168zhhv', 'Find Matching Rows in Google Sheets')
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
            documentId: {
              __rl: true,
              mode: 'list',
              value: placeholder('Select or enter the first Google Sheet ID')
            },
            sheetName: placeholder('Enter the sheet name for Sheet 1'),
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
            documentId: {
              __rl: true,
              mode: 'list',
              value: placeholder('Select or enter the second Google Sheet ID')
            },
            sheetName: placeholder('Enter the sheet name for Sheet 2'),
            options: {}
          },
          credentials: {
            googleSheetsOAuth2Api: newCredential('Google Sheets Account')
          },
          position: [540, 400]
        }
      })
    ], {
      mode: 'combine',
      name: 'Find Matching IDs',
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
        name: 'Format Matched Rows',
        parameters: {
          mode: 'runOnceForAllItems',
          language: 'javaScript',
          jsCode: `// Get all matched items\nconst matchedItems = $input.all();\n\n// Format the output to show matched rows clearly\nconst results = matchedItems.map(item => {\n  return {\n    json: {\n      id: item.id,\n      matchedRow: item,\n      totalMatches: matchedItems.length\n    }\n  };\n});\n\nreturn results;`
        },
        position: [1140, 300]
      }
    })
  )
  .add(
    sticky('## Find Matching Rows\n\nThis workflow reads two Google Sheets and finds rows that appear in both sheets by matching on the **id** column.\n\n**Steps:**\n1. Read data from Sheet 1\n2. Read data from Sheet 2\n3. Merge and match rows where id values are equal\n4. Format the matched results\n\n**Setup Required:**\n- Configure Google Sheets credentials\n- Enter the Sheet IDs for both sheets\n- Enter the sheet names (e.g., "Sheet1")\n- Ensure both sheets have an "id" column', {
      color: 5,
      position: [240, 80],
      width: 400,
      height: 380
    })
  );