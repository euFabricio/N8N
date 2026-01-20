return workflow('regulatory-compliance-sentinel', 'Regulatory Compliance Sentinel (RAG)')
  // ============================================================================
  // PREPARATION CHAIN: One-time Vector Store Setup
  // Load regulatory documents (PDFs) into in-memory vector store
  // ============================================================================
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
        name: 'Prepare Regulatory Documents',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Simulate regulatory document data (in production, load from files)
const regulations = [
  {
    title: 'GDPR - General Data Protection Regulation',
    content: 'Article 5: Personal data shall be processed lawfully, fairly and in a transparent manner. Data must be collected for specified, explicit and legitimate purposes. Storage limitation: kept in a form which permits identification of data subjects for no longer than necessary.',
    source: 'EU GDPR',
    category: 'data_protection'
  },
  {
    title: 'GDPR - Data Storage Requirements',
    content: 'Article 17: Right to erasure (right to be forgotten). Article 25: Data protection by design and by default. Personal data must be encrypted and pseudonymized where possible.',
    source: 'EU GDPR',
    category: 'data_storage'
  },
  {
    title: 'Municipal Code - Surveillance Regulations',
    content: 'Section 42.3: Video surveillance in public spaces requires explicit consent and clear signage. Retention period must not exceed 30 days unless required for legal proceedings. Facial recognition technology is prohibited without special permit.',
    source: 'Local Municipal Code',
    category: 'surveillance'
  },
  {
    title: 'Data Breach Notification Law',
    content: 'Organizations must notify affected individuals within 72 hours of discovering a data breach. Notification must include nature of breach, categories of data affected, and remedial measures taken.',
    source: 'Local Data Protection Act',
    category: 'data_breach'
  },
  {
    title: 'Privacy Impact Assessment Requirements',
    content: 'Any processing of personal data that involves systematic monitoring or large-scale processing of sensitive data requires a Privacy Impact Assessment (PIA) before implementation.',
    source: 'Privacy Regulation Framework',
    category: 'privacy_assessment'
  }
];

return regulations.map(reg => ({ json: reg }));`
        },
        position: [540, 100]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.vectorStoreInMemory',
      version: 1.3,
      config: {
        name: 'Insert into Vector Store',
        parameters: {
          mode: 'insert',
          clearStore: true
        },
        subnodes: {
          embedding: node({
            type: '@n8n/n8n-nodes-langchain.embeddingsGoogleGemini',
            version: 1,
            config: {
              name: 'Google Gemini Embeddings',
              credentials: {
                googlePalmApi: newCredential('Google Gemini API')
              }
            }
          }),
          documentLoader: node({
            type: '@n8n/n8n-nodes-langchain.documentDefaultDataLoader',
            version: 1.1,
            config: {
              name: 'Load Regulation Text',
              parameters: {
                dataType: 'json',
                jsonMode: 'expressionData',
                jsonData: '={{ { "text": $json.title + "\\n\\n" + $json.content, "metadata": { "source": $json.source, "category": $json.category } } }}',
                loader: 'textLoader',
                textSplittingMode: 'simple'
              }
            }
          })
        },
        position: [840, 100]
      }
    }))
  )
  
  // ============================================================================
  // MAIN WORKFLOW: Policy Draft Compliance Check
  // Upload draft → Vector search → AI analysis → Report to Sheets → Email
  // ============================================================================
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
        name: 'Sample Policy Draft',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Simulate uploaded policy draft
const policyDraft = {
  title: 'New Employee Monitoring Policy',
  content: \`
Section 1: Data Collection
The company will collect and store employee location data, browsing history, and email communications for performance monitoring purposes. This data will be retained indefinitely for future reference and analysis.

Section 2: Surveillance Systems
Video cameras with facial recognition will be installed in all office areas including break rooms and restrooms to ensure security and productivity. Employees will be notified via company handbook.

Section 3: Data Breach Protocol
In the event of a data breach, the IT department will investigate and notify affected parties within 90 days if deemed necessary by management.

Section 4: Third-Party Sharing
Employee data may be shared with third-party vendors for analytics purposes without explicit individual consent, as covered under general employment agreement.
  \`,
  submittedBy: 'HR Department',
  submittedDate: new Date().toISOString()
};

return [{ json: policyDraft }];`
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
          text: '={{ $json.content }}',
          options: {
            systemMessage: `You are a Legal Compliance Officer specializing in data protection and privacy law.

Your task:
1. Review the provided policy draft against relevant regulations from the vector store
2. Identify ALL clauses that contradict or violate regulations
3. For each violation, cite the specific regulation and explain the conflict
4. Provide specific recommendations to make the policy compliant

Format your response as:

## COMPLIANCE ANALYSIS REPORT

### VIOLATIONS FOUND:
[List each violation with regulation citation]

### RECOMMENDATIONS:
[Specific changes needed]

### RISK LEVEL:
[High/Medium/Low]

Be thorough and specific. This is a legal compliance review.`
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatGoogleGemini',
            version: 1,
            config: {
              name: 'Gemini Chat Model',
              parameters: {
                modelName: 'models/gemini-2.0-flash-exp'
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
              name: 'Search Regulations',
              parameters: {
                topK: 5
              },
              subnodes: {
                vectorStore: node({
                  type: '@n8n/n8n-nodes-langchain.vectorStoreInMemory',
                  version: 1.3,
                  config: {
                    name: 'Regulatory Database',
                    parameters: {
                      mode: 'retrieve'
                    },
                    subnodes: {
                      embedding: node({
                        type: '@n8n/n8n-nodes-langchain.embeddingsGoogleGemini',
                        version: 1,
                        config: {
                          name: 'Gemini Embeddings',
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
                id: 'timestamp',
                name: 'Timestamp',
                value: '={{ $now.toISO() }}',
                type: 'string'
              },
              {
                id: 'policy_title',
                name: 'Policy Title',
                value: '={{ $(\'Sample Policy Draft\').item.json.title }}',
                type: 'string'
              },
              {
                id: 'submitted_by',
                name: 'Submitted By',
                value: '={{ $(\'Sample Policy Draft\').item.json.submittedBy }}',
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
                value: '={{ $json.output.includes("VIOLATIONS FOUND") ? "Non-Compliant" : "Compliant" }}',
                type: 'string'
              }
            ]
          }
        },
        position: [1140, 500]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Save to Compliance Log',
        parameters: {
          resource: 'sheet',
          operation: 'append',
          documentId: { __rl: true, mode: 'list', value: placeholder('Select your Google Sheet') },
          sheetName: { __rl: true, mode: 'list', value: 'Compliance Reports' },
          options: {
            cellFormat: 'USER_ENTERED'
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
          fromEmail: placeholder('compliance@yourcompany.com'),
          toEmail: '={{ $(\'Sample Policy Draft\').item.json.submittedBy.toLowerCase().replace(" ", ".") }}@company.com',
          subject: '🔍 Compliance Review: {{ $(\'Sample Policy Draft\').item.json.title }}',
          emailFormat: 'html',
          html: `<h2>Regulatory Compliance Analysis</h2>

<p><strong>Policy:</strong> {{ $('Sample Policy Draft').item.json.title }}</p>
<p><strong>Submitted By:</strong> {{ $('Sample Policy Draft').item.json.submittedBy }}</p>
<p><strong>Review Date:</strong> {{ $now.toFormat('yyyy-MM-dd HH:mm') }}</p>
<p><strong>Status:</strong> <span style="color: {{ $json.Status === 'Compliant' ? 'green' : 'red' }}">{{ $json.Status }}</span></p>

<hr>

<h3>Detailed Analysis:</h3>
<pre style="background: #f5f5f5; padding: 15px; border-radius: 5px; white-space: pre-wrap;">{{ $json['Compliance Report'] }}</pre>

<hr>

<p><em>This report has been automatically generated by the Regulatory Compliance Sentinel.</em></p>
<p><em>Full report saved to Google Sheets compliance log.</em></p>`,
          options: {}
        },
        credentials: {
          smtp: newCredential('SMTP Email Account')
        },
        position: [1740, 500]
      }
    }))
  )
  
  // Add documentation sticky notes
  .add(sticky('## 📚 PREPARATION PHASE\n\nRun this chain ONCE to load regulatory documents into the vector store.\n\nIn production, replace the Code node with actual PDF file uploads.', {
    color: 5,
    position: [200, -20],
    width: 780,
    height: 140
  }))
  .add(sticky('## 🔍 COMPLIANCE CHECK WORKFLOW\n\n1. Upload policy draft\n2. AI agent retrieves relevant regulations from vector store\n3. Gemini analyzes draft against regulations\n4. Report saved to Google Sheets\n5. Email sent to submitter', {
    color: 4,
    position: [200, 380],
    width: 1680,
    height: 140
  }));