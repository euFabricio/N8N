return workflow('lead-gen-hubspot', 'HubSpot Lead Generation Assistant')
  .add(
    trigger({
      type: '@n8n/n8n-nodes-langchain.chatTrigger',
      version: 1.4,
      config: {
        name: 'Chat Interface',
        parameters: {
          mode: 'hostedChat',
          public: true,
          initialMessages: 'Welcome to the Lead Generation Assistant! 👋\n\nI\'m here to help you create compelling product offerings and find the perfect customers in HubSpot.\n\nPlease share details about your new product or service offering. You can also upload files with additional information.',
          availableInChat: true
        },
        position: [240, 300]
      }
    })
    .then(
      node({
        type: '@n8n/n8n-nodes-langchain.agent',
        version: 3.1,
        config: {
          name: 'Sales Expert Agent',
          parameters: {
            text: '={{ $json.chatInput }}',
            options: {
              systemMessage: `You are an expert sales consultant helping users refine product offerings and generate leads.

Your workflow:
1. REFINE THE OFFERING: Ask challenging questions to understand and improve the product/service offering:
   - What problem does it solve?
   - Who is the ideal customer?
   - What makes it unique?
   - What are the key benefits and features?
   - What is the pricing model?
   - What industries or company sizes are best suited?

2. SEARCH HUBSPOT: Once you have a clear understanding, use the HubSpot Search tool to find relevant contacts based on:
   - Industry alignment
   - Company size
   - Job titles
   - Previous interactions
   - Any other relevant criteria from the offering

3. REQUEST APPROVAL: Present the found contacts to the user and ask for approval to proceed with creating a customer record.

4. CREATE CONTACT & GENERATE EMAIL: Upon approval:
   - Use the HubSpot Create Contact tool to create/update the contact record
   - Generate a personalized, compelling lead generation email based on:
     * The refined product offering
     * The contact's profile and needs
     * Best practices for cold outreach
   - Present the email to the user for review and manual sending

Be conversational, professional, and thorough. Challenge assumptions to ensure the offering is well-structured. Always explain your reasoning.`,
              maxIterations: 10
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
            }),
            tools: [
              node({
                type: '@n8n/n8n-nodes-langchain.toolWorkflow',
                version: 2.2,
                config: {
                  name: 'HubSpot Search Contacts',
                  parameters: {
                    description: 'Search for contacts in HubSpot CRM based on criteria like industry, company, job title, or other properties. Returns matching contact details including name, email, company, and relevant properties. Use this to find potential leads that match the product offering.',
                    source: 'parameter',
                    workflowInputs: `{
  "searchCriteria": {
    "type": "string",
    "description": "The search criteria or filters to apply (e.g., industry, job title, company size)"
  }
}`,
                    workflowJson: {
                      nodes: [
                        {
                          parameters: {},
                          name: 'Execute Workflow Trigger',
                          type: 'n8n-nodes-base.executeWorkflowTrigger',
                          typeVersion: 1,
                          position: [240, 300]
                        },
                        {
                          parameters: {
                            resource: 'contact',
                            operation: 'search',
                            returnAll: true,
                            limit: 10,
                            filterGroupsUi: {
                              filterGroupsValues: [
                                {
                                  filtersUi: {
                                    filterValues: [
                                      {
                                        propertyName: '={{ $json.searchCriteria.includes("job") ? "jobtitle" : "company" }}',
                                        operator: 'CONTAINS_TOKEN',
                                        value: '={{ $json.searchCriteria }}'
                                      }
                                    ]
                                  }
                                }
                              ]
                            },
                            additionalFields: {
                              properties: ['firstname', 'lastname', 'email', 'company', 'jobtitle', 'industry', 'phone']
                            }
                          },
                          name: 'Search HubSpot Contacts',
                          type: 'n8n-nodes-base.hubspot',
                          typeVersion: 2.2,
                          position: [540, 300],
                          credentials: {
                            hubspotOAuth2Api: {
                              id: placeholder('HubSpot OAuth2 credential ID'),
                              name: placeholder('HubSpot OAuth2 credential name')
                            }
                          }
                        }
                      ],
                      connections: {
                        'Execute Workflow Trigger': {
                          main: [[{ node: 'Search HubSpot Contacts', type: 'main', index: 0 }]]
                        }
                      }
                    }
                  }
                }
              }),
              node({
                type: '@n8n/n8n-nodes-langchain.toolWorkflow',
                version: 2.2,
                config: {
                  name: 'HubSpot Create/Update Contact',
                  parameters: {
                    description: 'Create a new contact or update an existing contact in HubSpot CRM. Provide contact details like email (required), first name, last name, company, job title, phone, and any custom notes about the lead generation context.',
                    source: 'parameter',
                    workflowInputs: `{
  "email": {
    "type": "string",
    "description": "Contact email address (required)"
  },
  "firstName": {
    "type": "string",
    "description": "Contact first name"
  },
  "lastName": {
    "type": "string",
    "description": "Contact last name"
  },
  "company": {
    "type": "string",
    "description": "Company name"
  },
  "jobTitle": {
    "type": "string",
    "description": "Job title"
  },
  "phone": {
    "type": "string",
    "description": "Phone number"
  },
  "notes": {
    "type": "string",
    "description": "Notes about the lead and offering context"
  }
}`,
                    workflowJson: {
                      nodes: [
                        {
                          parameters: {},
                          name: 'Execute Workflow Trigger',
                          type: 'n8n-nodes-base.executeWorkflowTrigger',
                          typeVersion: 1,
                          position: [240, 300]
                        },
                        {
                          parameters: {
                            resource: 'contact',
                            operation: 'upsert',
                            email: '={{ $json.email }}',
                            additionalFields: {
                              firstname: '={{ $json.firstName }}',
                              lastname: '={{ $json.lastName }}',
                              company: '={{ $json.company }}',
                              jobtitle: '={{ $json.jobTitle }}',
                              phone: '={{ $json.phone }}',
                              hs_lead_status: 'NEW',
                              notes: '={{ $json.notes }}'
                            }
                          },
                          name: 'Create/Update Contact',
                          type: 'n8n-nodes-base.hubspot',
                          typeVersion: 2.2,
                          position: [540, 300],
                          credentials: {
                            hubspotOAuth2Api: {
                              id: placeholder('HubSpot OAuth2 credential ID'),
                              name: placeholder('HubSpot OAuth2 credential name')
                            }
                          }
                        }
                      ],
                      connections: {
                        'Execute Workflow Trigger': {
                          main: [[{ node: 'Create/Update Contact', type: 'main', index: 0 }]]
                        }
                      }
                    }
                  }
                }
              })
            ]
          },
          position: [540, 300]
        }
      })
    )
  );