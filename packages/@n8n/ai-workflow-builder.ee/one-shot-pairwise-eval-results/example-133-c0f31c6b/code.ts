return workflow('news-scraper-agent', 'Startup Funding News Scraper')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Scraping',
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'News Scraping Agent',
        parameters: {
          text: 'Search for startups that have raised over $1 million in funding in the last 24 hours. For each startup you find, extract: company name, funding amount, funding round type, investors, industry/sector, and news source URL. Return the results as a structured JSON array with these fields: companyName, fundingAmount, roundType, investors, industry, sourceUrl, date.',
          options: {
            systemMessage: 'You are a news research agent specialized in finding and analyzing startup funding announcements. Search for recent news about startups raising money. Focus on companies that raised over $1 million in the last 24 hours. Be thorough and extract accurate information from credible sources.'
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
                parameters: {
                  options: {}
                },
                credentials: {
                  serpApi: newCredential('SerpAPI')
                }
              }
            }),
            node({
              type: '@n8n/n8n-nodes-langchain.toolCode',
              version: 1.3,
              config: {
                name: 'Data Processor',
                parameters: {
                  description: 'Process and structure startup funding data into a clean JSON format. Input should be raw text about startup funding, output is structured JSON array.',
                  language: 'javaScript',
                  jsCode: `// Process the query (raw funding data) and return structured JSON
const data = query;

// If data is already structured, return it
if (typeof data === 'object') {
  return JSON.stringify(data);
}

// Otherwise return the data as-is for the agent to process
return data;`,
                  specifyInputSchema: false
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
        name: 'Parse Agent Output',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Extract the structured data from the agent's response
const agentOutput = $input.first().json;

let startups = [];

// Try to parse the output field which contains the agent's response
if (agentOutput.output) {
  const output = agentOutput.output;
  
  // Try to extract JSON from the output
  const jsonMatch = output.match(/\[\\s*\\{[\\s\\S]*?\\}\\s*\\]/g);
  
  if (jsonMatch) {
    try {
      startups = JSON.parse(jsonMatch[0]);
    } catch (e) {
      // If parsing fails, create a single entry with the raw output
      startups = [{
        companyName: 'Parse Error',
        fundingAmount: 'N/A',
        roundType: 'N/A',
        investors: 'N/A',
        industry: 'N/A',
        sourceUrl: 'N/A',
        date: new Date().toISOString().split('T')[0],
        rawOutput: output
      }];
    }
  } else {
    // No JSON found, create a single entry with the raw output
    startups = [{
      companyName: 'No structured data found',
      fundingAmount: 'N/A',
      roundType: 'N/A',
      investors: 'N/A',
      industry: 'N/A',
      sourceUrl: 'N/A',
      date: new Date().toISOString().split('T')[0],
      rawOutput: output
    }];
  }
}

// Return each startup as a separate item
return startups.map(startup => ({
  json: {
    companyName: startup.companyName || 'N/A',
    fundingAmount: startup.fundingAmount || 'N/A',
    roundType: startup.roundType || 'N/A',
    investors: Array.isArray(startup.investors) ? startup.investors.join(', ') : (startup.investors || 'N/A'),
    industry: startup.industry || 'N/A',
    sourceUrl: startup.sourceUrl || 'N/A',
    date: startup.date || new Date().toISOString().split('T')[0],
    scrapedAt: new Date().toISOString()
  }
}));`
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
        name: 'Save to Google Sheets',
        parameters: {
          resource: 'sheet',
          operation: 'append',
          documentId: {
            __rl: true,
            mode: 'list',
            value: placeholder('Select your Google Sheet or enter Sheet ID'),
            cachedResultName: 'Startup Funding Tracker'
          },
          sheetName: placeholder('Enter sheet name (e.g., "Funding Data")'),
          options: {
            columns: {
              mappingMode: 'autoMapInputData',
              value: {},
              matchingColumns: [],
              schema: [
                { id: 'companyName', displayName: 'Company Name', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                { id: 'fundingAmount', displayName: 'Funding Amount', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                { id: 'roundType', displayName: 'Round Type', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                { id: 'investors', displayName: 'Investors', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                { id: 'industry', displayName: 'Industry', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                { id: 'sourceUrl', displayName: 'Source URL', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                { id: 'date', displayName: 'Funding Date', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                { id: 'scrapedAt', displayName: 'Scraped At', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false }
              ]
            }
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [1140, 300]
      }
    })
  )
  .add(
    sticky('## 🔍 Startup Funding News Scraper\n\nThis workflow uses an AI agent to:\n1. Search the web for recent startup funding news\n2. Filter for companies that raised over $1M in the last 24 hours\n3. Extract structured data (company, amount, investors, etc.)\n4. Save results to Google Sheets\n\n**Setup Required:**\n- OpenAI API key (for GPT-4)\n- SerpAPI key (for Google Search)\n- Google Sheets OAuth2 credentials\n- A Google Sheet with appropriate columns', {
      color: 5,
      position: [220, 80],
      width: 380,
      height: 180
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });