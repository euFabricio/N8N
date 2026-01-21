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
  { name: 'Spreadsheets', description: 'Excel files, CSV, data tables' },
  { name: 'Images', description: 'Photos, graphics, screenshots, designs' },
  { name: 'Videos', description: 'Video files, recordings, movies' },
  { name: 'Audio', description: 'Music, podcasts, sound files' },
  { name: 'Archives', description: 'ZIP, RAR, compressed files' },
  { name: 'Code', description: 'Source code, scripts, development files' },
  { name: 'Design', description: 'Figma, Sketch, design assets, mockups' },
  { name: 'Data', description: 'Databases, JSON, XML, data exports' },
  { name: 'Other', description: 'Miscellaneous files that don\'t fit other categories' }
];

return categories.map(cat => ({ json: cat }));`
      },
      position: [540, 400]
    }
  }))
  
  // Create folders for each category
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
      position: [840, 400],
      continueOnFail: true,
      notes: 'Creates folders if they don\'t exist. Continues on fail if folder already exists.'
    }
  }))
  
  // List all files from Google Drive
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
            { id: 'fileExtension', name: 'fileExtension', value: '={{ $json.fileExtension || "" }}', type: 'string' },
            { id: 'size', name: 'size', value: '={{ $json.size || 0 }}', type: 'number' },
            { id: 'modifiedTime', name: 'modifiedTime', value: '={{ $json.modifiedTime || "" }}', type: 'string' }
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
      name: 'Aggregate Files for AI',
      parameters: {
        aggregate: 'aggregateAllItemData',
        destinationFieldName: 'files',
        include: 'allFields',
        options: {}
      },
      position: [1740, 400]
    }
  }))
  
  // AI Agent to categorize files
  .then(node({
    type: '@n8n/n8n-nodes-langchain.agent',
    version: 3.1,
    config: {
      name: 'AI File Categorizer',
      parameters: {
        text: `You are a file organization expert. Analyze the following files and categorize each one into exactly ONE of these categories:

1. Documents - Word docs, PDFs, text files, presentations
2. Spreadsheets - Excel files, CSV, data tables
3. Images - Photos, graphics, screenshots, designs
4. Videos - Video files, recordings, movies
5. Audio - Music, podcasts, sound files
6. Archives - ZIP, RAR, compressed files
7. Code - Source code, scripts, development files
8. Design - Figma, Sketch, design assets, mockups
9. Data - Databases, JSON, XML, data exports
10. Other - Miscellaneous files that don't fit other categories

Files to categorize:
{{ JSON.stringify($json.files, null, 2) }}

For each file, determine the most appropriate category based on:
- File name and extension
- MIME type
- File context and purpose

Return a categorization for EVERY file. No file should be left uncategorized.`,
        hasOutputParser: true,
        options: {
          systemMessage: 'You are an expert at organizing files. Always categorize every file into one of the provided categories. Use the "Other" category only when a file truly doesn\'t fit any other category.'
        }
      },
      subnodes: {
        model: languageModel({
          type: '@n8n/n8n-nodes-langchain.lmChatGoogleGemini',
          version: 1,
          config: {
            name: 'Google Gemini Model',
            parameters: {
              modelName: 'models/gemini-2.0-flash-exp',
              options: {
                temperature: 0.3,
                maxOutputTokens: 8000
              }
            },
            credentials: {
              googlePalmApi: newCredential('Google Gemini API')
            }
          }
        }),
        outputParser: outputParser({
          type: '@n8n/n8n-nodes-langchain.outputParserStructured',
          version: 1.3,
          config: {
            name: 'Structured Output',
            parameters: {
              schemaType: 'fromJson',
              jsonSchemaExample: {
                categorizedFiles: [
                  {
                    fileId: 'file123',
                    fileName: 'example.pdf',
                    category: 'Documents',
                    reason: 'PDF document file'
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
  
  // Extract categorized files array
  .then(node({
    type: 'n8n-nodes-base.set',
    version: 3.4,
    config: {
      name: 'Extract Categorized Files',
      parameters: {
        mode: 'manual',
        assignments: {
          assignments: [
            { id: 'categorizedFiles', name: 'categorizedFiles', value: '={{ $json.output.categorizedFiles }}', type: 'array' }
          ]
        },
        options: {}
      },
      position: [2340, 400]
    }
  }))
  
  // Convert array to individual items
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Split to Items',
      parameters: {
        mode: 'runOnceForAllItems',
        jsCode: `const categorizedFiles = $input.first().json.categorizedFiles;
return categorizedFiles.map(file => ({ json: file }));`
      },
      position: [2640, 400]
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
        include: 'specifiedFields',
        fieldsToInclude: 'fileId,fileName,category',
        options: {
          groupByFields: 'category'
        }
      },
      position: [2940, 400]
    }
  }))
  
  // Process each category group
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Prepare for Moving',
      parameters: {
        mode: 'runOnceForEachItem',
        jsCode: `// Get the category and file arrays
const category = $json.category[0];
const fileIds = $json.fileId;
const fileNames = $json.fileName;

// Create individual items for each file to move
const items = [];
for (let i = 0; i < fileIds.length; i++) {
  items.push({
    fileId: fileIds[i],
    fileName: fileNames[i],
    category: category
  });
}

return items.map(item => ({ json: item }));`
      },
      position: [3240, 400]
    }
  }))
  
  // Get folder IDs for each category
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
      position: [3540, 400]
    }
  }))
  
  // Prepare move operation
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
            { id: 'fileName', name: 'fileName', value: '={{ $json.fileName }}', type: 'string' },
            { id: 'category', name: 'category', value: '={{ $json.category }}', type: 'string' },
            { id: 'targetFolderId', name: 'targetFolderId', value: '={{ $json.id }}', type: 'string' }
          ]
        },
        options: {}
      },
      position: [3840, 400]
    }
  }))
  
  // Move files to category folders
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
        folderId: { mode: 'id', value: '={{ $json.targetFolderId }}' }
      },
      credentials: {
        googleDriveOAuth2Api: newCredential('Google Drive Account')
      },
      position: [4140, 400],
      continueOnFail: true,
      notes: 'Moves each file to its categorized folder'
    }
  }))
  
  // Summary of moved files
  .then(node({
    type: 'n8n-nodes-base.aggregate',
    version: 1,
    config: {
      name: 'Summary Report',
      parameters: {
        aggregate: 'aggregateIndividualFields',
        fieldsToAggregate: {
          fieldToAggregate: [
            {
              fieldToAggregate: 'fileName',
              renameField: true,
              outputFieldName: 'movedFiles'
            },
            {
              fieldToAggregate: 'category',
              renameField: true,
              outputFieldName: 'categories'
            }
          ]
        },
        include: 'allFields',
        options: {}
      },
      position: [4440, 400]
    }
  }))
  
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });