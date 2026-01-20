return workflow('b2b-lead-gen', 'B2B LinkedIn Lead Generation')
  .add(
    trigger({
      type: 'n8n-nodes-base.formTrigger',
      version: 2.5,
      config: {
        name: 'LinkedIn Profile Form',
        parameters: {
          formTitle: 'B2B Lead Generation - LinkedIn Profile Analyzer',
          formDescription: 'Enter a LinkedIn profile URL to analyze and score the lead for Social Media Marketing / Digital Marketing services.',
          formFields: {
            values: [
              {
                fieldLabel: 'LinkedIn Profile URL',
                fieldType: 'text',
                requiredField: true,
                fieldOptions: {
                  placeholder: 'https://www.linkedin.com/in/username'
                }
              }
            ]
          },
          options: {
            respondWithOptions: {
              values: {
                respondWith: 'text',
                formSubmittedText: 'Thank you! Your lead is being analyzed...'
              }
            }
          }
        },
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Scrape LinkedIn Profile',
        parameters: {
          authentication: 'genericCredentialType',
          method: 'POST',
          url: placeholder('Your Apify/PhantomBuster API endpoint'),
          sendHeaders: true,
          headerParameters: {
            parameters: [
              {
                name: 'Content-Type',
                value: 'application/json'
              }
            ]
          },
          sendBody: true,
          contentType: 'json',
          specifyBody: 'json',
          jsonBody: {
            profileUrl: '={{ $json."LinkedIn Profile URL" }}'
          },
          options: {
            timeout: 60000
          }
        },
        credentials: {
          httpHeaderAuth: newCredential('Apify/PhantomBuster API Key')
        },
        position: [540, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'LinkedIn Lead Analyzer',
        parameters: {
          text: `You are a B2B lead qualification expert specializing in Social Media Marketing and Digital Marketing services.

Analyze the following LinkedIn profile data and extract structured information:

{{ $json }}

Your task:
1. Extract all available information into the specified fields
2. Score the lead from 1-100 based on:
   - Relevance to Social Media Marketing / Digital Marketing services (30 points)
   - Decision-making power and seniority (25 points)
   - Company size and budget potential (20 points)
   - LinkedIn activity and engagement (15 points)
   - Fit for paid ads or social media management (10 points)

3. Categorize the lead:
   - 90-100 → HIGH Value Lead
   - 60-89 → MEDIUM Value Lead
   - 0-59 → LOW Value Lead

IMPORTANT RULES:
- Do NOT hallucinate or make up information
- If data is not available, leave fields empty (empty string "" or empty array [])
- Keep all text concise and business-focused
- Provide a 1-2 sentence reason for the score
- Focus on business value and decision-making indicators`,
          hasOutputParser: true,
          options: {
            systemMessage: 'You are a precise data extraction and lead scoring assistant. Only extract information that is explicitly present in the data. Never fabricate or assume missing information.'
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
                  temperature: 0.3,
                  maxTokens: 2000
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI Account')
              }
            }
          }),
          outputParser: node({
            type: '@n8n/n8n-nodes-langchain.outputParserStructured',
            version: 1.3,
            config: {
              name: 'Lead Data Structure',
              parameters: {
                jsonSchemaExample: {
                  full_name: '',
                  headline: '',
                  location: '',
                  profile_url: '',
                  about: '',
                  current_company: '',
                  current_position: '',
                  previous_positions: [],
                  skills: [],
                  industry: '',
                  experience_level: '',
                  email: '',
                  phone: '',
                  website: '',
                  social_links: [],
                  lead_score: 0,
                  lead_category: '',
                  reason: ''
                },
                autoFix: true
              }
            }
          })
        },
        position: [840, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });