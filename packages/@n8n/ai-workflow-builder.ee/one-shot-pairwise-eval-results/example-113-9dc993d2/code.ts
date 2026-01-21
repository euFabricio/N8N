return workflow('investor-research-automation', 'Investor Research Automation')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Research',
        position: [240, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Generate Batch Numbers',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Generate items for batching - each item represents a batch of 3 investors to research
// You can adjust the total number of batches here
const numberOfBatches = 10; // This will research 30 investors total (10 batches × 3)
const items = [];

for (let i = 1; i <= numberOfBatches; i++) {
  items.push({
    json: {
      batchNumber: i,
      investorsPerBatch: 3
    }
  });
}

return items;`
        },
        position: [540, 400]
      }
    })
  )
  .then(
    splitInBatches({ 
      parameters: { 
        batchSize: 1,
        options: {} 
      },
      name: 'Process One Batch at a Time',
      position: [840, 400]
    })
      .each()
      .then(
        node({
          type: 'n8n-nodes-base.googleSheets',
          version: 4.7,
          config: {
            name: 'Read Existing Investors',
            parameters: {
              resource: 'sheet',
              operation: 'read',
              documentId: { __rl: true, mode: 'list', value: '', cachedResultName: '' },
              sheetName: placeholder('Sheet name (e.g., Sheet1)'),
              filtersUI: {},
              options: {
                rangeDefinition: 'specifyRange',
                range: 'A:H'
              }
            },
            credentials: {
              googleSheetsOAuth2Api: newCredential('Google Sheets Account')
            },
            position: [1140, 400]
          }
        })
      )
      .then(
        node({
          type: '@n8n/n8n-nodes-langchain.agent',
          version: 3.1,
          config: {
            name: 'Research Investors',
            parameters: {
              text: `You are an expert investor researcher. Your task is to find exactly 3 UNIQUE investors (either VCs or Angel Investors) that are NOT already in our database.

EXISTING INVESTORS TO AVOID (do not research these):
{{ $json.existingInvestors }}

For each of the 3 NEW investors, research and provide:
1. Organization Name (VC firm or Angel investor name)
2. Address (full address)
3. Representative Name (one person only per organization)
4. Type (either "VC" or "Angel")
5. Country
6. Open to Crypto? (Yes/No/Unknown)
7. Contact Email (of the representative)
8. Capital/AUM (assets under management or typical investment size)

IMPORTANT RULES:
- Find exactly 3 investors
- Each must be a DIFFERENT organization (no duplicates)
- Only ONE representative per organization
- Do NOT include any investors already in the existing list
- Focus on active investors with verifiable information
- Prioritize investors with public contact information

Return the results in this exact JSON format:
{
  "investors": [
    {
      "organizationName": "Example VC Fund",
      "address": "123 Main St, San Francisco, CA 94105",
      "representativeName": "John Doe",
      "type": "VC",
      "country": "USA",
      "openToCrypto": "Yes",
      "contactEmail": "john@examplevc.com",
      "capital": "$500M AUM"
    }
  ]
}`,
              options: {
                systemMessage: 'You are a thorough researcher. Always verify information from multiple sources and provide accurate, up-to-date data.'
              }
            },
            subnodes: {
              model: node({
                type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
                version: 1.3,
                config: {
                  name: 'OpenAI GPT-4',
                  parameters: {
                    model: 'gpt-4o',
                    options: {
                      temperature: 0.3
                    }
                  },
                  credentials: {
                    openAiApi: newCredential('OpenAI Account')
                  }
                }
              }),
              tools: [
                node({
                  type: '@n8n/n8n-nodes-langchain.toolSerpApi',
                  version: 1,
                  config: {
                    name: 'Google Search',
                    parameters: {
                      options: {}
                    },
                    credentials: {
                      serpApi: newCredential('SerpAPI Account')
                    }
                  }
                })
              ]
            },
            position: [1440, 400]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.code',
          version: 2,
          config: {
            name: 'Process & Deduplicate Results',
            parameters: {
              mode: 'runOnceForAllItems',
              jsCode: `// Get the AI response
const aiResponse = $input.first().output;
const existingInvestorsRaw = $('Read Existing Investors').all();

// Parse existing investors to get organization names for deduplication
const existingOrgs = new Set(
  existingInvestorsRaw
    .filter(item => item.json['Organization Name'])
    .map(item => item.json['Organization Name'].toLowerCase().trim())
);

// Parse AI response to extract investor data
let newInvestors = [];
try {
  // Try to parse JSON from the AI response
  const jsonMatch = aiResponse.match(/\{[\\s\\S]*\"investors\"[\\s\\S]*\}/);
  if (jsonMatch) {
    const parsed = JSON.parse(jsonMatch[0]);
    newInvestors = parsed.investors || [];
  }
} catch (error) {
  console.log('Could not parse JSON, trying alternative format');
  // If JSON parsing fails, return empty array
  newInvestors = [];
}

// Filter out any duplicates and format for Google Sheets
const uniqueInvestors = [];
const seenInThisBatch = new Set();

for (const investor of newInvestors) {
  const orgName = (investor.organizationName || '').toLowerCase().trim();
  
  // Skip if already exists in sheet or seen in this batch
  if (!existingOrgs.has(orgName) && !seenInThisBatch.has(orgName) && orgName) {
    seenInThisBatch.add(orgName);
    uniqueInvestors.push({
      json: {
        'Organization Name': investor.organizationName || '',
        'Address': investor.address || '',
        'Representative Name': investor.representativeName || '',
        'Type': investor.type || '',
        'Country': investor.country || '',
        'Open to Crypto': investor.openToCrypto || '',
        'Contact Email': investor.contactEmail || '',
        'Capital': investor.capital || ''
      }
    });
  }
}

return uniqueInvestors.length > 0 ? uniqueInvestors : [{ json: { skip: true } }];`
            },
            position: [1740, 400]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.code',
          version: 2,
          config: {
            name: 'Check If Should Append',
            parameters: {
              mode: 'runOnceForAllItems',
              jsCode: `// Check if we have valid data to append
const items = $input.all();
if (items.length === 0 || items[0].json.skip) {
  return [{ json: { shouldSkip: true } }];
}
return items;`
            },
            position: [2040, 400]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.googleSheets',
          version: 4.7,
          config: {
            name: 'Append New Investors',
            parameters: {
              resource: 'sheet',
              operation: 'append',
              documentId: { __rl: true, mode: 'list', value: '', cachedResultName: '' },
              sheetName: placeholder('Sheet name (e.g., Sheet1)'),
              options: {
                dataMode: 'autoMapInputData'
              }
            },
            credentials: {
              googleSheetsOAuth2Api: newCredential('Google Sheets Account')
            },
            position: [2340, 400]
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
            name: 'Summary',
            parameters: {
              mode: 'runOnceForAllItems',
              jsCode: `return [{
  json: {
    message: 'Investor research completed!',
    totalBatchesProcessed: $input.all().length,
    note: 'Check your Google Sheet for the new investors'
  }
}];`
            },
            position: [2640, 300]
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