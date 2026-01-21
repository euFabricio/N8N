return workflow('eval-1768904885138-2maayucvg', 'Company Research & Email Automation')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Workflow',
        position: [240, 400]
      }
    })
  )
  // Step 1: Parse company list (URLs or names)
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Parse Company List',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Parse company list from input\n// Expected input: { companies: "company1.com, Company Name 2, https://example.com" }\nconst input = $input.first().json.companies || '';\nconst companies = input.split(',').map(c => c.trim()).filter(c => c);\n\nreturn companies.map(company => ({\n  json: {\n    company: company,\n    isUrl: company.includes('http') || company.includes('.com') || company.includes('.io')\n  }\n}));`
        },
        position: [540, 400]
      }
    })
  )
  // Step 2: Store your company details in Pinecone (one-time setup)
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Your Company Details',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'company_name',
                name: 'companyName',
                value: placeholder('Your company name'),
                type: 'string'
              },
              {
                id: 'company_description',
                name: 'companyDescription',
                value: placeholder('Brief description of your company and what you offer'),
                type: 'string'
              },
              {
                id: 'company_value_prop',
                name: 'valueProp',
                value: placeholder('Your unique value proposition'),
                type: 'string'
              },
              {
                id: 'company_industry',
                name: 'industry',
                value: placeholder('Your industry'),
                type: 'string'
              }
            ]
          }
        },
        position: [840, 400]
      }
    })
  )
  // Step 3: Insert your company data into Pinecone vector store
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.vectorStorePinecone',
      version: 1.3,
      config: {
        name: 'Store Company Data in Pinecone',
        parameters: {
          mode: 'insert',
          pineconeIndex: { __rl: true, mode: 'list', value: '' },
          options: {}
        },
        credentials: {
          pineconeApi: newCredential('Pinecone API')
        },
        subnodes: {
          embedding: node({
            type: '@n8n/n8n-nodes-langchain.embeddingsOpenAi',
            version: 1.2,
            config: {
              name: 'OpenAI Embeddings',
              parameters: {
                model: 'text-embedding-3-small'
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          }),
          documentLoader: node({
            type: '@n8n/n8n-nodes-langchain.documentDefaultDataLoader',
            version: 1.1,
            config: {
              name: 'Load Company Data',
              parameters: {
                dataType: 'json',
                jsonMode: 'allInputData',
                loader: 'jsonLoader',
                textSplittingMode: 'simple'
              }
            }
          })
        },
        position: [1140, 400]
      }
    })
  )
  // Step 4: Loop through each company for research
  .then(
    splitInBatches({ 
      parameters: { 
        batchSize: 1,
        options: {} 
      } 
    })
      .each()
      .then(
        node({
          type: '@n8n/n8n-nodes-langchain.agent',
          version: 3.1,
          config: {
            name: 'Company Research Agent',
            parameters: {
              text: `Research the following company and extract comprehensive information including:\n- Company name\n- Email address (critical - must find this)\n- Website\n- Industry\n- Key products/services\n- Company size\n- Location\n\nCompany to research: {{ $json.company }}\n\nProvide detailed, accurate information in JSON format.`,
              hasOutputParser: false,
              options: {
                systemMessage: 'You are a professional company research assistant. Your goal is to find accurate, up-to-date information about companies, with special focus on finding their contact email addresses. Use web scraping and search tools to gather comprehensive data.'
              }
            },
            subnodes: {
              model: node({
                type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
                version: 1.3,
                config: {
                  name: 'GPT-4 Model',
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
                  type: '@n8n/n8n-nodes-langchain.toolCode',
                  version: 1.3,
                  config: {
                    name: 'Web Scraper Tool',
                    parameters: {
                      description: 'Scrapes a website URL and returns the text content. Use this to extract information from company websites.',
                      language: 'javaScript',
                      jsCode: `// Simple web scraper\nconst https = require('https');\nconst http = require('http');\n\nconst url = query;\nconst protocol = url.startsWith('https') ? https : http;\n\nreturn new Promise((resolve, reject) => {\n  protocol.get(url, (res) => {\n    let data = '';\n    res.on('data', (chunk) => data += chunk);\n    res.on('end', () => resolve(data.substring(0, 5000))); // Limit to 5000 chars\n  }).on('error', reject);\n});`,
                      specifyInputSchema: false
                    }
                  }
                })
              ]
            },
            position: [1540, 500]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.set',
          version: 3.4,
          config: {
            name: 'Format Research Results',
            parameters: {
              mode: 'manual',
              assignments: {
                assignments: [
                  {
                    id: 'company_name',
                    name: 'companyName',
                    value: '={{ $json.output }}',
                    type: 'string'
                  },
                  {
                    id: 'research_data',
                    name: 'researchData',
                    value: '={{ $json.output }}',
                    type: 'string'
                  },
                  {
                    id: 'original_input',
                    name: 'originalInput',
                    value: '={{ $json.company }}',
                    type: 'string'
                  }
                ]
              }
            },
            position: [1840, 500]
          }
        })
      )
      .loop()
      .done()
      .then(
        node({
          type: 'n8n-nodes-base.aggregate',
          version: 1,
          config: {
            name: 'Aggregate All Research',
            parameters: {
              aggregate: 'aggregateAllItemData',
              destinationFieldName: 'companies',
              include: 'allFields',
              options: {}
            },
            position: [2140, 400]
          }
        })
      )
  )
  // Step 5: Generate personalized emails using RAG
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Prepare for Email Generation',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Split aggregated companies back into individual items\nconst companies = $input.first().json.companies || [];\nreturn companies.map(company => ({ json: company }));`
        },
        position: [2440, 400]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Email Generation Agent with RAG',
        parameters: {
          text: `Generate a personalized email for the following company based on their research data and our company information retrieved from the knowledge base.\n\nTarget Company Data:\n{{ $json.researchData }}\n\nCreate a professional, personalized email that:\n1. Addresses their specific industry and needs\n2. Highlights how our company can help them\n3. Is concise and compelling\n4. Includes a clear call-to-action\n\nReturn ONLY the email body text, no subject line.`,
          hasOutputParser: false,
          options: {
            systemMessage: 'You are an expert email copywriter. Create personalized, professional outreach emails that are tailored to each recipient based on their company information and our company\'s value proposition.'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'GPT-4 Email Writer',
              parameters: {
                model: 'gpt-4o',
                options: {
                  temperature: 0.7
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          }),
          tools: [
            node({
              type: '@n8n/n8n-nodes-langchain.vectorStorePinecone',
              version: 1.3,
              config: {
                name: 'Retrieve Company Info',
                parameters: {
                  mode: 'retrieve-as-tool',
                  toolDescription: 'Retrieves information about our company including name, description, value proposition, and industry. Use this to personalize emails with accurate company information.',
                  pineconeIndex: { __rl: true, mode: 'list', value: '' },
                  topK: 3,
                  includeDocumentMetadata: true,
                  useReranker: false
                },
                credentials: {
                  pineconeApi: newCredential('Pinecone API')
                },
                subnodes: {
                  embedding: node({
                    type: '@n8n/n8n-nodes-langchain.embeddingsOpenAi',
                    version: 1.2,
                    config: {
                      parameters: {
                        model: 'text-embedding-3-small'
                      },
                      credentials: {
                        openAiApi: newCredential('OpenAI API')
                      }
                    }
                  })
                }
              }
            })
          ]
        },
        position: [2740, 400]
      }
    })
  )
  // Step 6: Format for Google Sheets
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format for Sheets',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'company',
                name: 'Company',
                value: '={{ $json.companyName }}',
                type: 'string'
              },
              {
                id: 'email',
                name: 'Email',
                value: '={{ $json.researchData }}',
                type: 'string'
              },
              {
                id: 'draft_email',
                name: 'Draft Email',
                value: '={{ $json.output }}',
                type: 'string'
              },
              {
                id: 'status',
                name: 'Status',
                value: 'Pending Approval',
                type: 'string'
              }
            ]
          }
        },
        position: [3040, 400]
      }
    })
  )
  // Step 7: Export to Google Sheets
  .then(
    node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Export to Google Sheets',
        parameters: {
          resource: 'sheet',
          operation: 'append',
          documentId: { __rl: true, mode: 'list', value: '' },
          sheetName: placeholder('Sheet name (e.g., Sheet1)'),
          options: {
            useAppend: true
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [3340, 400]
      }
    })
  )
  // Step 8: Send approval request via Slack
  .then(
    node({
      type: 'n8n-nodes-base.slack',
      version: 2.4,
      config: {
        name: 'Request Approval via Slack',
        parameters: {
          resource: 'message',
          operation: 'sendAndWait',
          select: 'channel',
          channelId: { __rl: true, mode: 'list', value: '' },
          message: `📊 *Email Campaign Ready for Review*\n\nI've generated personalized emails for {{ $('Aggregate All Research').item.json.companies.length }} companies.\n\nPlease review the Google Sheet and approve to send the emails.\n\n🔗 Sheet: {{ $('Export to Google Sheets').item.json.spreadsheetUrl }}`,
          responseType: 'approval',
          approvalOptions: {
            values: {
              approvalType: 'double',
              approveLabel: 'Approve & Send Emails',
              buttonApprovalStyle: 'primary',
              disapproveLabel: 'Reject',
              buttonDisapprovalStyle: 'secondary'
            }
          },
          options: {}
        },
        credentials: {
          slackOAuth2Api: newCredential('Slack OAuth2')
        },
        position: [3640, 400]
      }
    })
  )
  // Step 9: Check approval and send emails
  .then(
    ifBranch(
      [
        // True branch: Approved - Read sheet and send emails
        node({
          type: 'n8n-nodes-base.googleSheets',
          version: 4.7,
          config: {
            name: 'Read Approved Emails',
            parameters: {
              resource: 'sheet',
              operation: 'read',
              documentId: { __rl: true, mode: 'list', value: '' },
              sheetName: placeholder('Sheet name (e.g., Sheet1)'),
              options: {
                range: 'A:D'
              }
            },
            credentials: {
              googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
            },
            position: [4240, 300]
          }
        })
        .then(
          node({
            type: 'n8n-nodes-base.gmail',
            version: 2.2,
            config: {
              name: 'Send Personalized Emails',
              parameters: {
                resource: 'message',
                operation: 'send',
                sendTo: '={{ $json.Email }}',
                subject: placeholder('Email subject line'),
                emailType: 'html',
                message: '={{ $json["Draft Email"] }}',
                options: {}
              },
              credentials: {
                gmailOAuth2: newCredential('Gmail OAuth2')
              },
              position: [4540, 300]
            }
          })
        )
        .then(
          node({
            type: 'n8n-nodes-base.slack',
            version: 2.4,
            config: {
              name: 'Notify Success',
              parameters: {
                resource: 'message',
                operation: 'post',
                select: 'channel',
                channelId: { __rl: true, mode: 'list', value: '' },
                messageType: 'text',
                text: `✅ *Emails Sent Successfully!*\n\nSent {{ $('Send Personalized Emails').all().length }} personalized emails to companies.`,
                otherOptions: {}
              },
              credentials: {
                slackOAuth2Api: newCredential('Slack OAuth2')
              },
              position: [4840, 300]
            }
          })
        ),
        // False branch: Rejected
        node({
          type: 'n8n-nodes-base.slack',
          version: 2.4,
          config: {
            name: 'Notify Rejection',
            parameters: {
              resource: 'message',
              operation: 'post',
              select: 'channel',
              channelId: { __rl: true, mode: 'list', value: '' },
              messageType: 'text',
              text: '❌ *Email Campaign Rejected*\n\nThe email campaign was not approved. No emails were sent.',
              otherOptions: {}
            },
            credentials: {
              slackOAuth2Api: newCredential('Slack OAuth2')
            },
            position: [4240, 500]
          }
        })
      ],
      {
        name: 'Check Approval',
        parameters: {
          conditions: {
            options: {
              caseSensitive: true,
              leftValue: '',
              typeValidation: 'strict'
            },
            conditions: [
              {
                leftValue: '={{ $json.data.approved }}',
                rightValue: true,
                operator: { type: 'boolean', operation: 'true' }
              }
            ]
          }
        },
        position: [3940, 400]
      }
    )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });