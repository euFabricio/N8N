return workflow('investor-research', 'Investor Research Automation')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Research',
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Research 3 Investors',
        parameters: {
          text: `Research exactly 3 investors (either VC firms or Angel Investors). For each investor, find:

1. Organization Name (VC firm name or Angel Investor name)
2. Address (full address including city, state/province, country)
3. Representative Name (one key contact person - partner, managing director, or the angel investor themselves)
4. Type (either "VC" or "Angel")
5. Country
6. Open to Crypto (yes/no - look for evidence of crypto/blockchain investments)
7. Contact Email (email of the representative)
8. Capital (total AUM or investment capacity, include currency)

IMPORTANT:
- Research 3 DIFFERENT investors
- Only include ONE representative per organization
- Provide detailed, accurate information
- Format your response as a JSON array with these exact fields: organizationName, address, representativeName, type, country, openToCrypto, contactEmail, capital

Return ONLY the JSON array, no additional text.`,
          options: {
            systemMessage: 'You are an expert investment researcher. Search thoroughly and provide accurate, detailed information about investors. Always return data in the exact JSON format requested.'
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
                openAiApi: newCredential('OpenAI API')
              }
            }
          }),
          tools: [
            node({
              type: '@n8n/n8n-nodes-langchain.toolSerpApi',
              version: 1,
              config: {
                name: 'Google Search',
                credentials: {
                  serpApi: newCredential('SerpAPI')
                }
              }
            })
          ]
        },
        position: [540, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Process & Structure Data',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Extract the AI response
const aiResponse = $input.first().output;

// Try to parse JSON from the response
let investors = [];
try {
  // Remove markdown code blocks if present
  let jsonText = aiResponse.replace(/\`\`\`json\n?/g, '').replace(/\`\`\`/g, '').trim();
  investors = JSON.parse(jsonText);
} catch (error) {
  // If parsing fails, try to extract JSON array from text
  const jsonMatch = aiResponse.match(/\\[\\s\\S]*?\\]/);
  if (jsonMatch) {
    investors = JSON.parse(jsonMatch[0]);
  } else {
    throw new Error('Could not parse investor data from AI response');
  }
}

// Ensure we have an array
if (!Array.isArray(investors)) {
  investors = [investors];
}

// Format data for Google Sheets with proper column mapping
const formattedData = investors.map(inv => ({
  json: {
    'Organization Name': inv.organizationName || '',
    'Address': inv.address || '',
    'Representative Name': inv.representativeName || '',
    'Type': inv.type || '',
    'Country': inv.country || '',
    'Open to Crypto': inv.openToCrypto || '',
    'Contact Email': inv.contactEmail || '',
    'Capital': inv.capital || ''
  }
}));

return formattedData;`
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Read Existing Investors',
        parameters: {
          resource: 'sheet',
          operation: 'read',
          documentId: { __rl: true, mode: 'list', value: placeholder('Select your Google Sheet') },
          sheetName: placeholder('Sheet name (e.g., Sheet1)'),
          options: {
            rangeDefinition: 'specifyRange',
            range: 'A:H'
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [1140, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Deduplicate Investors',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Get new investors from the previous processing step
const newInvestors = $('Process & Structure Data').all();

// Get existing investors from Google Sheets
const existingInvestors = $input.all();

// Create a set of existing organization names (case-insensitive)
const existingOrgs = new Set(
  existingInvestors
    .map(item => item.json['Organization Name'])
    .filter(name => name && name.trim())
    .map(name => name.toLowerCase().trim())
);

// Filter out duplicates from new investors
const uniqueNewInvestors = newInvestors.filter(investor => {
  const orgName = investor.json['Organization Name'];
  if (!orgName || !orgName.trim()) return false;
  
  const normalizedName = orgName.toLowerCase().trim();
  
  // Check if this organization already exists
  if (existingOrgs.has(normalizedName)) {
    return false; // Skip duplicate
  }
  
  // Add to set to prevent duplicates within the current batch
  existingOrgs.add(normalizedName);
  return true;
});

// Return the unique investors
return uniqueNewInvestors;`
        },
        position: [1440, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Append to Sheet',
        parameters: {
          resource: 'sheet',
          operation: 'append',
          documentId: { __rl: true, mode: 'list', value: placeholder('Select your Google Sheet') },
          sheetName: placeholder('Sheet name (e.g., Sheet1)'),
          options: {
            cellFormat: 'USER_ENTERED',
            useAppend: true
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [1740, 300]
      }
    })
  )
  .add(
    sticky(
      `## Investor Research Workflow\n\n**What it does:**\n- Researches 3 investors at a time (VC or Angel)\n- Deduplicates against existing data\n- Appends only new, unique investors to Google Sheet\n\n**Columns:**\n1. Organization Name\n2. Address\n3. Representative Name\n4. Type (VC/Angel)\n5. Country\n6. Open to Crypto\n7. Contact Email\n8. Capital\n\n**Setup Required:**\n1. Configure OpenAI API credentials\n2. Configure SerpAPI credentials\n3. Select your Google Sheet\n4. Set the sheet name\n\n**To Loop:**\nYou can wrap this in a loop node or schedule it to run periodically.`,
      {
        color: 5,
        position: [240, 80],
        width: 400,
        height: 380
      }
    )
  );