return workflow('regulatory-compliance-sentinel', 'Regulatory Compliance Sentinel RAG')
  // Sticky note for Preparation Phase
  .add(sticky('## Preparation Phase (One-time Setup)\n\nThis section loads regulatory documents (GDPR, municipal codes) into the vector store.\nRun this once to populate the knowledge base.', {
    color: 5,
    position: [200, 80],
    width: 600,
    height: 120
  }))
  
  // Preparation Phase: Load regulatory documents into vector store
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Setup: Load Regulations',
        position: [240, 280]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Prepare PDF Data',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'pdf1',
                name: 'data',
                value: placeholder('Upload regulatory PDF files (GDPR, municipal codes, etc.) as binary data'),
                type: 'string'
              }
            ]
          }
        },
        position: [540, 280]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.vectorStoreInMemory',
      version: 1.3,
      config: {
        name: 'Insert Regulations into Vector Store',
        parameters: {
          mode: 'insert',
          clearStore: false
        },
        subnodes: {
          embedding: node({
            type: '@n8n/n8n-nodes-langchain.embeddingsGoogleGemini',
            version: 1,
            config: {
              name: 'Google Gemini Embeddings',
              parameters: {
                modelName: 'models/text-embedding-004'
              },
              credentials: {
                googlePalmApi: newCredential('Google Gemini API')
              }
            }
          }),
          documentLoader: node({
            type: '@n8n/n8n-nodes-langchain.documentDefaultDataLoader',
            version: 1.1,
            config: {
              name: 'PDF Document Loader',
              parameters: {
                dataType: 'binary',
                binaryMode: 'allInputData',
                loader: 'pdfLoader',
                binaryDataKey: 'data',
                textSplittingMode: 'simple'
              }
            }
          })
        },
        position: [840, 280]
      }
    }))
  )
  
  // Sticky note for Main Workflow
  .add(sticky('## Main Workflow: Compliance Review\n\nUpload policy drafts to check against regulatory database.\nThe AI agent will identify contradictions and generate a compliance report.', {
    color: 4,
    position: [200, 480],
    width: 600,
    height: 120
  }))
  
  // Main Workflow: Compliance checking
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Upload Policy Draft',
        position: [240, 680]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Prepare Policy Draft',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'draft',
                name: 'policyDraft',
                value: placeholder('Enter the policy draft text or upload as file'),
                type: 'string'
              },
              {
                id: 'keywords',
                name: 'searchKeywords',
                value: 'data storage, surveillance, privacy, personal data, consent',
                type: 'string'
              }
            ]
          }
        },
        position: [540, 680]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Legal Compliance Officer AI',
        parameters: {
          text: '={{ $json.policyDraft }}',
          options: {
            systemMessage: 'You are a Legal Compliance Officer with expertise in regulatory compliance. Review the user\'s policy draft against the provided regulatory context (GDPR, municipal codes, and other relevant laws). Identify any clauses that contradict or violate the regulations. For each issue found, specify: 1) The problematic clause from the draft, 2) The specific regulation it violates, 3) The nature of the contradiction, 4) Recommended corrective action. Be thorough and precise in your analysis.'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatGoogleGemini',
            version: 1,
            config: {
              name: 'Gemini Chat Model',
              parameters: {
                modelName: 'models/gemini-2.5-flash',
                options: {
                  temperature: 0.3
                }
              },
              credentials: {
                googlePalmApi: newCredential('Google Gemini API')
              }
            }
          }),
          tools: [
            node({
              type: '@n8n/n8n-nodes-langchain.toolVectorStore',
              version: 1.1,
              config: {
                name: 'Regulatory Database Tool',
                parameters: {
                  description: 'regulatory laws and compliance requirements including GDPR, data protection laws, surveillance regulations, and municipal codes. Use this to find relevant legal requirements when reviewing policy drafts.',
                  topK: 8
                },
                subnodes: {
                  vectorStore: node({
                    type: '@n8n/n8n-nodes-langchain.vectorStoreInMemory',
                    version: 1.3,
                    config: {
                      name: 'Regulatory Vector Store',
                      parameters: {
                        mode: 'retrieve'
                      },
                      subnodes: {
                        embedding: node({
                          type: '@n8n/n8n-nodes-langchain.embeddingsGoogleGemini',
                          version: 1,
                          config: {
                            name: 'Gemini Embeddings',
                            parameters: {
                              modelName: 'models/text-embedding-004'
                            },
                            credentials: {
                              googlePalmApi: newCredential('Google Gemini API')
                            }
                          }
                        })
                      }
                    }
                  })
                }
              }
            })
          ]
        },
        position: [840, 680]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format Compliance Report',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'report',
                name: 'complianceReport',
                value: '={{ $json.output }}',
                type: 'string'
              },
              {
                id: 'timestamp',
                name: 'reviewDate',
                value: '={{ $now.toISO() }}',
                type: 'string'
              },
              {
                id: 'status',
                name: 'status',
                value: '={{ $json.output.toLowerCase().includes("no violations") || $json.output.toLowerCase().includes("compliant") ? "COMPLIANT" : "NON-COMPLIANT" }}',
                type: 'string'
              },
              {
                id: 'summary',
                name: 'summary',
                value: '=Compliance Review completed on {{ $now.toFormat("yyyy-MM-dd HH:mm") }}',
                type: 'string'
              }
            ]
          }
        },
        position: [1140, 680]
      }
    }))
    .then(node({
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
            value: placeholder('Select your Google Sheets document for compliance tracking')
          },
          sheetName: placeholder('Enter sheet name (e.g., "Compliance Reports")'),
          options: {
            cellFormat: 'USER_ENTERED'
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [1440, 680]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.emailSend',
      version: 2.1,
      config: {
        name: 'Send Compliance Report Email',
        parameters: {
          fromEmail: placeholder('sender@company.com'),
          toEmail: placeholder('compliance-team@company.com'),
          subject: '=Compliance Review Report - {{ $json.status }} - {{ $now.toFormat("yyyy-MM-dd") }}',
          emailFormat: 'html',
          html: '=<h2>Regulatory Compliance Review Report</h2>\n<p><strong>Review Date:</strong> {{ $json.reviewDate }}</p>\n<p><strong>Status:</strong> <span style="color: {{ $json.status === "COMPLIANT" ? "green" : "red" }}">{{ $json.status }}</span></p>\n<hr>\n<h3>Detailed Analysis:</h3>\n<pre>{{ $json.complianceReport }}</pre>\n<hr>\n<p><em>This report has been automatically generated by the Regulatory Compliance Sentinel system.</em></p>',
          options: {}
        },
        credentials: {
          smtp: newCredential('SMTP Email Account')
        },
        position: [1740, 680]
      }
    }))
  )
  
  // Add informational sticky notes
  .add(sticky('💡 **How to Use:**\n\n1. First, run the "Setup" trigger to load regulatory PDFs\n2. Then use "Upload Policy Draft" to check new policies\n3. Reports are saved to Google Sheets and emailed', {
    color: 2,
    position: [200, 900],
    width: 400,
    height: 160
  }))
  
  .settings({
    timezone: 'UTC',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });