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
          text: `Search for exactly {{ $json.numResults }} investors (venture capital firms or angel investors) based on this query: "{{ $json.searchQuery }}"

For EACH investor found, extract and structure the following information:
1. Name: Full name of the VC firm or Angel investor
2. Address: Physical address or headquarters location
3. Representative Name: Name of ONE key person (partner, founder, or managing director)
4. Type: Either "VC" or "Angel"
5. Country: Country where they are based
6. Open to Crypto: "Yes" or "No" - whether they invest in crypto/blockchain
7. Contact: Email address (if available, otherwise "Not found")
8. Capital: Amount of capital under management or typical investment size

IMPORTANT:
- Find exactly {{ $json.numResults }} DIFFERENT investors
- Include only ONE representative person per organization
- Ensure no duplicate organizations
- Return results as a JSON array with these exact field names: name, address, representative_name, type, country, open_to_crypto, contact, capital`,
          options: {
            systemMessage: 'You are an expert investor research assistant. Use the search tool to find detailed, accurate information about venture capital firms and angel investors. Always verify information and provide structured data.'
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
          jsCode: `// Extract investor data from AI agent response
const items = $input.all();
const results = [];

for (const item of items) {
  let investorData;
  
  // Try to parse the output from the AI agent
  if (typeof item.json.output === 'string') {
    // Look for JSON array in the response
    const jsonMatch = item.json.output.match(/\\[\\s*\\{[\\s\\S]*?\\}\\s*\\]/);
    if (jsonMatch) {
      try {
        investorData = JSON.parse(jsonMatch[0]);
      } catch (e) {
        console.log('Failed to parse JSON from output:', e);
      }
    }
  } else if (Array.isArray(item.json.output)) {
    investorData = item.json.output;
  } else if (typeof item.json.output === 'object') {
    investorData = [item.json.output];
  }
  
  // If we found investor data, add each investor as a separate item
  if (investorData && Array.isArray(investorData)) {
    for (const investor of investorData) {
      results.push({
        json: {
          name: investor.name || 'Unknown',
          address: investor.address || 'Not found',
          representative_name: investor.representative_name || 'Not found',
          type: investor.type || 'Unknown',
          country: investor.country || 'Unknown',
          open_to_crypto: investor.open_to_crypto || 'Unknown',
          contact: investor.contact || 'Not found',
          capital: investor.capital || 'Not disclosed'
        }
      });
    }
  }
}

// If no results were parsed, return a message
if (results.length === 0) {
  return [{
    json: {
      error: 'No investor data could be extracted from AI response',
      raw_output: items[0]?.json?.output || 'No output'
    }
  }];
}

return results;`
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
          fieldsToCompare: 'name',
          options: {}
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
            value: placeholder('Select your Google Sheet'),
            cachedResultName: 'Investor Research Sheet'
          },
          sheetName: placeholder('Enter sheet name (e.g., "Investors")'),
          options: {
            columns: {
              mappingMode: 'defineBelow',
              value: {
                name: '={{ $json.name }}',
                address: '={{ $json.address }}',
                representative_name: '={{ $json.representative_name }}',
                type: '={{ $json.type }}',
                country: '={{ $json.country }}',
                open_to_crypto: '={{ $json.open_to_crypto }}',
                contact: '={{ $json.contact }}',
                capital: '={{ $json.capital }}'
              },
              matchingColumns: [],
              schema: [
                { id: 'name', displayName: 'Name', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
                { id: 'address', displayName: 'Address', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
                { id: 'representative_name', displayName: 'Representative Name', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
                { id: 'type', displayName: 'Type', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
                { id: 'country', displayName: 'Country', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
                { id: 'open_to_crypto', displayName: 'Open to Crypto', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
                { id: 'contact', displayName: 'Contact', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
                { id: 'capital', displayName: 'Capital', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true }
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
      '## Investor Research Workflow\n\n**Purpose:** Automate research of VCs and Angel investors\n\n**Process:**\n1. Set search query and number of investors (3 by default)\n2. AI Agent uses SerpAPI to search and extract investor details\n3. Parse structured data (Name, Address, Rep, Type, Country, Crypto, Contact, Capital)\n4. Remove duplicate organizations\n5. Append to Google Sheets\n\n**Setup Required:**\n- OpenAI API credentials\n- SerpAPI credentials\n- Google Sheets OAuth2 credentials\n- Create a Google Sheet with columns: Name, Address, Representative Name, Type, Country, Open to Crypto, Contact, Capital',
      {
        color: 4,
        position: [240, 80],
        width: 400,
        height: 260
      }
    )
  );