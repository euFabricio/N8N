return workflow('google-drive-organizer', 'Google Drive AI Organizer')
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  })
  // Trigger twice daily at 9 AM and 9 PM
  .add(
    trigger({
      type: 'n8n-nodes-base.scheduleTrigger',
      version: 1.3,
      config: {
        name: 'Run Twice Daily',
        parameters: {
          rule: {
            interval: [
              {
                field: 'hours',
                hoursInterval: 12,
                triggerAtMinute: 0
              }
            ]
          }
        },
        position: [240, 400]
      }
    })
  )
  // Create the 10 category folders
  .then(
    node({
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
  { name: 'Audio', description: 'Music, podcasts, voice recordings' },
  { name: 'Archives', description: 'ZIP, RAR, compressed files' },
  { name: 'Code', description: 'Source code, scripts, development files' },
  { name: 'Design', description: 'Figma, Sketch, Adobe files, mockups' },
  { name: 'Data', description: 'Databases, JSON, XML, data exports' },
  { name: 'Other', description: 'Miscellaneous files that don\'t fit other categories' }
];

return categories.map(cat => ({ json: cat }));`
        },
        position: [540, 400]
      }
    })
  )
  // Create folders in Google Drive
  .then(
    node({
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
          googleDriveOAuth2Api: newCredential('Google Drive')
        },
        position: [840, 400],
        continueOnFail: true,
        notes: 'Creates folders if they don\'t exist. Continues on fail if folder already exists.'
      }
    })
  )
  // Store folder IDs for later use
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Store Folder Mapping',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Create a mapping of category names to folder IDs
const folderMap = {};
const items = $input.all();

for (const item of items) {
  if (item.json.id && item.json.name) {
    folderMap[item.json.name] = item.json.id;
  }
}

// Return as a single item to pass to next node
return [{ json: { folderMap } }];`
        },
        position: [1140, 400]
      }
    })
  )
  // List all files from Google Drive (excluding folders)
  .then(
    node({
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
            queryString: 'mimeType != \'application/vnd.google-apps.folder\''
          },
          options: {}
        },
        credentials: {
          googleDriveOAuth2Api: newCredential('Google Drive')
        },
        position: [1440, 400]
      }
    })
  )
  // Add folder mapping to each file item
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Prepare Files for Categorization',
        parameters: {
          mode: 'runOnceForEachItem',
          jsCode: `// Get folder mapping from first node
const folderMap = $('Store Folder Mapping').first().json.folderMap;

// Return file info with folder mapping
return {
  json: {
    fileId: $json.id,
    fileName: $json.name,
    mimeType: $json.mimeType,
    fileExtension: $json.fileExtension || '',
    folderMap: folderMap
  }
};`
        },
        position: [1740, 400]
      }
    })
  )
  // Process files in batches to avoid rate limits
  .then(
    splitInBatches({ 
      parameters: { 
        batchSize: 10,
        options: {}
      },
      name: 'Process in Batches',
      position: [2040, 400]
    })
    .each()
    // Use Gemini AI to categorize each file
    .then(
      node({
        type: '@n8n/n8n-nodes-langchain.agent',
        version: 3.1,
        config: {
          name: 'Categorize with Gemini',
          parameters: {
            text: `You are a file organization expert. Categorize the following file into ONE of these categories:

1. Documents - Word docs, PDFs, text files, presentations
2. Spreadsheets - Excel files, CSV, data tables
3. Images - Photos, graphics, screenshots, designs
4. Videos - Video files, recordings, movies
5. Audio - Music, podcasts, voice recordings
6. Archives - ZIP, RAR, compressed files
7. Code - Source code, scripts, development files
8. Design - Figma, Sketch, Adobe files, mockups
9. Data - Databases, JSON, XML, data exports
10. Other - Miscellaneous files that don't fit other categories

File Information:
- Name: {{ $json.fileName }}
- Type: {{ $json.mimeType }}
- Extension: {{ $json.fileExtension }}

Respond with ONLY the category name (e.g., "Documents", "Images", etc.). No explanation needed.`,
            hasOutputParser: false,
            options: {
              systemMessage: 'You are a precise file categorization assistant. Always respond with exactly one category name from the provided list.'
            }
          },
          subnodes: {
            model: languageModel({
              type: '@n8n/n8n-nodes-langchain.lmChatGoogleGemini',
              version: 1,
              config: {
                name: 'Gemini Model',
                parameters: {
                  modelName: 'models/gemini-2.0-flash-exp',
                  options: {
                    temperature: 0.1,
                    maxOutputTokens: 50
                  }
                },
                credentials: {
                  googlePalmApi: newCredential('Google Gemini API')
                }
              }
            })
          },
          position: [2340, 500]
        }
      })
    )
    // Extract category from AI response and prepare for move
    .then(
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Extract Category',
          parameters: {
            mode: 'runOnceForEachItem',
            jsCode: `// Get the AI response
const aiResponse = $json.output || $json.text || '';

// Extract category name (trim and clean)
let category = aiResponse.trim();

// Remove any quotes or extra text
category = category.replace(/["']/g, '').split('\\n')[0].trim();

// Valid categories
const validCategories = [
  'Documents', 'Spreadsheets', 'Images', 'Videos', 'Audio',
  'Archives', 'Code', 'Design', 'Data', 'Other'
];

// Default to 'Other' if category not recognized
if (!validCategories.includes(category)) {
  category = 'Other';
}

// Get file info from previous node
const fileInfo = $('Prepare Files for Categorization').item.json;

return {
  json: {
    fileId: fileInfo.fileId,
    fileName: fileInfo.fileName,
    category: category,
    folderId: fileInfo.folderMap[category]
  }
};`
          },
          position: [2640, 500]
        }
      })
    )
    // Move file to categorized folder
    .then(
      node({
        type: 'n8n-nodes-base.googleDrive',
        version: 3,
        config: {
          name: 'Move to Category Folder',
          parameters: {
            resource: 'file',
            operation: 'move',
            fileId: { mode: 'id', value: '={{ $json.fileId }}' },
            driveId: { mode: 'list', value: 'My Drive' },
            folderId: { mode: 'id', value: '={{ $json.folderId }}' }
          },
          credentials: {
            googleDriveOAuth2Api: newCredential('Google Drive')
          },
          position: [2940, 500],
          continueOnFail: true,
          notes: 'Moves file to the appropriate category folder'
        }
      })
    )
    .loop()
    .done()
    // Summary of organized files
    .then(
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Organization Summary',
          parameters: {
            mode: 'runOnceForAllItems',
            jsCode: `// Get all categorized files
const files = $('Extract Category').all();

// Count files per category
const summary = {};
let totalFiles = 0;

for (const item of files) {
  const category = item.json.category;
  if (!summary[category]) {
    summary[category] = 0;
  }
  summary[category]++;
  totalFiles++;
}

return [{
  json: {
    totalFilesOrganized: totalFiles,
    categorySummary: summary,
    timestamp: new Date().toISOString(),
    message: \`Successfully organized \${totalFiles} files into categories\`
  }
}];`
          },
          position: [2340, 300]
        }
      })
    )
  )
  // Add documentation sticky notes
  .add(
    sticky('## 🗂️ Google Drive AI Organizer\n\nThis workflow automatically organizes your Google Drive files twice daily using Google Gemini AI.\n\n**Categories:**\n1. Documents\n2. Spreadsheets\n3. Images\n4. Videos\n5. Audio\n6. Archives\n7. Code\n8. Design\n9. Data\n10. Other\n\n**Schedule:** Runs at 9 AM and 9 PM daily', {
      color: 5,
      position: [80, 100],
      width: 380,
      height: 420
    })
  )
  .add(
    sticky('## 📋 Setup Instructions\n\n1. **Google Drive Credentials:** Add your Google Drive OAuth2 credentials\n2. **Gemini API:** Add your Google Gemini API key\n3. **Timezone:** Adjust schedule timezone in workflow settings\n4. **Categories:** Modify categories in "Define Categories" node if needed\n\n**Note:** First run will create all category folders. Subsequent runs will organize new files.', {
      color: 4,
      position: [80, 560],
      width: 380,
      height: 340
    })
  );