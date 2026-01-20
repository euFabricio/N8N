return workflow('csv-to-sheets-batch', 'CSV to Google Sheets with Rate Limiting')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Processing',
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.readWriteFile',
      version: 1.1,
      config: {
        name: 'Read CSV File',
        parameters: {
          operation: 'read',
          fileSelector: placeholder('Path to your CSV file (e.g., /data/input.csv)'),
          options: {}
        },
        position: [540, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.extractFromFile',
      version: 1.1,
      config: {
        name: 'Parse CSV to JSON',
        parameters: {
          operation: 'csv',
          binaryPropertyName: 'data',
          options: {
            headerRow: true,
            delimiter: ','
          }
        },
        position: [840, 300]
      }
    })
  )
  .then(
    splitInBatches({ 
      parameters: { 
        batchSize: 100,
        options: {}
      },
      name: 'Process in Batches',
      version: 3,
      position: [1140, 300]
    })
      .each()
      .then(
        node({
          type: 'n8n-nodes-base.code',
          version: 2,
          config: {
            name: 'Transform Data',
            parameters: {
              mode: 'runOnceForEachItem',
              jsCode: `// Transform each row of CSV data\nconst item = $input.item.json;\n\n// Example transformations:\n// 1. Convert field names to camelCase\n// 2. Parse dates\n// 3. Calculate derived fields\n// 4. Clean/validate data\n\nconst transformed = {\n  // Map your CSV columns to desired output format\n  // Example: if CSV has 'First Name', 'Last Name', 'Email'\n  fullName: (item['First Name'] || '') + ' ' + (item['Last Name'] || ''),\n  email: (item['Email'] || '').toLowerCase().trim(),\n  processedDate: new Date().toISOString(),\n  // Add your custom transformations here\n  ...item // Include all original fields\n};\n\nreturn { json: transformed };`
            },
            position: [1440, 200]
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
              documentId: {
                __rl: true,
                mode: 'list',
                value: placeholder('Select your Google Sheets document')
              },
              sheetName: placeholder('Sheet name (e.g., Sheet1)'),
              options: {
                useAppend: true,
                valueInputMode: 'RAW'
              }
            },
            credentials: {
              googleSheetsOAuth2Api: newCredential('Google Sheets Account')
            },
            position: [1740, 200]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.wait',
          version: 1.1,
          config: {
            name: 'Rate Limit Delay',
            parameters: {
              resume: 'timeInterval',
              amount: 2,
              unit: 'seconds'
            },
            notes: 'Wait 2 seconds between batches to avoid API rate limits',
            notesInFlow: true,
            position: [2040, 200]
          }
        })
      )
      .loop()
      .done()
      .then(
        node({
          type: 'n8n-nodes-base.code',
          version: 2,
          config: {
            name: 'Summary Report',
            parameters: {
              mode: 'runOnceForAllItems',
              jsCode: `// Generate a summary of the processing\nconst allItems = $input.all();\n\nconst summary = {\n  totalRecordsProcessed: allItems.length,\n  completedAt: new Date().toISOString(),\n  status: 'success',\n  message: \`Successfully processed \${allItems.length} records and uploaded to Google Sheets\`\n};\n\nreturn [{ json: summary }];`
            },
            position: [1440, 400]
          }
        })
      )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });