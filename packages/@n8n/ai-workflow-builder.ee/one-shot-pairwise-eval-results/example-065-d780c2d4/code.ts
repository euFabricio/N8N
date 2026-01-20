return workflow('lead-gen-automation', 'AI Lead Generation with HubSpot')
  .add(
    trigger({
      type: '@n8n/n8n-nodes-langchain.chatTrigger',
      version: 1.4,
      config: {
        name: 'Chat Interface',
        parameters: {
          mode: 'hostedChat',
          public: true,
          initialMessages: 'Welcome to the AI Lead Generation Assistant! 👋\n\nI\'ll help you:\n1. Refine your product offering\n2. Find ideal customers\n3. Create personalized outreach emails\n\nPlease describe your new product/service offering. You can also upload a file with details.',
          availableInChat: true
        },
        position: [240, 400]
      }
    })
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Product Offering Consultant',
        parameters: {
          text: '={{ $json.chatInput }}',
          options: {
            systemMessage: `You are an expert sales consultant with deep knowledge of product positioning and go-to-market strategies.

Your role is to challenge and refine the user's product offering by asking critical questions:

1. VALUE PROPOSITION:
   - What specific problem does this solve?
   - What makes it unique compared to alternatives?
   - What measurable outcomes can customers expect?

2. TARGET MARKET:
   - Who is the ideal customer (industry, company size, role)?
   - What pain points do they experience?
   - What triggers would make them buy now?

3. POSITIONING:
   - What is the key message?
   - What proof points support the claims?
   - What objections might arise?

4. PRICING & BUSINESS MODEL:
   - What is the pricing strategy?
   - What is the expected ROI for customers?

Ask thoughtful, probing questions to help the user create a compelling, well-defined offering. Once you have enough information, summarize the refined offering in a structured format:

**Product/Service Name:**
**Value Proposition:**
**Target Customer Profile:**
- Industry:
- Company Size:
- Key Decision Makers:
- Pain Points:
**Key Benefits:**
**Pricing:**
**Proof Points:**

Be conversational but professional. Challenge assumptions constructively.`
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
                  temperature: 0.7,
                  maxTokens: 2000
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          }),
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
        position: [540, 400]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Extract Offering Details',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'offering',
                name: 'productOffering',
                value: '={{ $json.output }}',
                type: 'string'
              },
              {
                id: 'timestamp',
                name: 'refinedAt',
                value: '={{ $now.toISO() }}',
                type: 'string'
              }
            ]
          }
        },
        position: [840, 400]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.wait',
      version: 1.1,
      config: {
        name: 'Approve Offering',
        parameters: {
          resume: 'form',
          formTitle: 'Review & Approve Product Offering',
          formDescription: '<p>Please review the refined product offering below and approve to proceed with customer research.</p>',
          formFields: {
            values: [
              {
                fieldName: 'offeringReview',
                fieldLabel: 'Refined Product Offering',
                fieldType: 'textarea',
                defaultValue: '={{ $json.productOffering }}',
                requiredField: true
              },
              {
                fieldName: 'targetIndustries',
                fieldLabel: 'Target Industries (comma-separated)',
                fieldType: 'text',
                placeholder: 'e.g., SaaS, E-commerce, Healthcare',
                requiredField: true
              },
              {
                fieldName: 'companySize',
                fieldLabel: 'Target Company Size',
                fieldType: 'dropdown',
                fieldOptions: {
                  values: [
                    { option: 'Startup (1-50)' },
                    { option: 'Small (51-200)' },
                    { option: 'Medium (201-1000)' },
                    { option: 'Enterprise (1000+)' }
                  ]
                },
                requiredField: true
              },
              {
                fieldName: 'approved',
                fieldLabel: 'Approve and proceed to customer research?',
                fieldType: 'checkbox',
                fieldOptions: {
                  values: [
                    { option: 'Yes, proceed with customer research' }
                  ]
                },
                requiredField: true
              }
            ]
          },
          responseMode: 'onReceived'
        },
        position: [1140, 400]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Customer Research Agent',
        parameters: {
          text: `Based on this product offering, identify 5-10 potential customers who would be ideal targets:

Offering: {{ $json.offeringReview }}
Target Industries: {{ $json.targetIndustries }}
Company Size: {{ $json.companySize }}

For each potential customer, provide:
- Company Name
- Industry
- Estimated Size
- Why they're a good fit
- Key decision maker role to target
- Potential pain points this offering solves for them

Format your response as a structured list.`,
          options: {
            systemMessage: `You are an expert B2B sales researcher with deep knowledge of various industries and company profiles.

Your task is to identify ideal customer prospects based on the product offering provided. Use your knowledge to suggest real or realistic company profiles that match the criteria.

For each prospect, think about:
- Their current challenges and pain points
- Why this offering would be valuable to them
- Who the key decision makers would be
- What would trigger them to consider this solution

Provide actionable, specific recommendations that a sales team can use immediately.`
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'GPT-4 Research Model',
              parameters: {
                model: 'gpt-4o',
                options: {
                  temperature: 0.8,
                  maxTokens: 3000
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
                name: 'Company Research Tool',
                parameters: {
                  description: 'Searches for company information and validates if they match the target criteria',
                  language: 'javaScript',
                  jsCode: `// Simulates company research
// In production, this could call external APIs like Clearbit, LinkedIn, etc.

const searchQuery = query;
const companies = [
  { name: 'Example Corp', industry: 'SaaS', size: 'Medium', fit: 'High' },
  { name: 'Tech Solutions Inc', industry: 'Technology', size: 'Small', fit: 'Medium' }
];

return JSON.stringify({
  query: searchQuery,
  results: companies,
  note: 'This is a simulation. Connect to real APIs like Clearbit, ZoomInfo, or LinkedIn for actual data.'
});`
                }
              }
            })
          ]
        },
        position: [1440, 400]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Parse Customer List',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Parse the AI output into structured customer data
const aiOutput = $input.first().json.output;

// This is a simplified parser - in production you'd want more robust parsing
const customers = [
  {
    companyName: placeholder('Company Name 1'),
    industry: placeholder('Industry'),
    contactEmail: placeholder('contact@company1.com'),
    contactFirstName: placeholder('First Name'),
    contactLastName: placeholder('Last Name'),
    contactRole: placeholder('Decision Maker Role'),
    fitReason: placeholder('Why they are a good fit'),
    painPoints: placeholder('Their pain points')
  },
  {
    companyName: placeholder('Company Name 2'),
    industry: placeholder('Industry'),
    contactEmail: placeholder('contact@company2.com'),
    contactFirstName: placeholder('First Name'),
    contactLastName: placeholder('Last Name'),
    contactRole: placeholder('Decision Maker Role'),
    fitReason: placeholder('Why they are a good fit'),
    painPoints: placeholder('Their pain points')
  }
];

return customers.map(c => ({ json: { ...c, aiResearch: aiOutput } }));`
        },
        position: [1740, 400]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.wait',
      version: 1.1,
      config: {
        name: 'Select Customers to Contact',
        parameters: {
          resume: 'form',
          formTitle: 'Review Potential Customers',
          formDescription: '<p>Review the AI-identified prospects below. Select which customers you want to add to HubSpot and create outreach emails for.</p><p><strong>AI Research:</strong><br>{{ $json.aiResearch }}</p>',
          formFields: {
            values: [
              {
                fieldName: 'companyName',
                fieldLabel: 'Company Name',
                fieldType: 'text',
                defaultValue: '={{ $json.companyName }}',
                requiredField: true
              },
              {
                fieldName: 'contactEmail',
                fieldLabel: 'Contact Email',
                fieldType: 'email',
                defaultValue: '={{ $json.contactEmail }}',
                requiredField: true
              },
              {
                fieldName: 'contactFirstName',
                fieldLabel: 'First Name',
                fieldType: 'text',
                defaultValue: '={{ $json.contactFirstName }}',
                requiredField: true
              },
              {
                fieldName: 'contactLastName',
                fieldLabel: 'Last Name',
                fieldType: 'text',
                defaultValue: '={{ $json.contactLastName }}',
                requiredField: true
              },
              {
                fieldName: 'contactRole',
                fieldLabel: 'Role/Title',
                fieldType: 'text',
                defaultValue: '={{ $json.contactRole }}',
                requiredField: true
              },
              {
                fieldName: 'proceed',
                fieldLabel: 'Add this contact to HubSpot?',
                fieldType: 'checkbox',
                fieldOptions: {
                  values: [
                    { option: 'Yes, add to HubSpot and generate email' }
                  ]
                },
                requiredField: true
              }
            ]
          },
          responseMode: 'onReceived'
        },
        position: [2040, 400]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.hubspot',
      version: 2.2,
      config: {
        name: 'Create Contact in HubSpot',
        parameters: {
          resource: 'contact',
          operation: 'upsert',
          email: '={{ $json.contactEmail }}',
          additionalFields: {
            firstname: '={{ $json.contactFirstName }}',
            lastname: '={{ $json.contactLastName }}',
            company: '={{ $json.companyName }}',
            jobtitle: '={{ $json.contactRole }}'
          }
        },
        credentials: {
          hubspotApi: newCredential('HubSpot API'),
          hubspotOAuth2Api: newCredential('HubSpot OAuth2')
        },
        position: [2340, 400]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Email Generation Agent',
        parameters: {
          text: `Create a personalized lead generation email for:

Recipient: {{ $('Select Customers to Contact').item.json.contactFirstName }} {{ $('Select Customers to Contact').item.json.contactLastName }}
Role: {{ $('Select Customers to Contact').item.json.contactRole }}
Company: {{ $('Select Customers to Contact').item.json.companyName }}

Product Offering:
{{ $('Approve Offering').item.json.offeringReview }}

Why they're a good fit:
{{ $('Parse Customer List').item.json.fitReason }}

Pain points to address:
{{ $('Parse Customer List').item.json.painPoints }}`,
          options: {
            systemMessage: `You are an expert B2B sales copywriter specializing in cold outreach emails that get responses.

Create a compelling, personalized lead generation email following these best practices:

1. SUBJECT LINE:
   - Keep it under 50 characters
   - Make it specific and relevant to their role/company
   - Avoid spam triggers
   - Create curiosity or highlight value

2. EMAIL BODY:
   - Start with a personalized observation about their company/role
   - Quickly identify a specific pain point they likely face
   - Present the solution (product offering) as it relates to THEIR needs
   - Include one concrete benefit or proof point
   - End with a soft, low-friction call-to-action
   - Keep it under 150 words

3. TONE:
   - Professional but conversational
   - Helpful, not salesy
   - Confident but not pushy
   - Show you've done your research

4. FORMAT:
   Return the email in this structure:
   
   SUBJECT: [subject line]
   
   [Email body]
   
   Best regards,
   [Sender name - leave as placeholder]
   
Avoid:
- Generic templates
- Multiple asks
- Attachments or links in first email
- Overly formal language
- Talking too much about yourself/company`
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'GPT-4 Copywriting Model',
              parameters: {
                model: 'gpt-4o',
                options: {
                  temperature: 0.7,
                  maxTokens: 1000
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          })
        },
        position: [2640, 400]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format Final Output',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'contact',
                name: 'contactName',
                value: '={{ $(\'Select Customers to Contact\').item.json.contactFirstName }} {{ $(\'Select Customers to Contact\').item.json.contactLastName }}',
                type: 'string'
              },
              {
                id: 'email',
                name: 'contactEmail',
                value: '={{ $(\'Select Customers to Contact\').item.json.contactEmail }}',
                type: 'string'
              },
              {
                id: 'company',
                name: 'companyName',
                value: '={{ $(\'Select Customers to Contact\').item.json.companyName }}',
                type: 'string'
              },
              {
                id: 'hubspot',
                name: 'hubspotContactId',
                value: '={{ $(\'Create Contact in HubSpot\').item.json.vid }}',
                type: 'number'
              },
              {
                id: 'generatedEmail',
                name: 'emailDraft',
                value: '={{ $json.output }}',
                type: 'string'
              },
              {
                id: 'instructions',
                name: 'nextSteps',
                value: 'Review the email draft above, make any necessary edits, and send manually from your email client. The contact has been added to HubSpot for tracking.',
                type: 'string'
              }
            ]
          }
        },
        position: [2940, 400]
      }
    }))
  )
  .settings({
    timezone: 'America/New_York',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });