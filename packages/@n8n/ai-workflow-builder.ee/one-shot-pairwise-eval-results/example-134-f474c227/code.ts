return workflow('regulatory-compliance-sentinel', 'Regulatory Compliance Sentinel (RAG)')
  // Preparation Chain: Load regulatory documents into vector store
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Load Regulations (One-time Setup)',
        position: [240, 100]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Prepare Regulatory PDFs',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'regulation_name',
                name: 'regulation_name',
                value: placeholder('Name of regulation (e.g., GDPR, Municipal Code)'),
                type: 'string'
              },
              {
                id: 'regulation_file',
                name: 'regulation_file',
                value: placeholder('Upload PDF file of regulation'),
                type: 'string'
              }
            ]
          }
        },
        notes: 'Upload regulatory documents (GDPR, local laws, etc.) as binary data',
        position: [540, 100]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.vectorStoreInMemory',
      version: 1.3,
      config: {
        name: 'Store Regulations in Vector DB',
        parameters: {
          mode: 'insert',
          clearStore: false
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
          }),
          documentLoader: node({
            type: '@n8n/n8n-nodes-langchain.documentDefaultDataLoader',
            version: 1.1,
            config: {
              name: 'Load PDF Documents',
              parameters: {
                dataType: 'binary',
                binaryMode: 'allInputData',
                loader: 'pdfLoader',
                binaryDataKey: 'data',
                textSplittingMode: 'custom'
              }
            }
          }),
          textSplitter: node({
            type: '@n8n/n8n-nodes-langchain.textSplitterRecursiveCharacterTextSplitter',
            version: 1,
            config: {
              name: 'Split Regulations',
              parameters: {
                chunkSize: 1000,
                chunkOverlap: 200
              }
            }
          })
        },
        notes: 'Embeds and stores regulatory documents for retrieval',
        position: [840, 100]
      }
    }))
  )
  // Main Compliance Check Chain: Analyze policy draft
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
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Prepare Policy Draft',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'policy_draft',
                name: 'policy_draft',
                value: placeholder('Paste policy draft text or upload PDF'),
                type: 'string'
              },
              {
                id: 'policy_name',
                name: 'policy_name',
                value: placeholder('Name of policy being reviewed'),
                type: 'string'
              }
            ]
          }
        },
        notes: 'Input the policy draft to be checked for compliance',
        position: [540, 500]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.chainRetrievalQa',
      version: 1.7,
      config: {
        name: 'Compliance Analysis Agent',
        parameters: {
          promptType: 'define',
          text: '={{ $json.policy_draft }}',
          options: {
            systemMessage: `You are a Legal Compliance Officer with expertise in regulatory compliance.

Your task:
1. Review the provided policy draft against the retrieved regulatory documents (GDPR, local laws, etc.)
2. Identify ANY clauses or sections that contradict, violate, or fail to comply with the regulations
3. For each non-compliant section, provide:
   - The specific clause from the policy draft
   - The regulation it violates (with citation)
   - Why it's non-compliant
   - Recommended correction

Format your response as a structured compliance report with:
- Executive Summary
- Non-Compliant Sections (numbered list)
- Compliant Sections (brief mention)
- Overall Risk Assessment (Low/Medium/High)
- Recommended Actions`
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
                  temperature: 0.2
                }
              },
              credentials: {
                googlePalmApi: newCredential('Google Gemini API')
              }
            }
          }),
          retriever: node({
            type: '@n8n/n8n-nodes-langchain.retrieverVectorStore',
            version: 1,
            config: {
              name: 'Retrieve Relevant Regulations',
              parameters: {
                topK: 10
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
        },
        notes: 'RAG-powered compliance analysis using vector search',
        position: [840, 500]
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
                id: 'policy_name',
                name: 'Policy Name',
                value: '={{ $json.policy_name }}',
                type: 'string'
              },
              {
                id: 'review_date',
                name: 'Review Date',
                value: '={{ $now.toFormat("yyyy-MM-dd HH:mm") }}',
                type: 'string'
              },
              {
                id: 'compliance_report',
                name: 'Compliance Report',
                value: '={{ $json.output }}',
                type: 'string'
              },
              {
                id: 'status',
                name: 'Status',
                value: '={{ $json.output.includes("High") ? "URGENT REVIEW REQUIRED" : $json.output.includes("Medium") ? "Review Recommended" : "Minor Issues" }}',
                type: 'string'
              }
            ]
          }
        },
        notes: 'Structure the report for Google Sheets and email',
        position: [1140, 500]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Add to Compliance Log',
        parameters: {
          resource: 'sheet',
          operation: 'append',
          documentId: {
            __rl: true,
            mode: 'list',
            value: placeholder('Select your Google Sheets document'),
            cachedResultName: 'Compliance Reports'
          },
          sheetName: placeholder('Sheet name (e.g., Compliance_Log)'),
          options: {
            cellFormat: 'USER_ENTERED'
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        notes: 'Log all compliance reviews to Google Sheets',
        position: [1440, 400]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.emailSend',
      version: 2.1,
      config: {
        name: 'Send Compliance Report Email',
        parameters: {
          fromEmail: placeholder('sender@company.com'),
          toEmail: placeholder('legal-team@company.com'),
          subject: '={{ "Compliance Review: " + $json["Policy Name"] + " - " + $json.Status }}',
          emailFormat: 'html',
          html: `={
  "<h2>Regulatory Compliance Review Report</h2>" +
  "<p><strong>Policy:</strong> " + $json["Policy Name"] + "</p>" +
  "<p><strong>Review Date:</strong> " + $json["Review Date"] + "</p>" +
  "<p><strong>Status:</strong> <span style='color: " + 
    ($json.Status.includes("URGENT") ? "red" : $json.Status.includes("Review") ? "orange" : "green") + 
    "'>" + $json.Status + "</span></p>" +
  "<hr>" +
  "<div style='white-space: pre-wrap; font-family: monospace;'>" + $json["Compliance Report"] + "</div>" +
  "<hr>" +
  "<p><em>This report was automatically generated by the Regulatory Compliance Sentinel.</em></p>"
}`,
          options: {
            allowUnauthorizedCerts: false
          }
        },
        credentials: {
          smtp: newCredential('SMTP Email Account')
        },
        notes: 'Email the compliance report to legal team',
        position: [1440, 600]
      }
    }))
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });