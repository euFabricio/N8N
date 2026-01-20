return workflow('linkedin-lead-gen', 'B2B LinkedIn Lead Generation Agent')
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
      name: 'LinkedIn Lead Analyzer',
      parameters: {
        text: '={{ $json.linkedinData || $json.profileUrl || "Please provide LinkedIn profile data or URL" }}',
        options: {
          systemMessage: `You are a B2B Lead Generation Agent specialized in analyzing LinkedIn profiles.

Your job is to extract, structure, and qualify leads from LinkedIn profile data.

Follow these instructions strictly:

1. EXTRACT the following information:
   - Full Name
   - Current Job Title
   - Company Name
   - Industry
   - Location
   - Years of Experience (estimate from profile)
   - Education Background
   - Key Skills
   - Contact Information (if available)

2. ANALYZE and QUALIFY the lead:
   - Decision-Making Authority: Rate as High/Medium/Low based on job title
   - Company Size: Identify if startup, SMB, mid-market, or enterprise
   - Engagement Potential: Rate based on activity, connections, and content
   - Pain Points: Infer potential business challenges from their role and industry
   - Buying Intent Signals: Look for job changes, company growth, hiring posts

3. SCORE the lead (0-100):
   - Job Title Relevance: 0-25 points (C-level=25, VP/Director=20, Manager=15, etc.)
   - Company Fit: 0-25 points (based on industry and size alignment)
   - Engagement Level: 0-25 points (activity, content sharing, network size)
   - Timing Signals: 0-25 points (recent job change, company expansion, etc.)

4. PROVIDE RECOMMENDATIONS:
   - Best outreach approach (email, InMail, connection request)
   - Personalization angles (shared interests, mutual connections, recent posts)
   - Suggested messaging tone (formal, casual, technical)
   - Optimal timing for outreach

5. OUTPUT FORMAT:
   Return a structured JSON object with all extracted data, qualification scores, and recommendations.
   Be thorough but concise. If information is missing, mark as "Not Available" rather than guessing.`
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
        })
      },
      position: [540, 300]
    }
  }))
  .then(node({
    type: 'n8n-nodes-base.code',
    version: 2,
    config: {
      name: 'Structure Lead Data',
      parameters: {
        mode: 'runOnceForAllItems',
        jsCode: `// Extract and structure the AI agent's response
const agentOutput = $input.first().output;

// Try to parse JSON if the agent returned structured data
let leadData;
try {
  // Check if output contains JSON
  const jsonMatch = agentOutput.match(/\{[\\s\\S]*\\}/);
  if (jsonMatch) {
    leadData = JSON.parse(jsonMatch[0]);
  } else {
    // If no JSON, create structure from text
    leadData = {
      rawAnalysis: agentOutput,
      extractedAt: new Date().toISOString()
    };
  }
} catch (error) {
  leadData = {
    rawAnalysis: agentOutput,
    extractedAt: new Date().toISOString(),
    parseError: error.message
  };
}

// Ensure consistent output structure
const structuredLead = {
  // Profile Information
  profile: {
    fullName: leadData.fullName || leadData.name || 'Not Available',
    jobTitle: leadData.jobTitle || leadData.title || 'Not Available',
    company: leadData.company || leadData.companyName || 'Not Available',
    industry: leadData.industry || 'Not Available',
    location: leadData.location || 'Not Available',
    yearsOfExperience: leadData.yearsOfExperience || leadData.experience || 'Not Available',
    education: leadData.education || 'Not Available',
    skills: leadData.skills || [],
    contactInfo: leadData.contactInfo || {}
  },
  
  // Qualification
  qualification: {
    decisionMakingAuthority: leadData.decisionMakingAuthority || 'Not Assessed',
    companySize: leadData.companySize || 'Unknown',
    engagementPotential: leadData.engagementPotential || 'Not Assessed',
    painPoints: leadData.painPoints || [],
    buyingIntentSignals: leadData.buyingIntentSignals || []
  },
  
  // Lead Score
  score: {
    total: leadData.totalScore || leadData.score || 0,
    breakdown: {
      jobTitleRelevance: leadData.jobTitleScore || 0,
      companyFit: leadData.companyFitScore || 0,
      engagementLevel: leadData.engagementScore || 0,
      timingSignals: leadData.timingScore || 0
    }
  },
  
  // Recommendations
  recommendations: {
    outreachApproach: leadData.outreachApproach || 'Email',
    personalizationAngles: leadData.personalizationAngles || [],
    messagingTone: leadData.messagingTone || 'Professional',
    optimalTiming: leadData.optimalTiming || 'Business hours'
  },
  
  // Metadata
  metadata: {
    analyzedAt: new Date().toISOString(),
    source: 'LinkedIn',
    rawAnalysis: leadData.rawAnalysis || agentOutput
  }
};

return [{ json: structuredLead }];`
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