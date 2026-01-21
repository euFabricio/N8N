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
          text: 'Search for news about startups that have raised over $1 million in funding in the last 24 hours. For each startup you find, extract: company name, funding amount, funding round type, investors, industry/sector, and news source URL. Return the results as a structured JSON array with these fields: companyName, fundingAmount, roundType, investors, industry, sourceUrl, date.',
          options: {
            systemMessage: 'You are a news research agent specialized in finding and analyzing startup funding announcements. Search thoroughly for recent funding news from the past 24 hours. Focus on startups that raised $1M or more. Be precise with funding amounts and dates. Return data in a clean, structured format.'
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
                  description: 'Process and structure startup funding data into a clean JSON format. Input should be raw text about funding announcements, output is structured JSON array.',
                  language: 'javaScript',
                  jsCode: `// Parse and structure the funding data
const data = query;

// If data is already structured, return it
if (typeof data === 'object') {
  return JSON.stringify(data);
}

// Otherwise, return the data as-is for the agent to process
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
const agentOutput = $input.first().json.output;

let startups = [];

// Try to parse if it's a JSON string
if (typeof agentOutput === 'string') {
  try {
    // Look for JSON array in the response
    const jsonMatch = agentOutput.match(/\[\s*{[\\s\\S]*}\s*\]/);
    if (jsonMatch) {
      startups = JSON.parse(jsonMatch[0]);
    } else {
      // If no JSON array found, try to extract data from text
      console.log('No structured JSON found in response');
      startups = [{
        companyName: 'Parse Error',
        fundingAmount: 'N/A',
        roundType: 'N/A',
        investors: 'N/A',
        industry: 'N/A',
        sourceUrl: 'N/A',
        date: new Date().toISOString().split('T')[0],
        rawOutput: agentOutput
      }];
    }
  } catch (error) {
    console.error('Error parsing agent output:', error);
    startups = [{
      companyName: 'Error',
      fundingAmount: 'N/A',
      roundType: 'N/A',
      investors: 'N/A',
      industry: 'N/A',
      sourceUrl: 'N/A',
      date: new Date().toISOString().split('T')[0],
      error: error.message,
      rawOutput: agentOutput
    }];
  }
} else if (Array.isArray(agentOutput)) {
  startups = agentOutput;
} else if (typeof agentOutput === 'object') {
  startups = [agentOutput];
}

// Ensure each startup has all required fields
startups = startups.map(startup => ({
  companyName: startup.companyName || startup.company || 'Unknown',
  fundingAmount: startup.fundingAmount || startup.amount || 'N/A',
  roundType: startup.roundType || startup.round || 'N/A',
  investors: Array.isArray(startup.investors) ? startup.investors.join(', ') : (startup.investors || 'N/A'),
  industry: startup.industry || startup.sector || 'N/A',
  sourceUrl: startup.sourceUrl || startup.url || startup.source || 'N/A',
  date: startup.date || new Date().toISOString().split('T')[0]
}));

return startups.map(startup => ({ json: startup }));`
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
          sheetName: placeholder('Enter sheet name (e.g., "Funding News")'),
          options: {
            columns: {
              mappingMode: 'defineBelow',
              value: {
                companyName: '={{ $json.companyName }}',
                fundingAmount: '={{ $json.fundingAmount }}',
                roundType: '={{ $json.roundType }}',
                investors: '={{ $json.investors }}',
                industry: '={{ $json.industry }}',
                sourceUrl: '={{ $json.sourceUrl }}',
                date: '={{ $json.date }}'
              }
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
    sticky(
      '## 📰 Startup Funding News Scraper\n\n**What this does:**\n1. AI agent searches Google for startups that raised $1M+ in last 24h\n2. Extracts: company name, funding amount, round type, investors, industry, source\n3. Saves structured data to Google Sheets\n\n**Setup Required:**\n- OpenAI API key (GPT-4)\n- SerpAPI key (for Google search)\n- Google Sheets connection\n- Create a sheet with columns: Company Name, Funding Amount, Round Type, Investors, Industry, Source URL, Date',
      {
        color: 5,
        position: [220, 80],
        width: 400,
        height: 180
      }
    )
  );
