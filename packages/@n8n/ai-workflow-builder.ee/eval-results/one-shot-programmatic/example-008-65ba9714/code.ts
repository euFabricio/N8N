return workflow('csv-to-sheets-batch', 'CSV to Google Sheets with Rate Limiting')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Processing',
        position: [240, 400]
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
        position: [540, 400]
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
            delimiter: ',',
            enableBOM: false,
            maxRowCount: -1
          }
        },
        position: [840, 400]
      }
    })
  )
  .then(
    splitInBatches({
      parameters: {
        batchSize: 100,
        options: {
          reset: false
        }
      },
      name: 'Process in Batches (100 rows)',
      position: [1140, 400]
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
              jsCode: `// Transform each row of data\nconst item = $input.item.json;\n\n// Example transformations:\n// 1. Convert field names to camelCase\n// 2. Clean up data\n// 3. Add calculated fields\n\nconst transformed = {\n  // Map your CSV columns to Google Sheets columns\n  // Example: if CSV has 'First Name', 'Last Name', 'Email'\n  firstName: item['First Name'] || item.firstName || '',\n  lastName: item['Last Name'] || item.lastName || '',\n  email: item['Email'] || item.email || '',\n  \n  // Add timestamp\n  processedAt: new Date().toISOString(),\n  \n  // Add any calculated fields\n  fullName: \`\${item['First Name'] || ''} \${item['Last Name'] || ''}\`.trim(),\n  \n  // Keep all original fields as well\n  ...item\n};\n\nreturn { json: transformed };`
            },
            position: [1440, 300]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.aggregate',
          version: 1,
          config: {
            name: 'Combine Batch Items',
            parameters: {
              aggregate: 'aggregateAllItemData',
              destinationFieldName: 'rows',
              include: 'allFields',
              options: {}
            },
            position: [1740, 300]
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
                value: placeholder('Select your Google Spreadsheet')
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
            position: [2040, 300]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.code',
          version: 2,
          config: {
            name: 'Rate Limit Delay',
            parameters: {
              mode: 'runOnceForAllItems',
              jsCode: `// Add a delay between batches to respect rate limits\n// Google Sheets API: 100 requests per 100 seconds per user\n// Adjust delay as needed\n\nconst delayMs = 1000; // 1 second delay between batches\n\nawait new Promise(resolve => setTimeout(resolve, delayMs));\n\nreturn $input.all();`
            },
            position: [2340, 300]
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
            name: 'Processing Complete',
            parameters: {
              mode: 'runOnceForAllItems',
              jsCode: `// All batches processed\nconst totalItems = $input.all().length;\n\nreturn [{\n  json: {\n    status: 'completed',\n    message: \`Successfully processed and uploaded \${totalItems} rows to Google Sheets\`,\n    completedAt: new Date().toISOString()\n  }\n}];`
            },
            position: [1440, 500]
          }
        })
      )
  )
  .add(
    sticky(
      '## CSV Processing Workflow\n\n**Features:**\n- Reads large CSV files from disk\n- Processes in batches of 100 rows\n- Transforms data with custom logic\n- Rate limiting (1 second between batches)\n- Uploads to Google Sheets\n\n**Setup:**\n1. Configure file path\n2. Connect Google Sheets credentials\n3. Customize transformation logic\n4. Adjust batch size and delay as needed',
      {
        color: 5,
        position: [220, 80],
        width: 400,
        height: 240
      }
    )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true,
    executionTimeout: 3600
  });