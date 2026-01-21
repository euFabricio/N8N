return workflow('regulatory-compliance-sentinel', 'Regulatory Compliance Sentinel RAG')
  // PREPARATION PHASE: Vector Store Setup (One-time)
  // This chain loads regulatory documents into the vector store
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Setup: Load Regulations',
        position: [240, 100]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Prepare PDF Data',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Simulate PDF binary data for regulatory documents
// In production, this would come from file uploads or storage
return [
  {
    json: {
      fileName: 'GDPR_Regulation.pdf',
      description: 'General Data Protection Regulation'
    },
    binary: {
      data: {
        fileName: 'GDPR_Regulation.pdf',
        mimeType: 'application/pdf'
      }
    }
  },
  {
    json: {
      fileName: 'Municipal_Code.pdf',
      description: 'Local Municipal Codes'
    },
    binary: {
      data: {
        fileName: 'Municipal_Code.pdf',
        mimeType: 'application/pdf'
      }
    }
  }
];`
        },
        position: [540, 100]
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
          embedding: embedding({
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
          documentLoader: documentLoader({
            type: '@n8n/n8n-nodes-langchain.documentDefaultDataLoader',
            version: 1.1,
            config: {
              name: 'PDF Document Loader',
              parameters: {
                dataType: 'binary',
                binaryMode: 'allInputData',
                loader: 'pdfLoader',
                textSplittingMode: 'custom'
              }
            }
          }),
          textSplitter: textSplitter({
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
        position: [840, 100]
      }
    }))
  )
  
  // MAIN WORKFLOW: Compliance Review
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Upload Policy Draft',
        position: [240, 500]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Prepare Draft Document',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Simulate policy draft upload
// In production, this would receive actual file upload
return [{
  json: {
    draftTitle: 'New Data Storage Policy',
    draftContent: placeholder('Paste your policy draft text here'),
    keywords: ['data storage', 'surveillance', 'privacy', 'retention', 'consent']
  }
}];`
        },
        position: [540, 500]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Legal Compliance Officer AI',
        parameters: {
          text: '={{ $json.draftContent }}',
          options: {
            systemMessage: `You are a Legal Compliance Officer with expertise in regulatory compliance.

Your task is to review the provided policy draft against existing regulations (GDPR, municipal codes, etc.) that you can access through your vector store tool.

For the policy draft provided, you must:
1. Search the regulatory database for relevant laws and regulations related to the policy topics
2. Carefully compare each clause in the draft against the retrieved regulations
3. Identify any contradictions, conflicts, or non-compliant sections
4. For each issue found, cite the specific regulation that is violated
5. Provide clear explanations of why each clause is non-compliant

Format your response as a structured compliance report with:
- Executive Summary
- Detailed Findings (each with: Draft Clause, Violated Regulation, Explanation, Recommendation)
- Overall Compliance Status (Compliant/Non-Compliant/Needs Review)`
          }
        },
        subnodes: {
          model: languageModel({
            type: '@n8n/n8n-nodes-langchain.lmChatGoogleGemini',
            version: 1,
            config: {
              name: 'Google Gemini Model',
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
            tool({
              type: '@n8n/n8n-nodes-langchain.toolVectorStore',
              version: 1.1,
              config: {
                name: 'Regulatory Database Tool',
                parameters: {
                  description: 'regulatory laws and compliance requirements including GDPR, data protection laws, and municipal codes. Use this to search for regulations related to data storage, surveillance, privacy, consent, and other policy topics.',
                  topK: 8
                },
                subnodes: {
                  vectorStore: vectorStore({
                    type: '@n8n/n8n-nodes-langchain.vectorStoreInMemory',
                    version: 1.3,
                    config: {
                      name: 'Regulations Vector Store',
                      parameters: {
                        mode: 'retrieve'
                      },
                      subnodes: {
                        embedding: embedding({
                          type: '@n8n/n8n-nodes-langchain.embeddingsOpenAi',
                          version: 1.2,
                          config: {
                            name: 'OpenAI Embeddings for Retrieval',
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
                }
              }
            })
          ]
        },
        position: [840, 500]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Format Compliance Report',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Extract and structure the compliance report
const aiResponse = $input.first().json.output;
const draftTitle = $('Prepare Draft Document').first().json.draftTitle;

const timestamp = new Date().toISOString();

return [{
  json: {
    reportId: 'CR-' + Date.now(),
    timestamp: timestamp,
    policyTitle: draftTitle,
    complianceReport: aiResponse,
    status: aiResponse.toLowerCase().includes('non-compliant') ? 'Non-Compliant' : 
            aiResponse.toLowerCase().includes('compliant') ? 'Compliant' : 'Needs Review',
    reviewedBy: 'AI Legal Compliance Officer',
    // For Google Sheets
    reportDate: new Date().toLocaleDateString(),
    reportTime: new Date().toLocaleTimeString(),
    summary: aiResponse.substring(0, 500) + '...' // First 500 chars for summary
  }
}];`
        },
        position: [1140, 500]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Save to Compliance Tracker',
        parameters: {
          resource: 'sheet',
          operation: 'append',
          documentId: { __rl: true, mode: 'list', value: placeholder('Select your Google Sheet') },
          sheetName: placeholder('Sheet name (e.g., Compliance Reports)'),
          options: {
            columns: {
              mappingMode: 'defineBelow',
              value: {
                'Report ID': '={{ $json.reportId }}',
                'Date': '={{ $json.reportDate }}',
                'Time': '={{ $json.reportTime }}',
                'Policy Title': '={{ $json.policyTitle }}',
                'Status': '={{ $json.status }}',
                'Summary': '={{ $json.summary }}',
                'Full Report': '={{ $json.complianceReport }}'
              }
            }
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [1440, 500]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.emailSend',
      version: 2.1,
      config: {
        name: 'Email Compliance Report',
        parameters: {
          fromEmail: placeholder('sender@company.com'),
          toEmail: placeholder('legal-team@company.com, compliance@company.com'),
          subject: '🔍 Compliance Review: {{ $json.policyTitle }} - {{ $json.status }}',
          emailFormat: 'html',
          html: `<h2>Regulatory Compliance Review Report</h2>

<p><strong>Policy:</strong> {{ $json.policyTitle }}</p>
<p><strong>Report ID:</strong> {{ $json.reportId }}</p>
<p><strong>Date:</strong> {{ $json.reportDate }} {{ $json.reportTime }}</p>
<p><strong>Status:</strong> <span style="color: {{ $json.status === 'Compliant' ? 'green' : 'red' }}">{{ $json.status }}</span></p>

<hr>

<h3>Compliance Analysis</h3>
<pre style="white-space: pre-wrap; font-family: monospace; background: #f5f5f5; padding: 15px; border-radius: 5px;">{{ $json.complianceReport }}</pre>

<hr>

<p><em>This report was generated automatically by the Regulatory Compliance Sentinel AI system.</em></p>
<p><em>Reviewed by: {{ $json.reviewedBy }}</em></p>`,
          options: {
            allowUnauthorizedCerts: false
          }
        },
        credentials: {
          smtp: newCredential('SMTP Email Account')
        },
        position: [1740, 500]
      }
    }))
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });