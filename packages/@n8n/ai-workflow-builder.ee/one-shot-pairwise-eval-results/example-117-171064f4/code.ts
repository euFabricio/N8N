return workflow('multi-step-form', 'Hackmation Feedback Form')
  .add(
    trigger({
      type: '@n8n/n8n-nodes-langchain.chatTrigger',
      version: 1.4,
      config: {
        name: 'Chat Form Trigger',
        parameters: {
          mode: 'hostedChat',
          public: true,
          initialMessages: 'Welcome to the Hackmation Feedback Form! 👋\n\nLet\'s get started with a quick question.',
          availableInChat: true
        },
        position: [240, 300]
      }
    })
    .then(
      node({
        type: 'n8n-nodes-base.notion',
        version: 2.2,
        config: {
          name: 'Fetch Notion Projects',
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
      })
    )
    .then(
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Extract Project Titles',
          parameters: {
            mode: 'runOnceForAllItems',
            jsCode: `// Extract project titles from Notion pages
const projects = $input.all().map(item => item.json.name || item.json.title || 'Untitled');

// Store projects list for the agent to use
return [{
  json: {
    projects: projects,
    projectsList: projects.join(', '),
    chatInput: $('Chat Form Trigger').first().json.chatInput
  }
}];`
          },
          position: [840, 300]
        }
      })
    )
    .then(
      node({
        type: '@n8n/n8n-nodes-langchain.agent',
        version: 3.1,
        config: {
          name: 'Form Agent',
          parameters: {
            text: '={{ $json.chatInput }}',
            options: {
              systemMessage: `You are a helpful form assistant collecting feedback about a hackmation event.

Available projects: {{ $json.projectsList }}

Your job is to guide users through this multi-step form:

STEP 1: Ask "Did you take part in the hackmation?" (yes/no)

If YES, proceed to STEP 2:
- Ask: "How much did you enjoy the hackmation?" (scale of 1 to 5)
- Ask: "Which project did you work on?" (must be one from the available projects list)
- Ask: "To release an MVP of your project, how many days/weeks of how many people's time would be required?" (free text, example: 1 FE, 1 BE - 2 weeks each)

If NO, proceed to STEP 3:
- Ask: "Which was your favourite hackmation project?" (must be one from the available projects list)

After collecting all required information, respond with EXACTLY this format:
{
  "formComplete": true,
  "participated": true/false,
  "enjoymentRating": 1-5 (only if participated),
  "workedOnProject": "project name" (only if participated),
  "mvpEstimate": "estimate text" (only if participated),
  "favouriteProject": "project name" (only if didn't participate)
}

Be conversational and friendly. Ask one question at a time. Validate that project names match the available list.`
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
                    temperature: 0.7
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
      })
    )
    .then(
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Parse Form Response',
          parameters: {
            mode: 'runOnceForAllItems',
            jsCode: `// Extract the agent's response
const agentOutput = $input.first().json.output;

// Try to parse JSON from the response
let formData;
try {
  // Look for JSON in the response
  const jsonMatch = agentOutput.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    formData = JSON.parse(jsonMatch[0]);
  } else {
    // Form not complete yet, return empty to continue conversation
    return [];
  }
} catch (e) {
  // Not valid JSON yet, continue conversation
  return [];
}

// Check if form is complete
if (!formData.formComplete) {
  return [];
}

// Prepare data for Google Sheets
const sheetRow = {
  timestamp: new Date().toISOString(),
  participated: formData.participated ? 'Yes' : 'No',
  enjoymentRating: formData.enjoymentRating || 'N/A',
  workedOnProject: formData.workedOnProject || 'N/A',
  mvpEstimate: formData.mvpEstimate || 'N/A',
  favouriteProject: formData.favouriteProject || 'N/A'
};

return [{ json: sheetRow }];`
          },
          position: [1440, 300]
        }
      })
    )
    .then(
      node({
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
      })
    )
  );