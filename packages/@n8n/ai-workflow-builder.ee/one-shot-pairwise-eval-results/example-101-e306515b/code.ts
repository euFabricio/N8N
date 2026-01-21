return workflow('eval-1768906471850-rm3gwz8f7', 'Company Outreach Automation with RAG')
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
  // Step 1: Parse company list input
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Parse Company List',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Parse company list from input (URLs or names)
const companyInput = $input.first().json.companyList || placeholder('Paste company list here (URLs or names, one per line)');
const companies = companyInput.split('\\n').filter(c => c.trim());

return companies.map(company => ({
  json: {
    company: company.trim(),
    isUrl: company.includes('http') || company.includes('www.')
  }
}));`
        },
        position: [540, 400]
      }
    })
  )
  // Step 2: Research each company using AI Agent with web scraping
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Research Company Agent',
        parameters: {
          text: `Research the following company and extract comprehensive information including:
- Company name
- Industry/sector
- Main products or services
- Company size (if available)
- Contact email (IMPORTANT: find the general contact or sales email)
- Key decision makers (if available)
- Recent news or achievements
- Company description

Company to research: {{ $json.company }}

Provide the information in a structured format.`,
          options: {
            systemMessage: 'You are a professional business researcher. Extract accurate and comprehensive company information. Always try to find contact email addresses from the company website or public sources.'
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
              type: '@n8n/n8n-nodes-langchain.toolCode',
              version: 1.3,
              config: {
                name: 'Web Scraper Tool',
                parameters: {
                  description: 'Scrapes and extracts information from a company website URL. Returns the text content of the webpage.',
                  language: 'javaScript',
                  jsCode: `// Simple web scraping using HTTP request
const url = query;
if (!url.startsWith('http')) {
  return 'Please provide a valid URL starting with http:// or https://';
}

try {
  const response = await fetch(url);
  const html = await response.text();
  
  // Extract text content (simple version)
  const text = html
    .replace(/<script[^>]*>.*?<\\/script>/gi, '')
    .replace(/<style[^>]*>.*?<\\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\\s+/g, ' ')
    .trim();
  
  return text.substring(0, 5000); // Limit to 5000 chars
} catch (error) {
  return 'Error fetching URL: ' + error.message;
}`,
                  specifyInputSchema: false
                }
              }
            })
          ]
        },
        position: [840, 400]
      }
    })
  )
  // Step 3: Structure the research data
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Structure Company Data',
        parameters: {
          mode: 'runOnceForEachItem',
          jsCode: `// Extract structured data from AI response
const aiResponse = $input.item.json.output || $input.item.json.text || '';
const originalCompany = $input.item.json.company;

// Try to parse structured information
const data = {
  originalInput: originalCompany,
  companyName: originalCompany,
  email: '',
  industry: '',
  description: '',
  products: '',
  size: '',
  keyPeople: '',
  recentNews: '',
  fullResearch: aiResponse,
  timestamp: new Date().toISOString()
};

// Simple extraction (you can enhance this)
const emailMatch = aiResponse.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}/g);
if (emailMatch && emailMatch.length > 0) {
  data.email = emailMatch[0];
}

return { json: data };`
        },
        position: [1140, 400]
      }
    })
  )
  // Step 4: Store company data in Pinecone vector store
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.vectorStorePinecone',
      version: 1.3,
      config: {
        name: 'Store in Pinecone',
        parameters: {
          mode: 'insert',
          pineconeIndex: { __rl: true, mode: 'list', value: placeholder('Select your Pinecone index') },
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
        position: [1440, 400]
      }
    })
  )
  // Step 5: Retrieve your company details from Pinecone for personalization
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.vectorStorePinecone',
      version: 1.3,
      config: {
        name: 'Get My Company Info',
        parameters: {
          mode: 'load',
          pineconeIndex: { __rl: true, mode: 'list', value: placeholder('Select your Pinecone index') },
          prompt: placeholder('Enter your company name to retrieve your company details'),
          topK: 1,
          includeDocumentMetadata: true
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
          })
        },
        position: [1740, 400]
      }
    })
  )
  // Step 6: Generate personalized email drafts using AI
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Email Generation Agent',
        parameters: {
          text: `Generate a personalized outreach email based on the following information:

Recipient Company Information:
{{ $('Structure Company Data').item.json.fullResearch }}

Recipient Email: {{ $('Structure Company Data').item.json.email }}

Your Company Information (from RAG):
{{ $json.pageContent }}

Email Request:
{{ ${placeholder('Describe what you want to say in the email (e.g., partnership proposal, product demo, etc.)')} }}

Create a professional, personalized email that:
1. Addresses the recipient company specifically
2. Shows you understand their business
3. Clearly explains the value proposition from your company
4. Has a clear call-to-action
5. Is concise (200-300 words)

Return ONLY the email content without subject line.`,
          options: {
            systemMessage: 'You are an expert email copywriter specializing in B2B outreach. Write compelling, personalized emails that get responses.'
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
                  temperature: 0.7
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          })
        },
        position: [2040, 400]
      }
    })
  )
  // Step 7: Format data for Google Sheets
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
                name: 'Company Name',
                value: '={{ $(\'Structure Company Data\').item.json.companyName }}',
                type: 'string'
              },
              {
                id: 'email',
                name: 'Email',
                value: '={{ $(\'Structure Company Data\').item.json.email }}',
                type: 'string'
              },
              {
                id: 'industry',
                name: 'Industry',
                value: '={{ $(\'Structure Company Data\').item.json.industry }}',
                type: 'string'
              },
              {
                id: 'emailDraft',
                name: 'Email Draft',
                value: '={{ $json.output }}',
                type: 'string'
              },
              {
                id: 'status',
                name: 'Status',
                value: 'Pending Approval',
                type: 'string'
              },
              {
                id: 'timestamp',
                name: 'Created At',
                value: '={{ $now.toISO() }}',
                type: 'string'
              }
            ]
          }
        },
        position: [2340, 400]
      }
    })
  )
  // Step 8: Aggregate all emails into one item for batch export
  .then(
    node({
      type: 'n8n-nodes-base.aggregate',
      version: 1,
      config: {
        name: 'Combine All Emails',
        parameters: {
          aggregate: 'aggregateAllItemData',
          destinationFieldName: 'emails',
          include: 'allFields'
        },
        position: [2640, 400]
      }
    })
  )
  // Step 9: Export to Google Sheets
  .then(
    node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Export to Google Sheets',
        parameters: {
          resource: 'sheet',
          operation: 'append',
          documentId: { __rl: true, mode: 'list', value: placeholder('Select your Google Sheet') },
          sheetName: placeholder('Enter sheet name (e.g., Email Drafts)'),
          options: {
            useAppend: true
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [2940, 400]
      }
    })
  )
  // Step 10: Send approval request via Slack
  .then(
    node({
      type: 'n8n-nodes-base.slack',
      version: 2.4,
      config: {
        name: 'Request Approval (Slack)',
        parameters: {
          resource: 'message',
          operation: 'sendAndWait',
          select: 'channel',
          channelId: { __rl: true, mode: 'list', value: placeholder('Select Slack channel for approval') },
          message: `📧 *Email Campaign Ready for Approval*\n\n*Total Emails Generated:* {{ $(\'Combine All Emails\').item.json.emails.length }}\n\n*Google Sheet:* {{ $json.spreadsheetUrl || 'Check your Google Sheets' }}\n\nPlease review the email drafts in the Google Sheet and approve to send.`,
          responseType: 'approval',
          approvalOptions: {
            values: {
              approvalType: 'double',
              approveLabel: '✅ Approve & Send Emails',
              buttonApprovalStyle: 'primary',
              disapproveLabel: '❌ Reject',
              buttonDisapprovalStyle: 'secondary'
            }
          },
          options: {}
        },
        credentials: {
          slackOAuth2Api: newCredential('Slack OAuth2')
        },
        position: [3240, 400]
      }
    })
  )
  // Step 11: Check approval status
  .then(
    ifBranch(
      [
        // True branch: Approved - proceed to send emails
        node({
          type: 'n8n-nodes-base.code',
          version: 2,
          config: {
            name: 'Prepare Email Sending',
            parameters: {
              mode: 'runOnceForAllItems',
              jsCode: `// Extract emails from aggregated data
const emailsData = $(\'Combine All Emails\').item.json.emails || [];

return emailsData.map(email => ({
  json: {
    to: email[\'Email\'],
    companyName: email[\'Company Name\'],
    emailBody: email[\'Email Draft\'],
    subject: \`Partnership Opportunity with ${placeholder('Your Company Name')}
  }
}));`
            },
            position: [3840, 200]
          }
        })
        .then(
          node({
            type: 'n8n-nodes-base.gmail',
            version: 2.2,
            config: {
              name: 'Send Emails via Gmail',
              parameters: {
                resource: 'message',
                operation: 'send',
                sendTo: '={{ $json.to }}',
                subject: '={{ $json.subject }}',
                emailType: 'html',
                message: '={{ $json.emailBody }}',
                options: {}
              },
              credentials: {
                gmailOAuth2: newCredential('Gmail OAuth2')
              },
              position: [4140, 200]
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
                channelId: { __rl: true, mode: 'list', value: placeholder('Select Slack channel for notifications') },
                messageType: 'text',
                text: `✅ *Email Campaign Completed*\n\n*Emails Sent:* {{ $(\'Prepare Email Sending\').all().length }}\n*Status:* All emails sent successfully!`,
                otherOptions: {}
              },
              credentials: {
                slackOAuth2Api: newCredential('Slack OAuth2')
              },
              position: [4440, 200]
            }
          })
        ),
        // False branch: Rejected - notify and stop
        node({
          type: 'n8n-nodes-base.slack',
          version: 2.4,
          config: {
            name: 'Notify Rejection',
            parameters: {
              resource: 'message',
              operation: 'post',
              select: 'channel',
              channelId: { __rl: true, mode: 'list', value: placeholder('Select Slack channel for notifications') },
              messageType: 'text',
              text: '❌ *Email Campaign Rejected*\n\nThe email campaign was not approved. No emails were sent.',
              otherOptions: {}
            },
            credentials: {
              slackOAuth2Api: newCredential('Slack OAuth2')
            },
            position: [3840, 600]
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
                operator: { type: 'boolean', operation: 'equals' }
              }
            ]
          }
        },
        position: [3540, 400]
      }
    )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });