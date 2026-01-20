return workflow('multi-step-form', 'Hackmation Feedback Form')
  .add(
    trigger({
      type: '@n8n/n8n-nodes-langchain.chatTrigger',
      version: 1.4,
      config: {
        name: 'Form Chat Interface',
        parameters: {
          mode: 'hostedChat',
          public: true,
          initialMessages: 'Welcome to the Hackmation Feedback Form! 👋\n\nI\'ll ask you a few questions about your experience.',
          availableInChat: true
        },
        position: [240, 300]
      }
    })
    .then(node({
      type: 'n8n-nodes-base.notion',
      version: 2.2,
      config: {
        name: 'Fetch Projects from Notion',
        parameters: {
          resource: 'databasePage',
          operation: 'getAll',
          databaseId: placeholder('Your Notion Database ID'),
          returnAll: true,
          simple: true
        },
        credentials: {
          notionApi: newCredential('Notion API')
        },
        position: [540, 300]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Extract Project Titles',
        parameters: {
          mode: 'runOnceForAllItems',
          language: 'javaScript',
          jsCode: `// Extract project titles from Notion pages
const projects = $input.all().map(item => item.json.name || item.json.title || 'Untitled');

// Store projects list for the agent to use
return [{
  json: {
    projectsList: projects,
    projectsFormatted: projects.map((p, i) => \`\${i + 1}. \${p}\`).join('\\n')
  }
}];`
        },
        position: [840, 300]
      }
    }))
    .then(node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Form Agent',
        parameters: {
          text: `You are a helpful form assistant collecting feedback about a hackmation event. Follow these steps EXACTLY:

**STEP 1: Ask about participation**
First, ask: "Did you take part in the hackmation? (yes/no)"

**STEP 2A: If they answered YES, ask these questions:**
1. "How much did you enjoy the hackmation? (Please rate from 1 to 5, where 1 is not at all and 5 is extremely)"
2. "Which project did you work on? Please choose from this list:\n{{ $json.projectsFormatted }}"
3. "To release an MVP of your project, how many days/weeks of how many people's time would be required? (E.g. 1 FE, 1 BE - 2 weeks each)"

**STEP 2B: If they answered NO, ask this question:**
1. "Which was your favourite hackmation project? Please choose from this list:\n{{ $json.projectsFormatted }}"

**IMPORTANT RULES:**
- Ask ONE question at a time
- Wait for the user's answer before asking the next question
- After collecting all answers, respond with: "Thank you for your feedback! Your responses have been recorded."
- Format your final response as JSON with all collected data

**OUTPUT FORMAT (after all questions answered):**
When done, output JSON like this:
{
  "participated": true/false,
  "enjoymentRating": 1-5 (only if participated),
  "projectWorkedOn": "project name" (only if participated),
  "mvpEstimate": "estimate text" (only if participated),
  "favouriteProject": "project name" (only if didn't participate)
}`,
          hasOutputParser: false,
          options: {
            systemMessage: 'You are a professional form assistant. Be friendly but concise. Always follow the exact question flow based on whether the user participated or not.'
          }
        },
        subnodes: {
          model: languageModel({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4',
                options: {
                  temperature: 0.3
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          })
        },
        position: [1140, 300]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Parse Form Responses',
        parameters: {
          mode: 'runOnceForAllItems',
          language: 'javaScript',
          jsCode: `// Extract the agent's response and parse it
const agentOutput = $input.first().json.output || $input.first().json.text || '';

// Try to extract JSON from the response
let formData = {};
try {
  // Look for JSON in the response
  const jsonMatch = agentOutput.match(/\{[\\s\\S]*\}/);
  if (jsonMatch) {
    formData = JSON.parse(jsonMatch[0]);
  }
} catch (error) {
  // If parsing fails, create a basic structure
  formData = {
    rawResponse: agentOutput,
    timestamp: new Date().toISOString()
  };
}

// Prepare data for Google Sheets
const sheetRow = {
  timestamp: new Date().toISOString(),
  participated: formData.participated ? 'Yes' : 'No',
  enjoymentRating: formData.enjoymentRating || '',
  projectWorkedOn: formData.projectWorkedOn || '',
  mvpEstimate: formData.mvpEstimate || '',
  favouriteProject: formData.favouriteProject || ''
};

return [{ json: sheetRow }];`
        },
        position: [1440, 300]
      }
    }))
    .then(node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Write to Google Sheets',
        parameters: {
          resource: 'sheet',
          operation: 'append',
          documentId: placeholder('Your Google Sheets Document ID'),
          sheetName: placeholder('Sheet name (e.g., Form Responses)'),
          options: {
            useAppend: true
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets OAuth2')
        },
        position: [1740, 300]
      }
    }))
  );