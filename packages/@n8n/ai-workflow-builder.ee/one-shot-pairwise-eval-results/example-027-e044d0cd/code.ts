return workflow('eval-1768904811673-trrer6a3m', 'News Scraping Agent - Startup Funding Tracker')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Workflow',
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Startup Funding Scraper',
        parameters: {
          text: 'Search the web for news about startups that have raised funding in the last 24 hours. Find as many recent funding announcements as possible. For each startup, extract: company name, funding amount in USD, funding round type (seed, series A, B, etc.), date announced, brief description of what the company does, and the source URL.',
          hasOutputParser: true,
          options: {
            systemMessage: 'You are a financial news analyst specializing in startup funding. Search comprehensively for recent funding announcements from the past 24 hours. Be thorough and extract accurate funding amounts. Convert all amounts to USD if needed.'
          }
        },
        subnodes: {
          model: languageModel({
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
            tool({
              type: '@n8n/n8n-nodes-langchain.toolSerpApi',
              version: 1,
              config: {
                name: 'Google Search',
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
                      fundingAmountUSD: 5000000,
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
          jsCode: `// Extract the startups array from the agent output\nconst agentOutput = $input.first();\n\n// The agent returns structured output with a 'startups' array\nconst startups = agentOutput.output?.startups || agentOutput.startups || [];\n\n// Convert each startup to a separate item\nreturn startups.map(startup => ({\n  json: {\n    companyName: startup.companyName,\n    fundingAmountUSD: startup.fundingAmountUSD,\n    fundingRound: startup.fundingRound,\n    dateAnnounced: startup.dateAnnounced,\n    description: startup.description,\n    sourceUrl: startup.sourceUrl\n  }\n}));`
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
        name: 'Filter Funding > $1M',
        parameters: {
          conditions: {
            conditions: [
              {
                leftValue: '={{ $json.fundingAmountUSD }}',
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
            mappingMode: 'defineBelow',
            value: {
              companyName: '={{ $json.companyName }}',
              fundingAmountUSD: '={{ $json.fundingAmountUSD }}',
              fundingRound: '={{ $json.fundingRound }}',
              dateAnnounced: '={{ $json.dateAnnounced }}',
              description: '={{ $json.description }}',
              sourceUrl: '={{ $json.sourceUrl }}'
            }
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