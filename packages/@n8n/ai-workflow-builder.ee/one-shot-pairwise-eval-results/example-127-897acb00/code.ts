return workflow('linkedin-lead-gen', 'B2B LinkedIn Lead Generation Agent')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Lead Analysis',
        position: [240, 300]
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
                name: 'linkedin_url',
                value: placeholder('LinkedIn profile URL (e.g., https://www.linkedin.com/in/username)'),
                type: 'string'
              },
              {
                id: 'profile_data',
                name: 'profile_data',
                value: placeholder('Optional: Pre-scraped LinkedIn profile data as JSON'),
                type: 'string'
              }
            ]
          }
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
          text: `You are a B2B Lead Generation Agent specialized in analyzing LinkedIn profiles.

Your task is to extract, structure, and qualify leads from LinkedIn profile data.

INPUT DATA:
{{ $json.profile_data || 'LinkedIn URL: ' + $json.linkedin_url }}

EXTRACTION REQUIREMENTS:
1. CONTACT INFORMATION:
   - Full Name
   - Current Job Title
   - Company Name
   - Location (City, Country)
   - LinkedIn Profile URL
   - Email (if available)
   - Phone (if available)

2. PROFESSIONAL DETAILS:
   - Industry/Sector
   - Company Size (estimate if not explicit)
   - Years of Experience (calculate from work history)
   - Current Role Duration
   - Seniority Level (Entry/Mid/Senior/Executive/C-Level)

3. COMPANY INFORMATION:
   - Company Industry
   - Company Description
   - Company Website
   - Company Employee Count Range

4. QUALIFICATION CRITERIA:
   - Decision Making Authority (Yes/No/Likely)
   - Budget Authority (Yes/No/Likely/Unknown)
   - Relevant Industry for B2B (Yes/No)
   - Company Growth Stage (Startup/Growth/Mature/Enterprise)
   - Pain Points (extract from About/Experience sections)

5. ENGAGEMENT SIGNALS:
   - Recent Job Change (within 6 months)
   - Active on LinkedIn (based on activity/posts if available)
   - Shared Connections (if available)
   - Common Groups/Interests

6. LEAD SCORING:
   Assign a score from 0-100 based on:
   - Seniority Level (0-30 points)
   - Company Size (0-20 points)
   - Industry Relevance (0-20 points)
   - Decision Authority (0-15 points)
   - Engagement Signals (0-15 points)

7. LEAD QUALIFICATION:
   - Status: Hot/Warm/Cold/Unqualified
   - Reasoning: Brief explanation of qualification
   - Recommended Next Action
   - Personalization Notes (for outreach)

OUTPUT FORMAT:
Return a structured JSON object with all extracted information organized by the categories above.
If any information is not available, mark it as "Not Available" or "Unknown".
Be thorough and extract as much relevant B2B intelligence as possible.`,
          hasOutputParser: false,
          options: {
            systemMessage: 'You are an expert B2B lead generation specialist with deep knowledge of LinkedIn profiles, sales qualification frameworks (BANT, MEDDIC), and B2B buyer personas. Extract maximum value from every profile.'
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
                  temperature: 0.3,
                  maxTokens: 2000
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
                name: 'Calculate Lead Score',
                parameters: {
                  description: 'Calculates a lead score from 0-100 based on seniority, company size, industry relevance, decision authority, and engagement signals',
                  language: 'javaScript',
                  jsCode: `// Input: query should be a JSON string with scoring factors
// Example: {"seniority": 25, "companySize": 15, "industry": 18, "authority": 12, "engagement": 10}

try {
  const factors = JSON.parse(query);
  
  const score = (
    (factors.seniority || 0) +
    (factors.companySize || 0) +
    (factors.industry || 0) +
    (factors.authority || 0) +
    (factors.engagement || 0)
  );
  
  const capped = Math.min(100, Math.max(0, score));
  
  let qualification = 'Unqualified';
  if (capped >= 75) qualification = 'Hot';
  else if (capped >= 50) qualification = 'Warm';
  else if (capped >= 25) qualification = 'Cold';
  
  return JSON.stringify({
    total_score: capped,
    qualification: qualification,
    breakdown: factors
  });
} catch (e) {
  return JSON.stringify({ error: 'Invalid input format', total_score: 0, qualification: 'Unqualified' });
}`,
                  specifyInputSchema: true,
                  schemaType: 'fromJson',
                  jsonSchemaExample: {
                    seniority: 25,
                    companySize: 15,
                    industry: 18,
                    authority: 12,
                    engagement: 10
                  }
                }
              }
            })
          ]
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Structure Lead Output',
        parameters: {
          mode: 'runOnceForAllItems',
          language: 'javaScript',
          jsCode: `// Extract and structure the AI agent's response
const items = $input.all();
const results = [];

for (const item of items) {
  try {
    // The AI agent output is in item.json.output
    let leadData = item.json.output;
    
    // If it's a string, try to parse it as JSON
    if (typeof leadData === 'string') {
      try {
        leadData = JSON.parse(leadData);
      } catch (e) {
        // If parsing fails, wrap it in an object
        leadData = { raw_output: leadData };
      }
    }
    
    // Structure the final lead record
    const structuredLead = {
      // Metadata
      extracted_at: new Date().toISOString(),
      source: 'LinkedIn',
      
      // Contact Information
      contact: {
        full_name: leadData.contact_information?.full_name || leadData.full_name || 'Not Available',
        job_title: leadData.contact_information?.current_job_title || leadData.job_title || 'Not Available',
        company: leadData.contact_information?.company_name || leadData.company || 'Not Available',
        location: leadData.contact_information?.location || leadData.location || 'Not Available',
        linkedin_url: leadData.contact_information?.linkedin_profile_url || leadData.linkedin_url || 'Not Available',
        email: leadData.contact_information?.email || 'Not Available',
        phone: leadData.contact_information?.phone || 'Not Available'
      },
      
      // Professional Details
      professional: {
        industry: leadData.professional_details?.industry || leadData.industry || 'Not Available',
        company_size: leadData.professional_details?.company_size || 'Not Available',
        years_experience: leadData.professional_details?.years_of_experience || 'Not Available',
        current_role_duration: leadData.professional_details?.current_role_duration || 'Not Available',
        seniority_level: leadData.professional_details?.seniority_level || 'Not Available'
      },
      
      // Company Information
      company: {
        industry: leadData.company_information?.company_industry || 'Not Available',
        description: leadData.company_information?.company_description || 'Not Available',
        website: leadData.company_information?.company_website || 'Not Available',
        employee_count: leadData.company_information?.company_employee_count_range || 'Not Available'
      },
      
      // Qualification
      qualification: {
        decision_authority: leadData.qualification_criteria?.decision_making_authority || 'Unknown',
        budget_authority: leadData.qualification_criteria?.budget_authority || 'Unknown',
        relevant_industry: leadData.qualification_criteria?.relevant_industry_for_b2b || 'Unknown',
        growth_stage: leadData.qualification_criteria?.company_growth_stage || 'Unknown',
        pain_points: leadData.qualification_criteria?.pain_points || []
      },
      
      // Engagement Signals
      engagement: {
        recent_job_change: leadData.engagement_signals?.recent_job_change || false,
        active_on_linkedin: leadData.engagement_signals?.active_on_linkedin || 'Unknown',
        shared_connections: leadData.engagement_signals?.shared_connections || 'Not Available',
        common_groups: leadData.engagement_signals?.common_groups_interests || []
      },
      
      // Lead Scoring
      scoring: {
        total_score: leadData.lead_scoring?.score || leadData.total_score || 0,
        status: leadData.lead_qualification?.status || leadData.qualification || 'Unqualified',
        reasoning: leadData.lead_qualification?.reasoning || 'Not Available',
        next_action: leadData.lead_qualification?.recommended_next_action || 'Review manually',
        personalization_notes: leadData.lead_qualification?.personalization_notes || 'Not Available'
      },
      
      // Raw data for reference
      raw_analysis: leadData
    };
    
    results.push({ json: structuredLead });
    
  } catch (error) {
    // If there's an error processing, return error info
    results.push({
      json: {
        error: 'Failed to structure lead data',
        error_message: error.message,
        raw_item: item.json
      }
    });
  }
}

return results;`
        },
        position: [1140, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Final Lead Record',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: 'lead_name', name: 'lead_name', value: '={{ $json.contact.full_name }}', type: 'string' },
              { id: 'lead_title', name: 'lead_title', value: '={{ $json.contact.job_title }}', type: 'string' },
              { id: 'lead_company', name: 'lead_company', value: '={{ $json.contact.company }}', type: 'string' },
              { id: 'lead_email', name: 'lead_email', value: '={{ $json.contact.email }}', type: 'string' },
              { id: 'lead_score', name: 'lead_score', value: '={{ $json.scoring.total_score }}', type: 'number' },
              { id: 'lead_status', name: 'lead_status', value: '={{ $json.scoring.status }}', type: 'string' },
              { id: 'seniority', name: 'seniority', value: '={{ $json.professional.seniority_level }}', type: 'string' },
              { id: 'decision_authority', name: 'decision_authority', value: '={{ $json.qualification.decision_authority }}', type: 'string' },
              { id: 'next_action', name: 'next_action', value: '={{ $json.scoring.next_action }}', type: 'string' },
              { id: 'personalization_notes', name: 'personalization_notes', value: '={{ $json.scoring.personalization_notes }}', type: 'string' },
              { id: 'full_analysis', name: 'full_analysis', value: '={{ $json }}', type: 'object' }
            ]
          }
        },
        notes: 'Clean, structured lead record ready for CRM export or further processing',
        notesInFlow: true,
        position: [1440, 300]
      }
    })
  )
  .settings({
    timezone: 'UTC',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });