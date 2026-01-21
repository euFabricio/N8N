return workflow('linkedin-job-analyzer', 'LinkedIn Job Analyzer for International Students')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Analysis',
        position: [240, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Prepare Input Data',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'linkedin_url',
                name: 'linkedin_job_url',
                value: placeholder('LinkedIn job posting URL'),
                type: 'string'
              },
              {
                id: 'resume_text',
                name: 'resume_text',
                value: placeholder('Candidate resume text'),
                type: 'string'
              },
              {
                id: 'phantombuster_agent_id',
                name: 'agent_id',
                value: placeholder('Phantombuster Agent ID for LinkedIn scraping'),
                type: 'string'
              }
            ]
          }
        },
        position: [540, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.phantombuster',
      version: 1,
      config: {
        name: 'Scrape LinkedIn Job',
        parameters: {
          resource: 'agent',
          operation: 'launch',
          agentId: '={{ $json.agent_id }}',
          resolveData: true,
          jsonParameters: false,
          additionalFields: {
            argument: {
              sessionCookie: placeholder('LinkedIn session cookie'),
              spreadsheetUrl: '={{ $json.linkedin_job_url }}'
            }
          }
        },
        credentials: {
          phantombusterApi: newCredential('Phantombuster API')
        },
        position: [840, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.phantombuster',
      version: 1,
      config: {
        name: 'Get Job Data Output',
        parameters: {
          resource: 'agent',
          operation: 'getOutput',
          agentId: '={{ $json.agent_id }}',
          resolveData: true,
          additionalFields: {}
        },
        credentials: {
          phantombusterApi: newCredential('Phantombuster API')
        },
        position: [1140, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Combine Job & Resume Data',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'job_description',
                name: 'job_description',
                value: '={{ $json }}',
                type: 'string'
              },
              {
                id: 'resume',
                name: 'resume_text',
                value: '={{ $("Prepare Input Data").item.json.resume_text }}',
                type: 'string'
              },
              {
                id: 'job_url',
                name: 'job_url',
                value: '={{ $("Prepare Input Data").item.json.linkedin_job_url }}',
                type: 'string'
              }
            ]
          }
        },
        position: [1440, 400]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'AI Job Analyzer',
        parameters: {
          text: `You are an expert ATS (Applicant Tracking System) analyzer for international students seeking jobs in the United States.

You will receive:
1. A LinkedIn job description (scraped data)
2. A candidate's resume text

Your task is to:
1. Analyze if the job meets ALL these criteria:
   - Suitable for international students (check visa sponsorship, work authorization requirements)
   - Job domain is one of: Business Management, Sales, Product Management, Consulting, or Event Management
   - Job level is: entry-level, junior, associate, or graduate

2. Perform ATS analysis:
   - Compare job description keywords with resume
   - Calculate ATS compatibility score (0-100%)
   - Identify missing keywords from resume
   - Only accept jobs with ATS score ≥ 90%

3. Output ONLY in English, using the structured JSON format defined by the output parser.

Input Data:
Job Description: {{ $json.job_description }}
Resume: {{ $json.resume_text }}
Job URL: {{ $json.job_url }}`,
          hasOutputParser: true,
          options: {
            systemMessage: 'You are a precise ATS analyzer. Always respond in English with accurate scoring and keyword analysis. Be strict with the 90% ATS threshold.'
          }
        },
        subnodes: {
          model: languageModel({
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
                openAiApi: newCredential('OpenAI API')
              }
            }
          }),
          outputParser: outputParser({
            type: '@n8n/n8n-nodes-langchain.outputParserStructured',
            version: 1.3,
            config: {
              name: 'Structured JSON Output',
              parameters: {
                jsonSchemaExample: {
                  status: 'eligible',
                  job_title: 'Associate Product Manager',
                  company: 'Tech Corp',
                  location: 'San Francisco, CA',
                  job_level: 'associate',
                  job_domain: 'Product Management',
                  ats_score: 92,
                  match_summary: 'Strong alignment with product management experience and technical skills. Resume demonstrates relevant project management and stakeholder communication abilities.',
                  missing_keywords: ['Agile', 'JIRA', 'roadmap planning'],
                  job_link: 'https://linkedin.com/jobs/...',
                  tracking_data: {
                    Job_ID: 'JOB-2024-001',
                    Company: 'Tech Corp',
                    Position: 'Associate Product Manager',
                    Status: 'Eligible',
                    Applied_Date: '',
                    Last_Checked: '2024-01-15',
                    Application_ID: '',
                    Notes: 'High ATS match - priority application',
                    Job_URL: 'https://linkedin.com/jobs/...',
                    Priority: 'Medium'
                  }
                },
                autoFix: true
              }
            }
          })
        },
        position: [1740, 400]
      }
    })
  )
  .then(
    ifBranch(
      [
        // True branch: Job is eligible
        node({
          type: 'n8n-nodes-base.set',
          version: 3.4,
          config: {
            name: 'Format Eligible Job',
            parameters: {
              mode: 'manual',
              assignments: {
                assignments: [
                  {
                    id: 'status',
                    name: 'status',
                    value: '={{ $json.output.status }}',
                    type: 'string'
                  },
                  {
                    id: 'job_title',
                    name: 'job_title',
                    value: '={{ $json.output.job_title }}',
                    type: 'string'
                  },
                  {
                    id: 'company',
                    name: 'company',
                    value: '={{ $json.output.company }}',
                    type: 'string'
                  },
                  {
                    id: 'ats_score',
                    name: 'ats_score',
                    value: '={{ $json.output.ats_score }}',
                    type: 'number'
                  },
                  {
                    id: 'missing_keywords',
                    name: 'missing_keywords',
                    value: '={{ $json.output.missing_keywords }}',
                    type: 'array'
                  },
                  {
                    id: 'match_summary',
                    name: 'match_summary',
                    value: '={{ $json.output.match_summary }}',
                    type: 'string'
                  },
                  {
                    id: 'tracking_data',
                    name: 'tracking_data',
                    value: '={{ $json.output.tracking_data }}',
                    type: 'object'
                  },
                  {
                    id: 'priority',
                    name: 'priority',
                    value: '={{ $json.output.tracking_data.Priority }}',
                    type: 'string'
                  }
                ]
              }
            },
            position: [2340, 300]
          }
        }),
        // False branch: Job is not eligible
        node({
          type: 'n8n-nodes-base.set',
          version: 3.4,
          config: {
            name: 'Format Rejected Job',
            parameters: {
              mode: 'manual',
              assignments: {
                assignments: [
                  {
                    id: 'status',
                    name: 'status',
                    value: '={{ $json.output.status }}',
                    type: 'string'
                  },
                  {
                    id: 'reason',
                    name: 'rejection_reason',
                    value: '={{ $json.output.reason }}',
                    type: 'string'
                  },
                  {
                    id: 'tracking_data',
                    name: 'tracking_data',
                    value: '={{ $json.output.tracking_data }}',
                    type: 'object'
                  }
                ]
              }
            },
            position: [2340, 500]
          }
        })
      ],
      {
        name: 'Check Eligibility',
        parameters: {
          conditions: {
            options: {
              caseSensitive: true,
              leftValue: '',
              typeValidation: 'strict'
            },
            conditions: [
              {
                id: 'eligible_check',
                leftValue: '={{ $json.output.status }}',
                rightValue: 'eligible',
                operator: {
                  type: 'string',
                  operation: 'equals'
                }
              }
            ]
          }
        },
        position: [2040, 400]
      }
    )
  )
  .add(
    sticky(
      '## LinkedIn Job Analyzer Workflow\n\n**Purpose**: Analyze LinkedIn jobs for international students\n\n**Key Features**:\n- Scrapes LinkedIn job postings via Phantombuster\n- AI-powered ATS analysis (90%+ threshold)\n- Filters by domain & job level\n- Structured JSON output for tracking\n\n**Domains**: Business Management, Sales, Product Management, Consulting, Event Management\n**Levels**: Entry-level, Junior, Associate, Graduate',
      {
        color: 5,
        position: [240, 80],
        width: 400,
        height: 240
      }
    )
  )
  .add(
    sticky(
      '## AI Agent Output Structure\n\n**Eligible Jobs**:\n- status, job_title, company, location\n- job_level, job_domain, ats_score\n- match_summary, missing_keywords[]\n- tracking_data object\n\n**Rejected Jobs**:\n- status: "not_eligible"\n- reason\n- tracking_data (minimal)\n\n**Priority Levels**:\n- High: ATS > 95%\n- Medium: ATS 90-95%',
      {
        color: 4,
        position: [1740, 80],
        width: 380,
        height: 240
      }
    )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });