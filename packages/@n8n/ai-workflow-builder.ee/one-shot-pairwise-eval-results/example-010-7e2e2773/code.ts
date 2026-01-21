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
      type: 'n8n-nodes-base.phantombuster',
      version: 1,
      config: {
        name: 'Scrape LinkedIn Job',
        parameters: {
          resource: 'agent',
          operation: 'launch',
          agentId: placeholder('Enter your Phantombuster Agent ID for LinkedIn scraping'),
          resolveData: true,
          jsonParameters: false,
          additionalFields: {}
        },
        credentials: {
          phantombusterApi: newCredential('Phantombuster API')
        },
        position: [540, 400],
        notes: 'Launches Phantombuster agent to scrape LinkedIn job page and extract job information'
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
          agentId: placeholder('Enter your Phantombuster Agent ID for LinkedIn scraping'),
          resolveData: true,
          additionalFields: {}
        },
        credentials: {
          phantombusterApi: newCredential('Phantombuster API')
        },
        position: [840, 400],
        notes: 'Retrieves the scraped job data from Phantombuster'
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
1. LinkedIn Job Description: {{ $json.jobDescription || 'No job description provided' }}
2. Candidate Resume: {{ $json.resumeText || placeholder('Paste candidate resume text here') }}

Your task is to analyze if this job is suitable for international students and perform an ATS compatibility analysis.

**Job Filtering Criteria (ALL must be met):**
- Job is suitable for international students (check for visa sponsorship mentions, OPT/CPT friendly, or no citizenship requirements)
- Job domain is one of: Business Management, Sales, Product Management, Consulting, or Event Management
- Job level is: entry-level, junior, associate, or graduate

**ATS Analysis:**
- Compare job description keywords with resume keywords
- Calculate ATS compatibility score (0-100%)
- Only accept jobs with ATS score ≥ 90%
- Identify missing keywords from resume

**Output Requirements:**
- Respond ONLY in English
- Return structured JSON output as defined by the output parser
- For eligible jobs: include all tracking data and analysis
- For non-eligible jobs: provide clear reason

**Priority Levels:**
- High: ATS score > 95%
- Medium: ATS score 90-95%`,
          hasOutputParser: true,
          options: {
            systemMessage: 'You are a professional ATS analyzer specializing in international student job placement. Always respond in English with accurate, data-driven analysis.'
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
                  match_summary: 'Strong alignment with product management experience and technical skills. Resume demonstrates relevant coursework and internship experience.',
                  missing_keywords: ['agile methodology', 'user research', 'roadmap planning'],
                  job_link: 'https://linkedin.com/jobs/view/123456',
                  tracking_data: {
                    Job_ID: 'JOB-2024-001',
                    Company: 'Tech Corp',
                    Position: 'Associate Product Manager',
                    Status: 'Eligible',
                    Applied_Date: '',
                    Last_Checked: '2024-01-15',
                    Application_ID: '',
                    Notes: 'High priority - excellent ATS match',
                    Job_URL: 'https://linkedin.com/jobs/view/123456',
                    Priority: 'Medium'
                  }
                },
                autoFix: true
              }
            }
          })
        },
        position: [1140, 400],
        notes: 'AI Agent analyzes job suitability for international students and performs ATS compatibility scoring'
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Extract Analysis Results',
        parameters: {
          mode: 'manual',
          duplicateItem: false,
          assignments: {
            assignments: [
              {
                id: 'status',
                name: 'status',
                type: 'string',
                value: '={{ $json.output.status }}'
              },
              {
                id: 'job_title',
                name: 'job_title',
                type: 'string',
                value: '={{ $json.output.job_title || "N/A" }}'
              },
              {
                id: 'company',
                name: 'company',
                type: 'string',
                value: '={{ $json.output.company || "N/A" }}'
              },
              {
                id: 'ats_score',
                name: 'ats_score',
                type: 'number',
                value: '={{ $json.output.ats_score || 0 }}'
              },
              {
                id: 'missing_keywords',
                name: 'missing_keywords',
                type: 'array',
                value: '={{ $json.output.missing_keywords || [] }}'
              },
              {
                id: 'match_summary',
                name: 'match_summary',
                type: 'string',
                value: '={{ $json.output.match_summary || "" }}'
              },
              {
                id: 'tracking_data',
                name: 'tracking_data',
                type: 'object',
                value: '={{ $json.output.tracking_data || {} }}'
              },
              {
                id: 'reason',
                name: 'reason',
                type: 'string',
                value: '={{ $json.output.reason || "" }}'
              }
            ]
          }
        },
        position: [1440, 400],
        notes: 'Extracts and structures the AI analysis results for downstream processing. Reference fields like $json.status, $json.missing_keywords, $json.tracking_data in subsequent nodes.'
      }
    })
  )
  .add(
    sticky(
      '## LinkedIn Job Analyzer for International Students\n\n**Workflow Overview:**\n1. Scrape LinkedIn job pages using Phantombuster\n2. AI Agent analyzes job suitability and ATS compatibility\n3. Structured output with tracking data\n\n**Key Features:**\n- Filters jobs for international students\n- ATS score calculation (90%+ threshold)\n- Missing keywords identification\n- Priority assignment based on ATS score\n- Comprehensive tracking data',
      {
        color: 5,
        position: [220, 80],
        width: 400,
        height: 240
      }
    )
  )
  .add(
    sticky(
      '## AI Agent Output Structure\n\n**Eligible Jobs:**\n- status, job_title, company, location\n- job_level, job_domain, ats_score\n- match_summary, missing_keywords\n- job_link, tracking_data\n\n**Not Eligible:**\n- status: "not_eligible"\n- reason: explanation\n- tracking_data (minimal)\n\n**Reference in downstream nodes:**\n- $json.output.status\n- $json.output.missing_keywords\n- $json.output.tracking_data',
      {
        color: 4,
        position: [1120, 80],
        width: 340,
        height: 260
      }
    )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });