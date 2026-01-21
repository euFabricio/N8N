return workflow('eval-1768905669170-3t75a4rug', 'Company Email Outreach with RAG')
  // Manual trigger to start the workflow
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start - Input Company List',
        position: [240, 400]
      }
    })
    // Parse company input (URLs or names)
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Parse Company Input',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Parse company list from input\n// Expected format: comma-separated URLs or company names\nconst input = $input.first().json.companyList || '';\nconst companies = input.split(',').map(c => c.trim()).filter(c => c);\n\nreturn companies.map(company => ({\n  json: {\n    company: company,\n    isUrl: company.startsWith('http://') || company.startsWith('https://'),\n    timestamp: new Date().toISOString()\n  }\n}));`
        },
        position: [540, 400]
      }
    }))
    // Store company data in Pinecone for RAG
    .then(node({
      type: '@n8n/n8n-nodes-langchain.vectorStorePinecone',
      version: 1.3,
      config: {
        name: 'Store Company Data in Pinecone',
        parameters: {
          mode: 'insert',
          pineconeIndex: { __rl: true, mode: 'list', value: placeholder('Your Pinecone Index Name') },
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
                textSplittingMode: 'custom'
              }
            }
          }),
          textSplitter: node({
            type: '@n8n/n8n-nodes-langchain.textSplitterRecursiveCharacterTextSplitter',
            version: 1,
            config: {
              name: 'Text Splitter',
              parameters: {
                chunkSize: 1000,
                chunkOverlap: 200
              }
            }
          })
        },
        position: [840, 400]
      }
    }))
    // AI Agent to scrape and learn about companies
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Company Research Agent',
        parameters: {
          text: `You are a company research specialist. For each company provided (either as a URL or company name):\n\n1. If it's a URL, scrape the website to gather information\n2. If it's a company name, research the company\n3. Extract key information: company description, industry, products/services, key personnel, recent news\n4. Summarize findings in a structured format\n\nCompany to research: {{ $json.company }}\nIs URL: {{ $json.isUrl }}`,
          hasOutputParser: false,
          options: {
            systemMessage: 'You are an expert at researching companies and extracting relevant business information for B2B outreach.'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'GPT-4 Model',
              parameters: {
                model: 'gpt-4',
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
                  description: 'Scrapes a website URL and returns the main content. Input should be a valid URL.',
                  language: 'javaScript',
                  jsCode: `// Simple web scraper using HTTP request\nconst url = query;\n\ntry {\n  const response = await fetch(url);\n  const html = await response.text();\n  \n  // Basic HTML cleaning - remove scripts, styles, and extract text\n  const cleaned = html\n    .replace(/<script[^>]*>.*?<\\/script>/gis, '')\n    .replace(/<style[^>]*>.*?<\\/style>/gis, '')\n    .replace(/<[^>]+>/g, ' ')\n    .replace(/\\s+/g, ' ')\n    .trim()\n    .substring(0, 5000); // Limit to 5000 chars\n  \n  return \`Website content from \${url}:\\n\\n\${cleaned}\`;\n} catch (error) {\n  return \`Error scraping \${url}: \${error.message}\`;\n}`,
                  specifyInputSchema: false
                }
              }
            }),
            node({
              type: '@n8n/n8n-nodes-langchain.toolCode',
              version: 1.3,
              config: {
                name: 'Company Search Tool',
                parameters: {
                  description: 'Searches for information about a company by name. Returns company details.',
                  language: 'javaScript',
                  jsCode: `// Simulated company search - in production, this would call a real API\nconst companyName = query;\n\nreturn \`Company: \${companyName}\\nNote: Use web scraper tool with the company's website URL for detailed information, or search online for \${companyName} to find their website and details.\`;`,
                  specifyInputSchema: false
                }
              }
            })
          ],
          memory: node({
            type: '@n8n/n8n-nodes-langchain.memoryBufferWindow',
            version: 1.3,
            config: {
              name: 'Conversation Memory',
              parameters: {
                contextWindowLength: 10
              }
            }
          })
        },
        position: [1140, 400]
      }
    }))
    // Format research results
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format Research Results',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'company',
                name: 'company',
                value: '={{ $json.company }}',
                type: 'string'
              },
              {
                id: 'research',
                name: 'companyResearch',
                value: '={{ $json.output }}',
                type: 'string'
              },
              {
                id: 'timestamp',
                name: 'researchedAt',
                value: '={{ $now.toISO() }}',
                type: 'string'
              }
            ]
          },
          options: {}
        },
        position: [1440, 400]
      }
    }))
    // AI Agent to draft personalized emails using RAG
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Email Drafting Agent',
        parameters: {
          text: `Draft a personalized B2B outreach email for the following company:\n\nCompany: {{ $json.company }}\nResearch: {{ $json.companyResearch }}\n\nUser Request: {{ $('Start - Input Company List').item.json.emailRequest || 'Create a professional introduction email' }}\n\nUse the RAG system to retrieve our company information and customize the email accordingly. The email should:\n1. Be professional and concise\n2. Reference specific details about their company\n3. Clearly state our value proposition\n4. Include a clear call-to-action\n5. Be personalized based on their industry and needs\n\nReturn ONLY the email content in this JSON format:\n{\n  \"subject\": \"email subject line\",\n  \"body\": \"email body text\"\n}`,
          hasOutputParser: false,
          options: {
            systemMessage: 'You are an expert email copywriter specializing in B2B outreach. You write compelling, personalized emails that get responses.'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'GPT-4 Email Writer',
              parameters: {
                model: 'gpt-4',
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
                name: 'Retrieve Our Company Info',
                parameters: {
                  mode: 'retrieve-as-tool',
                  toolDescription: 'Retrieves information about our company from the knowledge base. Use this to personalize emails with our company details, products, services, and value propositions.',
                  pineconeIndex: { __rl: true, mode: 'list', value: placeholder('Your Pinecone Index Name') },
                  topK: 5,
                  includeDocumentMetadata: true,
                  options: {}
                },
                credentials: {
                  pineconeApi: newCredential('Pinecone API')
                }
              }
            })
          ],
          memory: node({
            type: '@n8n/n8n-nodes-langchain.memoryBufferWindow',
            version: 1.3,
            config: {
              name: 'Email Context Memory',
              parameters: {
                contextWindowLength: 5
              }
            }
          })
        },
        position: [1740, 400]
      }
    }))
    // Parse email JSON response
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Parse Email Draft',
        parameters: {
          mode: 'runOnceForEachItem',
          jsCode: `// Parse the AI response to extract email subject and body\nconst output = $input.item.json.output || '';\n\ntry {\n  // Try to parse as JSON\n  const emailData = JSON.parse(output);\n  return {\n    json: {\n      company: $input.item.json.company,\n      companyResearch: $input.item.json.companyResearch,\n      emailSubject: emailData.subject || 'No subject',\n      emailBody: emailData.body || output,\n      status: 'draft',\n      createdAt: new Date().toISOString()\n    }\n  };\n} catch (e) {\n  // If not JSON, try to extract subject and body from text\n  const subjectMatch = output.match(/subject[:\\s]+(.+?)\\n/i);\n  const subject = subjectMatch ? subjectMatch[1].trim() : 'Personalized Outreach';\n  \n  return {\n    json: {\n      company: $input.item.json.company,\n      companyResearch: $input.item.json.companyResearch,\n      emailSubject: subject,\n      emailBody: output,\n      status: 'draft',\n      createdAt: new Date().toISOString()\n    }\n  };\n}`
        },
        position: [2040, 400]
      }
    }))
    // Aggregate all emails into a single item for spreadsheet
    .then(node({
      type: 'n8n-nodes-base.aggregate',
      version: 1,
      config: {
        name: 'Aggregate All Emails',
        parameters: {
          aggregate: 'aggregateAllItemData',
          destinationFieldName: 'emails',
          include: 'allFields',
          options: {}
        },
        position: [2340, 400]
      }
    }))
    // Create Google Sheet with email drafts
    .then(node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Create Email Draft Sheet',
        parameters: {
          resource: 'spreadsheet',
          operation: 'create',
          title: `Email Drafts - {{ $now.toFormat('yyyy-MM-dd HH:mm') }}`,
          sheetsUi: {
            sheetValues: [
              {
                title: 'Email Drafts',
                hidden: false
              }
            ]
          },
          options: {}
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [2640, 400]
      }
    }))
    // Prepare data for sheet rows
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Prepare Sheet Data',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Get the spreadsheet ID from previous node\nconst spreadsheetId = $('Create Email Draft Sheet').item.json.spreadsheetId;\nconst emails = $input.first().json.emails || [];\n\n// Create header row\nconst rows = [\n  {\n    json: {\n      spreadsheetId: spreadsheetId,\n      company: 'Company',\n      emailSubject: 'Email Subject',\n      emailBody: 'Email Body',\n      status: 'Status',\n      approved: 'Approved (YES/NO)',\n      createdAt: 'Created At'\n    }\n  }\n];\n\n// Add data rows\nemails.forEach(email => {\n  rows.push({\n    json: {\n      spreadsheetId: spreadsheetId,\n      company: email.company || '',\n      emailSubject: email.emailSubject || '',\n      emailBody: email.emailBody || '',\n      status: email.status || 'draft',\n      approved: 'NO',\n      createdAt: email.createdAt || ''\n    }\n  });\n});\n\nreturn rows;`
        },
        position: [2940, 400]
      }
    }))
    // Write rows to Google Sheet
    .then(node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Write Email Drafts to Sheet',
        parameters: {
          resource: 'sheet',
          operation: 'append',
          documentId: { __rl: true, mode: 'id', value: '={{ $json.spreadsheetId }}' },
          sheetName: 'Email Drafts',
          options: {
            useAppend: true
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [3240, 400]
      }
    }))
    // Wait for approval
    .then(node({
      type: 'n8n-nodes-base.wait',
      version: 1.1,
      config: {
        name: 'Wait for Approval',
        parameters: {
          resume: 'form',
          formTitle: 'Email Campaign Approval',
          formDescription: `<h3>Review Email Drafts</h3>\n<p>Please review the email drafts in the Google Sheet and approve them:</p>\n<p><strong>Sheet URL:</strong> <a href=\"https://docs.google.com/spreadsheets/d/{{ $('Create Email Draft Sheet').item.json.spreadsheetId }}\" target=\"_blank\">Open Sheet</a></p>\n<p>Once you've reviewed and marked emails as approved (change \"NO\" to \"YES\" in the Approved column), click the button below to proceed with sending.</p>`,
          formFields: {
            values: [
              {
                fieldName: 'confirmed',
                fieldLabel: 'I have reviewed and approved the emails',
                fieldType: 'checkbox',
                requiredField: true,
                fieldOptions: {
                  values: [
                    {
                      option: 'Yes, send approved emails'
                    }
                  ]
                }
              }
            ]
          },
          responseMode: 'onReceived',
          options: {}
        },
        position: [3540, 400]
      }
    }))
    // Read approved emails from sheet
    .then(node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Read Approved Emails',
        parameters: {
          resource: 'sheet',
          operation: 'read',
          documentId: { __rl: true, mode: 'id', value: '={{ $(\'Create Email Draft Sheet\').item.json.spreadsheetId }}' },
          sheetName: 'Email Drafts',
          filtersUI: {},
          options: {
            range: 'A2:G1000'
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [3840, 400]
      }
    }))
    // Filter only approved emails
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Filter Approved Emails',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Filter emails where approved column is YES\nconst allRows = $input.all();\n\nconst approvedEmails = allRows.filter(row => {\n  const approved = (row.json.approved || row.json.Approved || '').toString().toUpperCase();\n  return approved === 'YES' || approved === 'Y';\n});\n\nif (approvedEmails.length === 0) {\n  return [{\n    json: {\n      message: 'No emails were approved for sending',\n      count: 0\n    }\n  }];\n}\n\nreturn approvedEmails.map(email => ({\n  json: {\n    company: email.json.company || email.json.Company,\n    emailSubject: email.json.emailSubject || email.json['Email Subject'],\n    emailBody: email.json.emailBody || email.json['Email Body'],\n    toEmail: placeholder('Recipient email address for ' + (email.json.company || email.json.Company))\n  }\n}));`
        },
        position: [4140, 400]
      }
    }))
  )
  // Send emails in batches to avoid rate limits
  .then(
    splitInBatches({ parameters: { batchSize: 5 }, version: 3 })
      .each()
      .then(node({
        type: 'n8n-nodes-base.emailSend',
        version: 2.1,
        config: {
          name: 'Send Email',
          parameters: {
            resource: 'email',
            operation: 'send',
            fromEmail: placeholder('Your sender email address'),
            toEmail: '={{ $json.toEmail }}',
            subject: '={{ $json.emailSubject }}',
            emailFormat: 'html',
            html: '={{ $json.emailBody }}',
            options: {}
          },
          credentials: {
            smtp: newCredential('SMTP Email Account')
          },
          position: [4540, 400]
        }
      }))
      .then(node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Log Sent Email',
          parameters: {
            mode: 'runOnceForEachItem',
            jsCode: `return {\n  json: {\n    company: $json.company,\n    emailSubject: $json.emailSubject,\n    toEmail: $json.toEmail,\n    sentAt: new Date().toISOString(),\n    status: 'sent'\n  }\n};`
          },
          position: [4840, 400]
        }
      }))
      .loop()
      .done()
      .then(node({
        type: 'n8n-nodes-base.aggregate',
        version: 1,
        config: {
          name: 'Aggregate Sent Emails',
          parameters: {
            aggregate: 'aggregateAllItemData',
            destinationFieldName: 'sentEmails',
            include: 'allFields',
            options: {}
          },
          position: [5140, 200]
        }
      }))
      .then(node({
        type: 'n8n-nodes-base.set',
        version: 3.4,
        config: {
          name: 'Campaign Summary',
          parameters: {
            mode: 'manual',
            assignments: {
              assignments: [
                {
                  id: 'summary',
                  name: 'summary',
                  value: '={{ "Email campaign completed. Total emails sent: " + $json.sentEmails.length }}',
                  type: 'string'
                },
                {
                  id: 'completedAt',
                  name: 'completedAt',
                  value: '={{ $now.toISO() }}',
                  type: 'string'
                },
                {
                  id: 'sheetUrl',
                  name: 'sheetUrl',
                  value: '={{ "https://docs.google.com/spreadsheets/d/" + $(\'Create Email Draft Sheet\').item.json.spreadsheetId }}',
                  type: 'string'
                }
              ]
            },
            options: {}
          },
          position: [5440, 200]
        }
      }))
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });