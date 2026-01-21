return workflow('eval-1768906372813-batdertb4', 'Startup Funding News Scraper')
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
        name: 'Funding News Agent',
        parameters: {
          text: 'Search for startups that have raised funding in the last 24 hours. For each startup found, extract: company name, funding amount in USD (as a number), funding round type, date announced, brief description, and source URL. Focus on finding recent announcements from the past day.',
          hasOutputParser: true,
          options: {
            systemMessage: 'You are a financial news research agent specializing in startup funding announcements. Search for recent funding news and extract structured data about each startup. Convert all funding amounts to USD numbers (e.g., "$2.5M" becomes 2500000, "$1.2B" becomes 1200000000). Be thorough and search multiple sources to find all recent announcements from the last 24 hours.'
          }
        },
        credentials: {
          openAiApi: newCredential('OpenAI API')
        },
        subnodes: {
          model: languageModel({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'GPT-4 Model',
              parameters: {
                model: 'gpt-4o',
                options: {
                  temperature: 0.3,
                  maxTokens: 4000
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          }),
          tools: [
            tool({
              type: '@n8n/n8n-nodes-langchain.toolSerpApi',
              version: 1,
              config: {
                name: 'Google Search',
                parameters: {
                  options: {
                    location: 'United States',
                    num: 20
                  }
                },
                credentials: {
                  serpApi: newCredential('SerpAPI')
                }
              }
            })
          ],
          outputParser: outputParser({
            type: '@n8n/n8n-nodes-langchain.outputParserStructured',
            version: 1.3,
            config: {
              name: 'Structured Output',
              parameters: {
                jsonSchemaExample: {
                  startups: [
                    {
                      companyName: "Example Corp",
                      fundingAmount: 5000000,
                      fundingRound: "Series A",
                      dateAnnounced: "2024-01-15",
                      description: "AI-powered analytics platform",
                      sourceUrl: "https://techcrunch.com/example"
                    }
                  ]
                },
                autoFix: true
              }
            }
          })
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
        name: 'Extract Startups Array',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Extract the startups array from the agent output\nconst agentOutput = $input.first();\n\n// The output parser returns structured data\nconst startups = agentOutput.startups || [];\n\n// Return each startup as a separate item\nreturn startups.map(startup => ({\n  json: {\n    companyName: startup.companyName,\n    fundingAmount: startup.fundingAmount,\n    fundingRound: startup.fundingRound,\n    dateAnnounced: startup.dateAnnounced,\n    description: startup.description,\n    sourceUrl: startup.sourceUrl,\n    scrapedAt: new Date().toISOString()\n  }\n}));`
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.filter',
      version: 2.3,
      config: {
        name: 'Filter > $1M Funding',
        parameters: {
          conditions: {
            conditions: [
              {
                leftValue: '={{ $json.fundingAmount }}',
                operator: {
                  type: 'number',
                  operation: 'gt'
                },
                rightValue: 1000000
              }
            ]
          },
          options: {}
        },
        position: [1140, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.dataTable',
      version: 1.1,
      config: {
        name: 'Save to Data Table',
        parameters: {
          resource: 'row',
          operation: 'insert',
          dataTableId: {
            __rl: true,
            mode: 'list',
            value: placeholder('Select or create a data table for storing startup funding data')
          },
          columns: {
            mappingMode: 'autoMapInputData',
            matchingColumns: [],
            schema: [
              { id: 'companyName', displayName: 'Company Name', type: 'string', required: false, readOnly: false, removed: false },
              { id: 'fundingAmount', displayName: 'Funding Amount', type: 'number', required: false, readOnly: false, removed: false },
              { id: 'fundingRound', displayName: 'Funding Round', type: 'string', required: false, readOnly: false, removed: false },
              { id: 'dateAnnounced', displayName: 'Date Announced', type: 'string', required: false, readOnly: false, removed: false },
              { id: 'description', displayName: 'Description', type: 'string', required: false, readOnly: false, removed: false },
              { id: 'sourceUrl', displayName: 'Source URL', type: 'string', required: false, readOnly: false, removed: false },
              { id: 'scrapedAt', displayName: 'Scraped At', type: 'string', required: false, readOnly: false, removed: false }
            ]
          },
          options: {}
        },
        position: [1440, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });