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
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Set Search Query',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'search_query',
                name: 'searchQuery',
                value: placeholder('Enter search query (e.g., "venture capital firms crypto blockchain" or "angel investors fintech")'),
                type: 'string'
              },
              {
                id: 'num_results',
                name: 'numResults',
                value: 3,
                type: 'number'
              }
            ]
          }
        },
        position: [540, 400]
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
          text: `You are an expert investor research assistant. Your task is to find exactly {{ $json.numResults }} investors (venture capital firms or angel investors) based on the search query.

Search Query: {{ $json.searchQuery }}

For EACH investor found, you MUST extract and return the following information in a structured JSON format:
1. Name: The investor or firm name
2. Address: Full business address
3. Representative: Name of a key representative person (ONE person per organization - CEO, Managing Partner, or Founder)
4. Type: Either "VC" or "Angel"
5. Country: Country where they are based
6. OpenToCrypto: "Yes" or "No" - whether they invest in crypto/blockchain
7. ContactEmail: Contact email address
8. Capital: Amount of capital they manage or invest (e.g., "$100M AUM" or "$5M-10M per deal")

IMPORTANT:
- Find exactly {{ $json.numResults }} DIFFERENT investors
- Ensure NO duplicate organizations
- Include only ONE representative person per organization
- Return results as a JSON array with these exact field names: Name, Address, Representative, Type, Country, OpenToCrypto, ContactEmail, Capital

Example format:
[
  {
    "Name": "Andreessen Horowitz",
    "Address": "2865 Sand Hill Road, Menlo Park, CA 94025",
    "Representative": "Marc Andreessen",
    "Type": "VC",
    "Country": "USA",
    "OpenToCrypto": "Yes",
    "ContactEmail": "info@a16z.com",
    "Capital": "$35B AUM"
  }
]`,
          options: {
            systemMessage: 'You are a professional investor research assistant. Always return data in valid JSON format. Be thorough and accurate in your research.'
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
                name: 'Google Search (SerpAPI)',
                parameters: {
                  options: {}
                },
                credentials: {
                  serpApi: newCredential('SerpAPI')
                }
              }
            })
          ]
        },
        position: [840, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Parse AI Response',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Extract JSON from AI response
const aiResponse = $input.first().output;

// Try to find JSON array in the response
let investors = [];

try {
  // Check if response is already parsed JSON
  if (typeof aiResponse === 'object' && Array.isArray(aiResponse)) {
    investors = aiResponse;
  } else if (typeof aiResponse === 'string') {
    // Try to extract JSON from markdown code blocks
    const jsonMatch = aiResponse.match(/\\[\\s\\S]*?\\]/g);
    if (jsonMatch) {
      investors = JSON.parse(jsonMatch[0]);
    } else {
      // Try direct parse
      investors = JSON.parse(aiResponse);
    }
  }
} catch (error) {
  console.error('Failed to parse AI response:', error);
  // Return empty array if parsing fails
  return [];
}

// Ensure we have an array
if (!Array.isArray(investors)) {
  investors = [investors];
}

// Map to output format with all required fields
return investors.map(inv => ({
  json: {
    Name: inv.Name || '',
    Address: inv.Address || '',
    Representative: inv.Representative || '',
    Type: inv.Type || '',
    Country: inv.Country || '',
    OpenToCrypto: inv.OpenToCrypto || 'No',
    ContactEmail: inv.ContactEmail || '',
    Capital: inv.Capital || ''
  }
}));`
        },
        position: [1140, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.removeDuplicates',
      version: 1.1,
      config: {
        name: 'Remove Duplicate Organizations',
        parameters: {
          compare: 'selectedFields',
          fieldsToCompare: 'Name',
          options: {
            removeOtherFields: false
          }
        },
        position: [1440, 400]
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
            value: placeholder('Select your Google Sheet or enter Sheet ID'),
            cachedResultName: 'Investor Research Sheet'
          },
          sheetName: placeholder('Enter sheet name (e.g., "Investors")'),
          options: {
            columns: {
              mappingMode: 'defineBelow',
              value: {
                Name: '={{ $json.Name }}',
                Address: '={{ $json.Address }}',
                Representative: '={{ $json.Representative }}',
                Type: '={{ $json.Type }}',
                Country: '={{ $json.Country }}',
                'Open to Crypto': '={{ $json.OpenToCrypto }}',
                Contact: '={{ $json.ContactEmail }}',
                Capital: '={{ $json.Capital }}'
              },
              matchingColumns: [],
              schema: [
                { id: 'Name', displayName: 'Name', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
                { id: 'Address', displayName: 'Address', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
                { id: 'Representative', displayName: 'Representative', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
                { id: 'Type', displayName: 'Type', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
                { id: 'Country', displayName: 'Country', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
                { id: 'Open to Crypto', displayName: 'Open to Crypto', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
                { id: 'Contact', displayName: 'Contact', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
                { id: 'Capital', displayName: 'Capital', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true }
              ]
            }
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [1740, 400]
      }
    })
  )
  .add(
    sticky(
      '## Investor Research Automation\n\n**What this workflow does:**\n1. Searches for 3 investors at a time using AI + SerpAPI\n2. Extracts detailed information for each investor\n3. Removes duplicate organizations\n4. Appends results to Google Sheets\n\n**Required Setup:**\n- OpenAI API credentials (for AI agent)\n- SerpAPI credentials (for Google search)\n- Google Sheets OAuth2 credentials\n- A Google Sheet with columns: Name, Address, Representative, Type, Country, Open to Crypto, Contact, Capital\n\n**To use:**\n1. Enter your search query (e.g., "crypto venture capital firms" or "fintech angel investors")\n2. The AI will find 3 unique investors\n3. Results are automatically deduplicated and saved\n4. Run multiple times to build your investor database',
      {
        color: 5,
        position: [240, 80],
        width: 420,
        height: 280
      }
    )
  );