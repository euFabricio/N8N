return workflow('lead-gen-hubspot', 'Lead Generation with HubSpot Integration')
  .add(
    trigger({
      type: '@n8n/n8n-nodes-langchain.chatTrigger',
      version: 1.4,
      config: {
        name: 'Chat Interface',
        parameters: {
          mode: 'hostedChat',
          public: true,
          initialMessages: 'Welcome to the Lead Generation Assistant! 👋\n\nI\'m here to help you create compelling product offerings and find the right customers in HubSpot.\n\nPlease share details about your new product or service offering. You can also upload files with additional information.',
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
1. REFINE OFFERING: Ask challenging questions to understand and improve the product/service offering:
   - What problem does it solve?
   - Who is the ideal customer?
   - What makes it unique?
   - What is the value proposition?
   - What are the key features and benefits?

2. SEARCH HUBSPOT: Once you have a clear understanding, use the search_hubspot_contacts tool to find relevant leads based on:
   - Industry/company characteristics
   - Job titles
   - Company size
   - Any other relevant criteria from the offering

3. REQUEST APPROVAL: Present the found contacts to the user and ask for approval to proceed.

4. CREATE CONTACT & EMAIL: After approval, use the create_hubspot_contact tool to create/update the contact, then generate a personalized lead generation email that:
   - References the specific contact's company and role
   - Highlights relevant benefits for their situation
   - Includes a clear call-to-action
   - Is professional yet engaging

5. PRESENT FOR REVIEW: Show the email to the user for manual review and correction before they send it themselves.

Be conversational, ask one or two questions at a time, and guide the user through this process naturally.`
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
                  name: 'Search HubSpot Contacts',
                  parameters: {
                    description: 'Search for contacts in HubSpot based on criteria like company name, job title, industry, or other properties. Returns a list of matching contacts with their details. Input should be a JSON object with search criteria.',
                    source: 'database',
                    workflowId: placeholder('ID of workflow that searches HubSpot contacts'),
                    workflowInputs: `{
  "searchCriteria": "{{ $json.searchCriteria }}",
  "propertyName": "{{ $json.propertyName }}",
  "propertyValue": "{{ $json.propertyValue }}"
}`
                  }
                }
              }),
              node({
                type: '@n8n/n8n-nodes-langchain.toolWorkflow',
                version: 2.2,
                config: {
                  name: 'Create HubSpot Contact',
                  parameters: {
                    description: 'Create or update a contact in HubSpot. Input should be a JSON object with contact details including email (required), firstname, lastname, company, jobtitle, and any other relevant properties.',
                    source: 'database',
                    workflowId: placeholder('ID of workflow that creates/updates HubSpot contacts'),
                    workflowInputs: `{
  "email": "{{ $json.email }}",
  "firstname": "{{ $json.firstname }}",
  "lastname": "{{ $json.lastname }}",
  "company": "{{ $json.company }}",
  "jobtitle": "{{ $json.jobtitle }}"
}`
                  }
                }
              })
            ]
          },
          position: [540, 300]
        }
      })
    )
  )
  .add(
    sticky(
      `## Lead Generation Workflow

**Setup Required:**

1. **Configure OpenAI Credentials**: Add your OpenAI API key in the credentials

2. **Create HubSpot Search Workflow**: Create a separate workflow that:
   - Accepts search criteria as input
   - Uses HubSpot node to search contacts
   - Returns matching contact details
   - Copy its workflow ID to the "Search HubSpot Contacts" tool

3. **Create HubSpot Contact Workflow**: Create a separate workflow that:
   - Accepts contact details as input
   - Uses HubSpot node to upsert contact
   - Returns the created/updated contact
   - Copy its workflow ID to the "Create HubSpot Contact" tool

**How It Works:**
- Users interact via public chat interface
- Can upload files with product information
- AI guides them through offering refinement
- Searches HubSpot for relevant leads
- Generates personalized emails for review`,
      {
        color: 5,
        position: [80, -100],
        width: 400,
        height: 520
      }
    )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });