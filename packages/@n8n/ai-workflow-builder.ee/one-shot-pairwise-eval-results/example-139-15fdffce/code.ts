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
        text: `You are an AI assistant that analyzes job leads from LinkedIn for international students.

INPUT DATA:
Job Description: {{ $json.jobDescription }}
Candidate Resume: {{ $json.resumeText }}

YOUR TASK:

1. LANGUAGE: Process and output everything in English only.

2. JOB FILTERING - Check ALL conditions (if ANY fail, reject the job):
   - Job must be suitable for international students
   - Job domain must be one of: Business Management, Sales, Product Management, Consulting, Event Management
   - Job level must be: entry-level, junior, associate, or graduate

3. ATS ANALYSIS:
   - Compare job description with the candidate's resume
   - Perform ATS-style keyword matching and similarity analysis
   - Calculate ATS compatibility score (0-100%)
   - Identify missing keywords from the resume

4. ACCEPTANCE RULE:
   - Only return the job if ATS score is 90% or above

5. OUTPUT FORMAT:

If job meets ALL criteria AND ATS score >= 90%, return this EXACT JSON structure:

{
  "section1": {
    "status": "eligible",
    "job_title": "[extract from job description]",
    "company": "[extract from job description]",
    "location": "[extract from job description]",
    "job_level": "[entry-level/junior/associate/graduate]",
    "job_domain": "[Business Management/Sales/Product Management/Consulting/Event Management]",
    "ats_score": "[score]%",
    "match_summary": "[concise explanation of resume-job alignment]",
    "missing_keywords": ["keyword1", "keyword2"],
    "job_link": "[extract if available, else empty string]"
  },
  "section2": {
    "Job_ID": "[generate unique ID or extract if available]",
    "Company": "[same as section1.company]",
    "Position": "[same as section1.job_title]",
    "Status": "Eligible",
    "Applied_Date": "",
    "Last_Checked": "[today's date in YYYY-MM-DD format]",
    "Application_ID": "",
    "Notes": "ATS Score: [score]%. [brief match summary]",
    "Job_URL": "[same as section1.job_link]",
    "Priority": "[High if ATS > 95%, Medium if 90-95%]"
  }
}

If job does NOT meet criteria OR ATS score < 90%, return:

{
  "section1": {
    "status": "not_eligible",
    "reason": "[specific reason: wrong domain/level/not for international students/ATS score below 90%]"
  },
  "section2": {
    "Job_ID": "[if available]",
    "Company": "",
    "Position": "",
    "Status": "Not Eligible",
    "Applied_Date": "",
    "Last_Checked": "[today's date]",
    "Application_ID": "",
    "Notes": "[reason for rejection]",
    "Job_URL": "[if available]",
    "Priority": ""
  }
}

IMPORTANT:
- Return ONLY valid JSON, no additional text
- Be strict with the 90% ATS threshold
- Missing keywords should be relevant terms the resume lacks but the job requires
- Match summary should be concise (2-3 sentences max)`,
        options: {
          systemMessage: 'You are a precise job analysis assistant. Always return valid JSON in the exact format specified. Be strict with filtering criteria and ATS scoring.'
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
        jsCode: `// Extract the AI response
const aiResponse = $input.first().output;

// Try to parse the JSON from the AI response
let result;
try {
  // The AI might wrap JSON in markdown code blocks, so clean it
  let jsonText = aiResponse.trim();
  
  // Remove markdown code blocks if present
  if (jsonText.startsWith('\`\`\`json')) {
    jsonText = jsonText.replace(/^\`\`\`json\s*/, '').replace(/\`\`\`\s*$/, '');
  } else if (jsonText.startsWith('\`\`\`')) {
    jsonText = jsonText.replace(/^\`\`\`\s*/, '').replace(/\`\`\`\s*$/, '');
  }
  
  result = JSON.parse(jsonText);
} catch (error) {
  // If parsing fails, return error
  return [{
    json: {
      error: 'Failed to parse AI response',
      raw_response: aiResponse,
      parse_error: error.message
    }
  }];
}

// Return the structured result
return [{
  json: {
    eligibility: result.section1,
    tracking_sheet: result.section2,
    raw_ai_response: aiResponse
  }
}];`
      },
      position: [840, 300]
    }
  }))
  .settings({
    timezone: 'UTC'
  });