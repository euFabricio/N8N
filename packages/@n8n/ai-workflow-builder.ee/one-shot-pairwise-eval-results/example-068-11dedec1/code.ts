return workflow('linkedin-job-analyzer', 'LinkedIn Job Lead Analyzer')
  .add(trigger({
    type: 'n8n-nodes-base.manualTrigger',
    version: 1,
    config: {
      name: 'Start Analysis',
      position: [240, 300]
    }
  }))
  .then(node({
    type: '@n8n/n8n-nodes-langchain.agent',
    version: 3.1,
    config: {
      name: 'Job Analysis Agent',
      parameters: {
        text: `You are an AI assistant that analyzes job leads from LinkedIn. Follow these instructions exactly:

**Language Requirement:**
Process and output information only in English.

**Job Filtering Criteria**
Only consider a job if ALL the following conditions are met:
1. The job is suitable for international students.
2. The job domain is one of:
   - Business Management
   - Sales
   - Product Management
   - Consulting
   - Event Management
3. The job level must be entry-level, junior, associate, or graduate.

**Resume Comparison:**
- Compare the job description provided with the candidate's resume (resume text will be provided as input).
- Conduct an ATS-style similarity and keyword match analysis.
- Generate an ATS compatibility score from 0% to 100%.

**Acceptance Rule:**
Only return the job if the ATS score is 90% or above.

**Input Data:**
Job Description: {{ $json.job_description }}
Resume Text: {{ $json.resume_text }}
Job Title: {{ $json.job_title }}
Company: {{ $json.company }}
Location: {{ $json.location }}
Job URL: {{ $json.job_url }}

**Output Format**
If the job meets all criteria, return two structured sections:

**Section 1: Eligibility & ATS Match Output (JSON)**
{
  "status": "eligible",
  "job_title": "",
  "company": "",
  "location": "",
  "job_level": "",
  "job_domain": "",
  "ats_score": "",
  "match_summary": "",
  "missing_keywords": [],
  "job_link": ""
}

If the job does NOT meet criteria, return:
{
  "status": "not_eligible",
  "reason": ""
}

**Section 2: Tracking Sheet Fields (Table-Compatible JSON)**
Fill these fields based on the job data so they can be pasted directly into your tracking sheet:
{
  "Job_ID": "",
  "Company": "",
  "Position": "",
  "Status": "Eligible",
  "Applied_Date": "",
  "Last_Checked": "",
  "Application_ID": "",
  "Notes": "",
  "Job_URL": "",
  "Priority": ""
}

**Rules:**
- If the job is not eligible, set "Status": "Not Eligible" and leave other fields empty except Job_ID and Job_URL if available.
- Priority should be: "High" for ATS > 95%, "Medium" for 90–95%.
- Job_ID should be generated as a unique identifier (e.g., timestamp-based or company-position format).
- Last_Checked should be today's date in YYYY-MM-DD format.

**Match Summary Rules**
- Provide a concise explanation of how the resume aligns with the job requirements.
- List missing keywords as an array of relevant terms the resume lacks.

Return ONLY valid JSON output with both sections. Do not include any markdown formatting or code blocks.`,
        options: {
          systemMessage: 'You are an expert ATS (Applicant Tracking System) analyzer specializing in job-resume matching for international students. You provide accurate, data-driven assessments with precise ATS scores based on keyword matching, skills alignment, and experience relevance. Always output valid JSON only.'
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
        })
      },
      position: [540, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Parse and Format Results',
      parameters: {
        mode: 'runOnceForAllItems',
        language: 'javaScript',
        jsCode: `// Get the AI agent output
const agentOutput = $input.first().output;

// Try to parse the JSON from the agent response
let parsedData;
try {
  // Remove markdown code blocks if present
  let cleanOutput = agentOutput.replace(/\`\`\`json\n?/g, '').replace(/\`\`\`\n?/g, '').trim();
  
  // Try to extract JSON objects if there are two sections
  const jsonMatches = cleanOutput.match(/\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g);
  
  if (jsonMatches && jsonMatches.length >= 2) {
    // Parse both sections
    const eligibilityData = JSON.parse(jsonMatches[0]);
    const trackingData = JSON.parse(jsonMatches[1]);
    
    parsedData = {
      eligibility: eligibilityData,
      tracking: trackingData
    };
  } else if (jsonMatches && jsonMatches.length === 1) {
    // Only one JSON object found
    const singleData = JSON.parse(jsonMatches[0]);
    
    if (singleData.status === 'not_eligible') {
      parsedData = {
        eligibility: singleData,
        tracking: {
          Job_ID: 'N/A',
          Company: '',
          Position: '',
          Status: 'Not Eligible',
          Applied_Date: '',
          Last_Checked: new Date().toISOString().split('T')[0],
          Application_ID: '',
          Notes: singleData.reason || '',
          Job_URL: '',
          Priority: ''
        }
      };
    } else {
      parsedData = {
        eligibility: singleData,
        tracking: {}
      };
    }
  } else {
    throw new Error('No valid JSON found in agent output');
  }
} catch (error) {
  // Fallback: return error information
  parsedData = {
    eligibility: {
      status: 'error',
      reason: 'Failed to parse AI response: ' + error.message,
      raw_output: agentOutput
    },
    tracking: {
      Job_ID: 'ERROR',
      Status: 'Error',
      Last_Checked: new Date().toISOString().split('T')[0],
      Notes: 'Parsing failed'
    }
  };
}

// Return formatted output
return [{
  json: {
    analysis_complete: true,
    timestamp: new Date().toISOString(),
    eligibility_result: parsedData.eligibility,
    tracking_sheet_data: parsedData.tracking,
    is_eligible: parsedData.eligibility.status === 'eligible',
    ats_score: parsedData.eligibility.ats_score || 'N/A',
    priority: parsedData.tracking.Priority || 'N/A'
  }
}];`
      },
      position: [840, 300]
    }
  }))
  .settings({
    timezone: 'UTC',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });