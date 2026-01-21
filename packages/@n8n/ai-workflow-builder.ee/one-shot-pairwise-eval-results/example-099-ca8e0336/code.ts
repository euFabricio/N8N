return workflow('google-drive-organizer', 'AI-Powered Google Drive Organizer')
  // Trigger twice daily at 9 AM and 9 PM
  .add(trigger({
    type: 'n8n-nodes-base.scheduleTrigger',
    version: 1.3,
    config: {
      name: 'Twice Daily Trigger',
      parameters: {
        rule: {
          interval: [
            {
              field: 'hours',
              hoursInterval: 12,
              triggerAtHour: 9,
              triggerAtMinute: 0
            }
          ]
        }
      },
      position: [240, 400]
    }
  }))
  
  // Create 10 category folders in Google Drive
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Define Categories',
      parameters: {
        mode: 'runOnceForAllItems',
        jsCode: `// Define 10 main categories for file organization
const categories = [
  { name: 'Documents', description: 'Word docs, PDFs, text files, presentations' },
  { name: 'Spreadsheets', description: 'Excel files, CSV, Google Sheets' },
  { name: 'Images', description: 'Photos, graphics, screenshots, designs' },
  { name: 'Videos', description: 'Video files, recordings, movies' },
  { name: 'Audio', description: 'Music, podcasts, audio recordings' },
  { name: 'Archives', description: 'ZIP, RAR, compressed files' },
  { name: 'Code', description: 'Source code, scripts, development files' },
  { name: 'Data', description: 'Databases, JSON, XML, data files' },
  { name: 'Projects', description: 'Project files, work documents, proposals' },
  { name: 'Personal', description: 'Personal documents, receipts, forms' }
];

return categories.map(cat => ({ json: cat }));`
      },
      position: [540, 400]
    }
  }))
  
  // Create each category folder in Google Drive
  .then(node({
    type: 'n8n-nodes-base.googleDrive',
    version: 3,
    config: {
      name: 'Create Category Folders',
      parameters: {
        resource: 'folder',
        operation: 'create',
        name: '={{ $json.name }}',
        driveId: { mode: 'list', value: 'My Drive' },
        folderId: { mode: 'list', value: 'root', cachedResultName: '/ (Root folder)' },
        options: {}
      },
      credentials: {
        googleDriveOAuth2Api: newCredential('Google Drive Account')
      },
      onError: 'continueRegularOutput',
      position: [840, 400]
    }
  }))
  
  // List all files from Google Drive (excluding folders)
  .then(node({
    type: 'n8n-nodes-base.googleDrive',
    version: 3,
    config: {
      name: 'List All Files',
      parameters: {
        resource: 'fileFolder',
        operation: 'search',
        searchMethod: 'query',
        returnAll: true,
        filter: {
          whatToSearch: 'files',
          queryString: "mimeType != 'application/vnd.google-apps.folder' and trashed = false"
        },
        options: {}
      },
      credentials: {
        googleDriveOAuth2Api: newCredential('Google Drive Account')
      },
      position: [1140, 400]
    }
  }))
  
  // Extract and format file information for AI processing
  .then(node({
    type: 'n8n-nodes-base.set',
    version: 3.4,
    config: {
      name: 'Format File Data',
      parameters: {
        mode: 'manual',
        assignments: {
          assignments: [
            { id: 'fileId', name: 'fileId', value: '={{ $json.id }}', type: 'string' },
            { id: 'fileName', name: 'fileName', value: '={{ $json.name }}', type: 'string' },
            { id: 'mimeType', name: 'mimeType', value: '={{ $json.mimeType }}', type: 'string' },
            { id: 'fileExtension', name: 'fileExtension', value: '={{ $json.fileExtension || "none" }}', type: 'string' },
            { id: 'size', name: 'size', value: '={{ $json.size || 0 }}', type: 'number' },
            { id: 'modifiedTime', name: 'modifiedTime', value: '={{ $json.modifiedTime }}', type: 'string' }
          ]
        },
        options: {}
      },
      position: [1440, 400]
    }
  }))
  
  // Aggregate all files into a single item for AI processing
  .then(node({
    type: 'n8n-nodes-base.aggregate',
    version: 1,
    config: {
      name: 'Combine Files for AI',
      parameters: {
        aggregate: 'aggregateAllItemData',
        destinationFieldName: 'allFiles',
        include: 'allFields',
        options: {}
      },
      position: [1740, 400]
    }
  }))
  
  // AI Agent to categorize files using Google Gemini
  .then(node({
    type: '@n8n/n8n-nodes-langchain.agent',
    version: 3.1,
    config: {
      name: 'AI File Categorizer',
      parameters: {
        text: `You are a file organization expert. Analyze the following files and categorize each one into exactly ONE of these categories:

1. Documents - Word docs, PDFs, text files, presentations
2. Spreadsheets - Excel files, CSV, Google Sheets
3. Images - Photos, graphics, screenshots, designs
4. Videos - Video files, recordings, movies
5. Audio - Music, podcasts, audio recordings
6. Archives - ZIP, RAR, compressed files
7. Code - Source code, scripts, development files
8. Data - Databases, JSON, XML, data files
9. Projects - Project files, work documents, proposals
10. Personal - Personal documents, receipts, forms

Files to categorize:
{{ $json.allFiles }}

For each file, determine the most appropriate category based on:
- File name and extension
- MIME type
- File context and purpose

IMPORTANT: Every file MUST be assigned to exactly one category. No files should be left uncategorized.`,
        hasOutputParser: true,
        options: {
          systemMessage: 'You are a precise file categorization system. Always return structured data in the exact format specified.'
        }
      },
      subnodes: {
        model: node({
          type: '@n8n/n8n-nodes-langchain.lmChatGoogleGemini',
          version: 1,
          config: {
            name: 'Google Gemini Model',
            parameters: {
              modelName: 'models/gemini-2.0-flash-exp',
              options: {
                temperature: 0.3,
                maxOutputTokens: 8192
              }
            },
            credentials: {
              googlePalmApi: newCredential('Google Gemini API')
            }
          }
        }),
        outputParser: node({
          type: '@n8n/n8n-nodes-langchain.outputParserStructured',
          version: 1.3,
          config: {
            name: 'Structured Output',
            parameters: {
              jsonSchemaExample: {
                categorizedFiles: [
                  {
                    fileId: 'file123',
                    fileName: 'example.pdf',
                    category: 'Documents'
                  }
                ]
              },
              autoFix: true
            }
          }
        })
      },
      position: [2040, 400]
    }
  }))
  
  // Extract categorized files from AI response
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Extract Categorized Files',
      parameters: {
        mode: 'runOnceForAllItems',
        jsCode: `// Extract the categorized files from AI output
const aiOutput = $input.first().json;
const categorizedFiles = aiOutput.output?.categorizedFiles || aiOutput.categorizedFiles || [];

// Return each file as a separate item
return categorizedFiles.map(file => ({
  json: {
    fileId: file.fileId,
    fileName: file.fileName,
    category: file.category
  }
}));`
      },
      position: [2340, 400]
    }
  }))
  
  // Aggregate files by category
  .then(node({
    type: 'n8n-nodes-base.aggregate',
    version: 1,
    config: {
      name: 'Group by Category',
      parameters: {
        aggregate: 'aggregateIndividualFields',
        fieldsToAggregate: {
          fieldToAggregate: [
            {
              fieldToAggregate: 'fileId',
              renameField: false
            },
            {
              fieldToAggregate: 'fileName',
              renameField: false
            },
            {
              fieldToAggregate: 'category',
              renameField: false
            }
          ]
        },
        include: 'allFields',
        options: {}
      },
      position: [2640, 400]
    }
  }))
  
  // Split aggregated data back into individual items
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Prepare for Moving',
      parameters: {
        mode: 'runOnceForAllItems',
        jsCode: `// Get the aggregated data
const data = $input.first().json;
const fileIds = data.fileId || [];
const fileNames = data.fileName || [];
const categories = data.category || [];

// Create individual items for each file
const items = [];
for (let i = 0; i < fileIds.length; i++) {
  items.push({
    json: {
      fileId: fileIds[i],
      fileName: fileNames[i],
      category: categories[i]
    }
  });
}

return items;`
      },
      position: [2940, 400]
    }
  }))
  
  // Get folder ID for each category
  .then(node({
    type: 'n8n-nodes-base.googleDrive',
    version: 3,
    config: {
      name: 'Find Category Folder',
      parameters: {
        resource: 'fileFolder',
        operation: 'search',
        searchMethod: 'name',
        queryString: '={{ $json.category }}',
        returnAll: false,
        limit: 1,
        filter: {
          whatToSearch: 'folders'
        },
        options: {}
      },
      credentials: {
        googleDriveOAuth2Api: newCredential('Google Drive Account')
      },
      position: [3240, 400]
    }
  }))
  
  // Prepare data for moving files
  .then(node({
    type: 'n8n-nodes-base.set',
    version: 3.4,
    config: {
      name: 'Prepare Move Data',
      parameters: {
        mode: 'manual',
        assignments: {
          assignments: [
            { id: 'fileId', name: 'fileId', value: '={{ $json.fileId }}', type: 'string' },
            { id: 'folderId', name: 'folderId', value: '={{ $json.id }}', type: 'string' },
            { id: 'category', name: 'category', value: '={{ $json.category }}', type: 'string' }
          ]
        },
        options: {}
      },
      position: [3540, 400]
    }
  }))
  
  // Move files to their category folders
  .then(node({
    type: 'n8n-nodes-base.googleDrive',
    version: 3,
    config: {
      name: 'Move File to Category',
      parameters: {
        resource: 'file',
        operation: 'move',
        fileId: { mode: 'id', value: '={{ $json.fileId }}' },
        driveId: { mode: 'list', value: 'My Drive' },
        folderId: { mode: 'id', value: '={{ $json.folderId }}' }
      },
      credentials: {
        googleDriveOAuth2Api: newCredential('Google Drive Account')
      },
      position: [3840, 400]
    }
  }))
  
  // Summary of organized files
  .then(node({
    type: 'n8n-nodes-base.aggregate',
    version: 1,
    config: {
      name: 'Organization Summary',
      parameters: {
        aggregate: 'aggregateAllItemData',
        destinationFieldName: 'organizedFiles',
        include: 'allFields',
        options: {}
      },
      position: [4140, 400]
    }
  }));